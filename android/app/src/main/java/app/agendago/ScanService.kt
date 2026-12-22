package app.agendago

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Typeface
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.util.DisplayMetrics
import android.view.Display
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executor
import kotlin.math.abs

/** La franja de arriba de la pantalla con lo blanco puro en negro sobre blanco: las cifras del PC, limpias del dibujo que tienen detrás. */
fun whiteText(bmp: Bitmap, w: Int, h: Int): Bitmap {
    val rows = h * Reader.TOP / 100
    val px = IntArray(w * rows)
    bmp.getPixels(px, 0, w, 0, 0, w, rows)
    for (i in px.indices) px[i] = if (Reader.white(px[i])) Color.BLACK else Color.WHITE
    return Bitmap.createBitmap(px, w, rows, Bitmap.Config.ARGB_8888)
}

/** Las líneas de texto reconocidas, con su caja. */
fun lines(text: Text): List<Line> =
    text.textBlocks.flatMap { it.lines }.mapNotNull { l -> l.boundingBox?.let { Line(l.text, it.left, it.top, it.right, it.bottom) } }

/**
 * Las palabras sueltas, con su caja. El almacén se lee palabra a palabra: sus tres columnas van a la misma altura,
 * y el reconocedor puede juntar en una sola línea el PC o el nombre de tres Pokémon distintos.
 */
fun words(text: Text): List<Line> =
    text.textBlocks.flatMap { it.lines }.flatMap { it.elements }.mapNotNull { e -> e.boundingBox?.let { Line(e.text, it.left, it.top, it.right, it.bottom) } }

/**
 * Lo leído en la sesión de escaneo, hasta que la web lo recoge. Vive en memoria: mientras se escanea, el servicio mantiene viva la app.
 * shortcut: si la app se cierra a la fuerza en mitad de un escaneo, lo leído se pierde; guardarlo en disco si llega a pasar.
 */
object Scans {
    private val GAME = Regex("\\d\\s*/\\s*\\d+\\s*(PS|HP)", RegexOption.IGNORE_CASE)
    private val list = LinkedHashSet<Scan>()
    private var frames = 0
    private var dump: JSONObject? = null
    private var error: String? = null
    private val reasons = HashMap<String, Int>() // por qué no se leyó cada pantalla: motivos, nunca el texto que había
    private var last = ""

    /** Un Pokémon ya guardado. `shiny`: si es variocolor, cuando se sabe. */
    private class Known(val cp: String, val hp: String, val name: String, val shiny: Boolean?)
    private val known = ArrayList<Known>()

    /** Lo que se va viendo de una ficha mientras está delante: los destellos van y vienen, así que se cuenta en cuántas miradas los hubo. */
    private class Extra {
        var looks = 0
        var lit = 0
        var sharp = Int.MAX_VALUE
        var fav = false
        var date = ""
        var listed: Boolean? = null
    }
    private val extras = HashMap<Scan, Extra>()

    /** Lo que marca el marco sobre el juego: 0, no hay ficha delante · 1, Pokémon sin guardar · 2, ya guardado. */
    @Volatile var state = 0

    /** Cuántas marcas hay puestas sobre el almacén. */
    @Volatile var marks = 0

    /** Si el marco llegó a ponerse en pantalla en este escaneo, para el diagnóstico. */
    @Volatile var badge = false

    /** Los Pokémon que la app ya tiene, que la web manda al empezar: uno por línea, «PC|PS|nombre|variocolor» (1, 0 o nada si no se sabe). */
    @Synchronized fun setKnown(text: String) {
        known.clear()
        text.lineSequence().map { it.split('|') }.filter { it.size >= 3 }.forEach { known.add(Known(it[0], it[1], Reader.norm(it[2]), it.getOrNull(3)?.let { v -> if (v == "1") true else if (v == "0") false else null })) }
    }

    /**
     * ¿Es el mismo nombre? El leído puede traer algún signo de más (el lápiz, la etiqueta) o alguna letra cambiada: en el almacén la letra es pequeña.
     * Se compara junto con el PC, así que dos letras de margen no confunden a un Pokémon con otro.
     */
    private fun same(a: String, b: String): Boolean {
        if (a.length < 3 || b.length < 3) return false
        if (a.contains(b) || b.contains(a)) return true
        if (minOf(a.length, b.length) < 5 || abs(a.length - b.length) > 2) return false
        var row = IntArray(b.length + 1) { it } // distancia de edición
        for (i in 1..a.length) {
            val next = IntArray(b.length + 1)
            next[0] = i
            for (j in 1..b.length) next[j] = minOf(row[j] + 1, next[j - 1] + 1, row[j - 1] + if (a[i - 1] == b[j - 1]) 0 else 1)
            row = next
        }
        return row[b.length] <= 2
    }

    /** ¿Están las cifras de `part` dentro de `whole`, en el mismo orden? Es lo que queda de un PC al que el Pokémon le tapa alguna cifra. */
    private fun within(part: String, whole: String): Boolean {
        var i = 0
        for (c in whole) if (i < part.length && part[i] == c) i++
        return i == part.length
    }

    /**
     * ¿Está ya guardado el Pokémon de esta ficha? Mismos PS, un nombre que cuadre (el leído puede traer algún signo de más)
     * y el mismo PC, o lo que se vea de él: a un Pokémon grande el propio modelo le tapa alguna cifra.
     * shortcut: dos Pokémon iguales en especie, PC y PS se dan por el mismo; distinguirlos por peso y altura si llega a estorbar.
     */
    @Synchronized fun knows(s: Seen): Boolean {
        val n = Reader.norm(s.name)
        val cp = "${s.cp}"
        val hp = "${s.hp}"
        return known.any { it.hp == hp && (within(cp, it.cp) || within(it.cp, cp)) && same(it.name, n) }
    }

    /**
     * ¿Está ya guardado el Pokémon de esta casilla del almacén? Ahí solo se ven el nombre, el PC y si es variocolor.
     * shortcut: dos Pokémon iguales en nombre, PC y color se dan por el mismo; el almacén no enseña nada más que los distinga.
     */
    @Synchronized fun knows(t: Tile): Boolean {
        val n = Reader.norm(t.name)
        val cp = "${t.cp}"
        return known.any { it.cp == cp && same(it.name, n) && (it.shiny == null || it.shiny == t.shiny) }
    }

    /**
     * ¿Es variocolor el Pokémon de esta ficha, según la última vez que se vio el almacén? Allí lleva un icono fijo, más fiable que los destellos.
     * Vale si alguna casilla era la suya (mismo nombre y PC) y todas las que lo eran decían lo mismo.
     */
    @Synchronized fun listed(tiles: List<Tile>, s: Seen): Boolean? {
        val n = Reader.norm(s.name)
        val cp = "${s.cp}"
        val mine = tiles.filter { t -> "${t.cp}".let { within(cp, it) || within(it, cp) } && same(Reader.norm(t.name), n) }.map { it.shiny }.distinct()
        return mine.singleOrNull()
    }

    @Synchronized fun add(s: Scan): Boolean {
        if (!list.add(s)) return false // con la pantalla quieta se vuelve a ofrecer el mismo varias veces por segundo
        known.add(Known("${s.cp}", "${s.hp}", Reader.norm(s.name), null))
        return true
    }

    /** Apunta lo que esta mirada dice de la ficha que hay delante. */
    @Synchronized fun note(s: Scan, m: More, listed: Boolean?) {
        val e = extras.getOrPut(s) { Extra() }
        e.looks++
        if (m.sparkles > 0) e.lit++
        e.sharp = minOf(e.sharp, m.sharp)
        e.fav = m.fav
        if (m.date.length > e.date.length) e.date = m.date
        if (listed != null) e.listed = listed
    }

    @Synchronized fun count() = list.size

    /**
     * Cuenta una pantalla mirada y guarda la última que no se pudo leer, para el diagnóstico: mejor una con la valoración abierta.
     * Solo se guarda si es la ficha de un Pokémon (lleva sus PS): el texto de cualquier otra app que pase por la pantalla se descarta.
     */
    @Synchronized fun frame(why: String, lines: List<Line>, w: Int, h: Int) {
        frames++
        reasons.merge(if (why.startsWith("barras")) "barras" else why, 1, Int::plus)
        if (why != "ok") last = "$why · ${w}x$h · ${lines.size} textos"
        if (why == "ok" || lines.none { GAME.containsMatchIn(it.text) }) return
        // Una ficha sin valorar o el almacén no son un fallo: no pisan el volcado de una lectura que sí falló.
        if ((why == "sin valoración" || why == "almacén") && dump?.getString("why").let { it != null && it != why }) return
        dump = JSONObject().put("why", why).put("w", w).put("h", h)
            .put("lines", JSONArray(lines.map { JSONArray(listOf(it.text, it.l, it.t, it.r, it.b)) }))
    }

    /** Apunta algo que ha pasado, sin más detalle, para el diagnóstico. */
    @Synchronized fun tally(what: String) {
        reasons.merge(what, 1, Int::plus)
    }

    @Synchronized fun fail(what: String) {
        frames++
        error = what
    }

    @Synchronized fun take(): JSONObject {
        val out = JSONObject().put("frames", frames).put("dump", dump ?: JSONObject.NULL).put("error", error ?: JSONObject.NULL)
            .put("reasons", JSONObject(reasons as Map<*, *>)).put("last", last).put("known", known.size).put("badge", badge)
            .put("scans", JSONArray(list.map {
                val e = extras[it] ?: Extra()
                JSONObject().put("name", it.name).put("cp", it.cp).put("hp", it.hp).put("a", it.a).put("d", it.d).put("s", it.s).put("lucky", it.lucky)
                    // Variocolor: lo dice el almacén, si se pasó por él. Si no, los destellos de la ficha (en dos miradas o más, y en una de cada tres)
                    // solo dan una pista: van y vienen, y no verlos no prueba nada.
                    .put("shiny", e.listed ?: JSONObject.NULL).put("glint", e.lit >= 2 && e.lit * 3 >= e.looks)
                    .put("bg", e.sharp != Int.MAX_VALUE && e.sharp >= 12).put("fav", e.fav).put("date", e.date)
            }))
        list.clear()
        extras.clear()
        frames = 0
        dump = null
        error = null
        reasons.clear()
        last = ""
        return out
    }
}

/** Una marca sobre una casilla del almacén: dónde va y si ese Pokémon ya está guardado. */
data class Mark(val x: Int, val y: Int, val saved: Boolean)

/**
 * Lo que se pinta sobre el juego. Con la ficha de un Pokémon delante, un marco que sigue el contorno de la pantalla, esquinas incluidas,
 * y una etiqueta: verde, ya guardado; rojo, sin guardar. Con el almacén delante, una marca sobre cada Pokémon: ✓ guardado, ✗ sin guardar.
 * Ocupa la pantalla entera y deja pasar los toques al juego; Android solo lo permite si la ventana es algo translúcida.
 * El escáner ve lo que aquí se pinta: por eso el marco va pegado al borde y la etiqueta arriba a la izquierda, donde [Reader] no mira.
 */
private class Frame(c: Context, private val w: Int, private val h: Int) : View(c) {
    private val wm = c.getSystemService(WindowManager::class.java)
    private val d = resources.displayMetrics.density
    private val lp = WindowManager.LayoutParams(
        w, h, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
        PixelFormat.TRANSLUCENT,
    ).apply {
        gravity = Gravity.TOP or Gravity.START
        alpha = .8f // desde Android 12, con más opacidad los toques ya no llegan al juego
        layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        if (Build.VERSION.SDK_INT >= 30) fitInsetsTypes = 0 // también bajo la barra de estado: las marcas van a píxeles de pantalla
    }
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
        typeface = Typeface.DEFAULT_BOLD
        textSize = 14 * d
    }
    private val glyph = Path()
    private val ring = Path()
    private val radii = FloatArray(8)
    private val box = RectF()

    // El radio de cada esquina de la pantalla (arriba a la izquierda, arriba a la derecha, abajo a la derecha, abajo a la izquierda), para que el marco la siga.
    // Android lo dice desde su versión 12. Si no lo dice, uno corriente: en una pantalla de esquinas rectas solo queda el marco algo redondeado.
    private val corner = FloatArray(4).also { r ->
        val screen = c.getSystemService(DisplayManager::class.java).getDisplay(Display.DEFAULT_DISPLAY)
        for (i in 0..3) {
            // 0 a 3: las posiciones de RoundedCorner, en ese orden. Si el móvil falla al preguntárselo, como si no lo dijera.
            val told = if (Build.VERSION.SDK_INT >= 31) runCatching { screen?.getRoundedCorner(i)?.radius }.getOrNull() ?: 0 else 0
            r[i] = (if (told > 0) told.toFloat() else w * .07f).coerceAtMost(w * .12f)
        }
    }
    private val at = IntArray(2)
    private var state = 0
    private var marks = emptyList<Mark>()

    fun set(state: Int, marks: List<Mark>) {
        this.state = state
        this.marks = marks
        contentDescription = if (marks.isNotEmpty()) "${marks.count { it.saved }} guardados de ${marks.size} a la vista" else if (state == 2) "Ya guardado" else if (state == 1) "Sin guardar" else "Agenda GO mirando la pantalla"
        invalidate()
    }

    fun show() = wm.addView(this, lp)

    fun hide() = wm.removeViewImmediate(this)

    /** Un disco del color que toca con su signo dentro: ✓ guardado, ✗ sin guardar. */
    private fun disc(c: Canvas, x: Float, y: Float, r: Float, saved: Boolean) {
        paint.style = Paint.Style.FILL
        paint.color = DARK
        c.drawCircle(x, y, r + 1.5f * d, paint) // un borde oscuro, para que se vea sobre cualquier fondo
        paint.color = if (saved) OK else NO
        c.drawCircle(x, y, r, paint)
        paint.style = Paint.Style.STROKE
        paint.color = DARK
        paint.strokeWidth = r / 4
        val u = r / 11
        glyph.rewind()
        if (saved) {
            glyph.moveTo(x - 5 * u, y + .5f * u)
            glyph.lineTo(x - 1.5f * u, y + 4 * u)
            glyph.lineTo(x + 5 * u, y - 3.5f * u)
        } else {
            glyph.moveTo(x - 4 * u, y - 4 * u)
            glyph.lineTo(x + 4 * u, y + 4 * u)
            glyph.moveTo(x + 4 * u, y - 4 * u)
            glyph.lineTo(x - 4 * u, y + 4 * u)
        }
        c.drawPath(glyph, paint)
    }

    /** Una raya de ancho `s` pegada por dentro al contorno de la pantalla, doblando con cada esquina. */
    private fun edge(c: Canvas, s: Float) {
        for (i in 0..3) {
            val r = maxOf(0f, corner[i] - s / 2)
            radii[2 * i] = r
            radii[2 * i + 1] = r
        }
        ring.rewind()
        ring.addRoundRect(s / 2, s / 2, w - s / 2, h - s / 2, radii, Path.Direction.CW)
        paint.strokeWidth = s
        c.drawPath(ring, paint)
    }

    override fun onDraw(c: Canvas) {
        getLocationOnScreen(at)
        c.translate(-at[0].toFloat(), -at[1].toFloat()) // se pinta en píxeles de pantalla, esté donde esté la ventana
        if (marks.isNotEmpty()) return marks.forEach { disc(c, it.x.toFloat(), it.y.toFloat(), 11 * d, it.saved) }
        // Bajo la cámara, si el móvil la tiene arriba, y lo bastante abajo para que la esquina redondeada no corte la etiqueta.
        val top = maxOf((rootWindowInsets?.displayCutout?.safeInsetTop ?: 0).toFloat(), corner[0] / 2) + 6 * d
        if (state == 0) { // sin ficha delante: un punto, para que se sepa que el escáner sigue mirando
            paint.style = Paint.Style.FILL
            paint.color = DARK
            c.drawCircle(24 * d, top + 14 * d, 9 * d, paint)
            paint.color = LIGHT
            c.drawCircle(24 * d, top + 14 * d, 3 * d, paint)
            return
        }
        val saved = state == 2
        // El marco: una raya de color pegada al borde y un halo más ancho, los dos por dentro de la pantalla y siguiendo sus esquinas.
        // Va en proporción al ancho y no pasa del 2,4 %: el lector mide el fondo de la ficha a partir del 3 %.
        paint.style = Paint.Style.STROKE
        paint.color = if (saved) OK else NO
        paint.alpha = 90
        edge(c, w * 24 / 1000f)
        paint.alpha = 255
        edge(c, w * 14 / 1000f)
        // La etiqueta: el signo y la palabra.
        val label = if (saved) "Guardado" else "Sin guardar"
        // Estrecha, para no llegar a las cifras del PC, que el juego pone centradas a esa misma altura.
        box.set(10 * d, top, 10 * d + 42 * d + paint.measureText(label), top + 30 * d)
        paint.style = Paint.Style.FILL
        c.drawRoundRect(box, 15 * d, 15 * d, paint)
        disc(c, box.left + 15 * d, box.centerY(), 10 * d, saved)
        paint.style = Paint.Style.FILL
        paint.color = DARK
        c.drawText(label, box.left + 30 * d, box.centerY() - (paint.descent() + paint.ascent()) / 2, paint)
    }

    private companion object {
        const val LIGHT = 0xFFF5F3EF.toInt()
        const val DARK = 0xFF0E0E10.toInt()
        const val OK = 0xFF3DDC84.toInt()
        const val NO = 0xFFFF5A5F.toInt()
    }
}

/**
 * Mira la pantalla mientras estás en el juego. Con la ficha de un Pokémon delante, el marco dice si ya está guardado;
 * con la valoración abierta, la ficha que ve dos veces seguidas igual se guarda y el móvil vibra.
 * Con el almacén delante, pone una marca sobre cada Pokémon.
 * Leer una pantalla tarda medio segundo o más. Para no ir con ese retraso, veinte veces por segundo se compara un resumen de la imagen
 * con el de la anterior: en cuanto la ficha cambia, el marco se quita, y se vuelve a poner cuando se ha leído lo nuevo.
 * Las marcas del almacén van con la lista: de imagen en imagen se mide cuánto se ha deslizado y cada marca se corre lo mismo,
 * así que sigue sobre su Pokémon; los que entran en pantalla reciben la suya cuando se leen. Si la lista va tan rápido
 * que no se puede medir, las marcas se quitan hasta la siguiente lectura.
 * Las imágenes se leen en el propio móvil y se descartan al momento; no se guardan ni salen de él.
 */
class ScanService : Service() {
    @Volatile private var projection: MediaProjection? = null
    private var display: VirtualDisplay? = null
    private var images: ImageReader? = null
    private val thread = HandlerThread("scan").apply { start() }
    private val handler = Handler(thread.looper)
    private val main = Handler(Looper.getMainLooper())
    private val ocr = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    private val back = Executor { handler.post(it) } // lo leído vuelve al hilo del escáner: todo lo de aquí abajo se toca solo desde él
    private var frame: Frame? = null
    private var seen: Scan? = null
    private var last: Seen? = null
    private var tiles = emptyList<Tile>() // el almacén que hay delante, si lo hay
    private var still = false // ¿se sabe dónde está ahora cada casilla leída? Si no, no se marca: las marcas irían a donde ya no está cada Pokémon
    private var pins = emptyList<Mark>() // las marcas del almacén, donde se leyeron
    private var lanes: IntArray? = null // unas franjas de la última imagen (ver Reader.lanes): con las de la anterior se mide cuánto se ha deslizado el almacén
    private var worn: IntArray? = null // las de la imagen anterior, para usar su sitio con la siguiente
    private var scroll = 0 // lo que lleva deslizado el almacén, en píxeles, sumando lo medido de imagen en imagen
    private var era = 0 // sube cada vez que no se ha podido medir: de lo leído antes ya no se sabe dónde está
    private var base = 0 // el valor de `scroll` con el que las marcas están donde dice `pins`
    private var shot = 0 // el de la imagen que se está leyendo
    private var shotEra = -1 // y su `era`; -1 si entonces no se seguía la lista
    private var going = 0 // lo último que se ha medido: negativo, la lista sube
    private var shotUp = false // ¿subía la lista al coger la imagen que se está leyendo?
    private var came = 0L // cuándo llegó la última imagen
    private var listed = emptyList<Tile>() // el último almacén visto: dice si es variocolor el Pokémon que se abra desde él
    private var shown = emptyList<Mark>()
    private var width = 0
    private var height = 0
    private var latest: Bitmap? = null // la última imagen llegada
    private var spare: Bitmap? = null // otra del mismo tamaño, libre: mientras se lee una, las que llegan van a la otra
    private var unread = false // `latest` aún no se ha leído
    private var busy = false // hay una lectura en marcha
    private var turn = 0 // el número de esa lectura: una que vuelva con otro número llega tarde y no cuenta
    private var drop = false // lo que se está leyendo ya no vale: la ficha ha cambiado mientras tanto
    private var began = 0L
    private var sig: IntArray? = null // la última imagen, resumida (ver Reader.sign)
    private var readSig: IntArray? = null // el almacén, tal como se leyó por última vez
    private var stirred = false // la pantalla se ha movido mientras se leía
    private var moving = 0L // desde cuándo se mueve el almacén; 0, quieto
    private var fooled = 0
    private var gate = true // ¿es de fiar el resumen para saber si el almacén se mueve? (ver first)
    private var name: IntArray? = null // el nombre de la ficha que hay delante, tal como se vio al leerla (ver Reader.trace)
    private var misses = 0 // lecturas seguidas sin cabecera con el nombre aún en su sitio
    private var doubt = false // una lectura ha dicho «sin guardar» de uno que constaba como guardado

    private val tick = object : Runnable {
        override fun run() {
            try {
                step()
            } catch (e: Exception) {
                Scans.fail(e.toString())
            }
            // Con el almacén delante se mira a cada imagen del juego: las marcas van con la lista, y a saltos se quedarían atrás.
            if (projection != null) handler.postDelayed(this, if (tiles.isEmpty()) 50 else 16)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        @Suppress("DEPRECATION") val data = intent?.getParcelableExtra<Intent>("data")
        if (data == null || projection != null) {
            if (projection == null) stopSelf()
            return START_NOT_STICKY
        }
        getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(CHANNEL, "Escaneo", NotificationManager.IMPORTANCE_LOW))
        // Android exige el aviso fijo antes de empezar a capturar.
        startForeground(1, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        val p = getSystemService(MediaProjectionManager::class.java).getMediaProjection(intent.getIntExtra("code", 0), data)
        if (p == null) {
            stopSelf()
            return START_NOT_STICKY
        }
        projection = p
        p.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() = stopSelf() // el usuario o el sistema han cortado la captura
        }, handler)
        val dm = DisplayMetrics()
        getSystemService(DisplayManager::class.java).getDisplay(Display.DEFAULT_DISPLAY).getRealMetrics(dm)
        Scans.state = 0
        Scans.marks = 0
        width = dm.widthPixels
        height = dm.heightPixels
        // Sin el permiso de mostrarse encima se escanea igual: avisa la vibración, pero no hay marco ni marcas.
        if (Settings.canDrawOverlays(this)) frame = try {
            Frame(this, width, height).also { it.show() }
        } catch (e: RuntimeException) {
            Scans.fail(e.toString()) // hay móviles que no dejan pintar encima aunque el permiso conste
            null
        }
        Scans.badge = frame != null
        val reader = ImageReader.newInstance(dm.widthPixels, dm.heightPixels, PixelFormat.RGBA_8888, 2)
        images = reader
        display = p.createVirtualDisplay("agenda-go", dm.widthPixels, dm.heightPixels, dm.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, reader.surface, null, handler)
        handler.post(tick)
        return START_NOT_STICKY
    }

    private fun step() {
        val now = SystemClock.uptimeMillis()
        if (busy && now - began > 20_000) { // una lectura atascada se da por perdida, y se pasa a la siguiente imagen
            turn++
            busy = false
            drop = false
        }
        val img = images?.acquireLatestImage()
        if (img == null) { // nada nuevo desde el último vistazo: la pantalla está quieta
            if (tiles.isNotEmpty() && now - came < 50) return // con el almacén se mira más a menudo de lo que llegan las imágenes: una vez sin imagen no es estar quieta
            if (busy) return
            if (unread) return read(true)
            val added = seen?.let(::save) == true // lo último leído sigue delante, quieto
            if (added || !still) {
                still = true
                mark()
            }
            return
        }
        val bmp = try {
            val plane = img.planes[0]
            val wide = plane.rowStride / plane.pixelStride
            val to = latest?.takeIf { it.width == wide && it.height == img.height }
                ?: Bitmap.createBitmap(wide, img.height, Bitmap.Config.ARGB_8888).also {
                    latest?.recycle()
                    latest = it
                }
            to.copyPixelsFromBuffer(plane.buffer)
            to
        } finally {
            img.close()
        }
        came = now
        unread = true
        val prev = lanes
        val strips = Reader.lanes(width, height, worn) { x, y, to, at, n -> bmp.getPixels(to, at, 1, x, y, 1, n) }
        lanes = strips
        worn = prev
        val s = Reader.sign(width, height) { x, y -> bmp.getPixel(x, y) }
        val xs = tiles.map { it.x }
        val moved = sig?.let { Reader.moved(it, s, width, xs) } ?: false
        sig = s
        if (busy && moved) stirred = true
        if (tiles.isNotEmpty() && gate) { // el almacén
            // Lo que se ha deslizado la lista desde la imagen anterior. Si no se puede medir, de lo leído ya no se sabe dónde está.
            val d = prev?.let { Reader.shift(it, strips, width, height, xs) }
            if (d == null) era++ else scroll += d
            going = d ?: 0
            Scans.tally(if (d == null) "lista perdida" else "lista seguida")
            val same = readSig?.let { Reader.moved(it, s, width, xs) } == false
            if (same && !busy) {
                // La misma pantalla que ya se leyó: lo único nuevo son las marcas recién pintadas. No hace falta leerla otra vez,
                // y cada casilla está justo donde se leyó.
                unread = false
                moving = 0
                if (!still || scroll != base) {
                    scroll = base
                    still = true
                    mark(true)
                }
                return
            }
            if (d == null) { // fuera las marcas, sin esperar: sus Pokémon ya no están donde estaban
                if (still) {
                    still = false
                    mark()
                }
            } else if (still && d != 0) mark(true) // las marcas, con la lista
            if (same) return // se está leyendo; cuando acabe se verá
            if (d != null) moving = 0 // mientras se pueda seguir se lee sin parar: así reciben su marca los que van entrando
            else if (moved) {
                if (moving == 0L) moving = now
                if (now - moving < 350) return // se espera a que pare. Si no para, se lee igual: puede que ya sea otra pantalla
            }
        } else if (tiles.isEmpty()) { // la ficha, o cualquier otra pantalla
            val at = last?.at
            val was = name
            if (at != null && was != null && Reader.changed(was, Reader.trace(at, width, height) { x, y -> bmp.getPixel(x, y) })) {
                // El nombre ya no está donde estaba: se ha pasado a otro Pokémon o a otra pantalla. Fuera el marco, sin esperar a leerla.
                forget()
                seen = null
                if (busy) drop = true // lo que se esté leyendo es de antes
                mark()
            }
        }
        read(!moved)
    }

    /** Lee la última imagen llegada. `quiet`: la pantalla estaba quieta al cogerla. Tarda: el resultado vuelve por [back] a este mismo hilo. */
    private fun read(quiet: Boolean) {
        if (busy) return // de una en una: la imagen queda pendiente y se lee cuando acabe la que está en marcha
        val bmp = latest ?: return
        latest = spare // las imágenes que lleguen mientras tanto van a otra
        spare = null
        unread = false
        busy = true
        drop = false
        stirred = false
        moving = 0
        began = SystemClock.uptimeMillis()
        shot = scroll
        shotEra = if (tiles.isNotEmpty() && gate) era else -1
        shotUp = shotEra >= 0 && !quiet && going < 0
        val id = ++turn
        val s = sig
        ocr.process(InputImage.fromBitmap(bmp, 0)).addOnCompleteListener(back) { task ->
            if (id != turn) return@addOnCompleteListener bmp.recycle() // llega tarde: ya se había dado por perdida
            var more = false // ¿sigue en una segunda lectura?
            try {
                if (!drop) {
                    if (task.isSuccessful) more = first(bmp, id, quiet, s, task.result) else Scans.fail("${task.exception}")
                }
            } catch (e: Exception) {
                Scans.fail(e.toString())
            }
            if (!more) done(bmp)
        }
    }

    /** Con el texto de la pantalla entera. Si es el almacén, se marcan sus casillas; si no, se relee la franja de arriba y se sigue en [second]. */
    private fun first(bmp: Bitmap, id: Int, quiet: Boolean, s: IntArray?, text: Text): Boolean {
        val w = width
        val h = height
        val found = lines(text)
        val grid = Reader.grid(w, h, words(text)) { x, y -> bmp.getPixel(x, y) }
        if (grid.isNotEmpty()) { // el almacén: aquí no hay ficha que leer, solo casillas que marcar
            Scans.frame("almacén", found, w, h)
            // ¿Se movía la pantalla al cogerla, o se ha movido mientras se leía? Entonces las casillas ya no están donde se han leído.
            val gone = !quiet || stirred || (unread && s != null && sig?.let { Reader.moved(s, it, w, grid.map { t -> t.x }) } == true)
            // Si el resumen dice que se mueve y las lecturas salen clavadas una tras otra, en esta pantalla no es de fiar:
            // se vuelve a lo de antes, dar por quieto lo que se lee igual dos veces seguidas.
            val exact = grid.size == tiles.size && grid.indices.all { grid[it].cp == tiles[it].cp && abs(grid[it].y - tiles[it].y) <= 2 }
            fooled = if (gone && exact) fooled + 1 else 0
            if (fooled >= 3) gate = false
            // ¿Se sabe dónde están ahora estas casillas? Si la lista se ha podido seguir desde que se cogió la imagen, sí: donde se leyeron más lo deslizado.
            val live = if (shotEra < 0) !gone else era == shotEra
            // Las marcas que ya había, puestas donde estaban al coger esta imagen. Sirven para completar la lectura.
            val old = if (gate && live && still && shotEra >= 0) pins.map { it.copy(y = it.y + shot - base) }.filter { it.y in h / 5 until h } else emptyList()
            fun near(a: Mark, b: Mark) = abs(a.x - b.x) < w / 10 && abs(a.y - b.y) < h / 20
            val fresh = grid.map { Mark(it.x, it.y, Scans.knows(it)) }
            pins = fresh.mapNotNull { n ->
                val before = old.find { near(it, n) }
                when {
                    n.saved || before?.saved == true -> n.copy(saved = true) // una vez visto como guardado, lo sigue siendo mientras no se pierda la lista
                    // Con la lista subiendo, la marca de la fila de arriba va algo atrasada y puede tapar media cifra del PC de esta,
                    // que entonces se lee mal: un «sin guardar» nuevo en ese caso no se da por bueno; espera a una lectura limpia.
                    before != null || !shotUp || old.none { abs(it.x - n.x) < w / 10 && n.y - it.y in h / 20..h / 4 } -> n
                    else -> null
                }
            } + old.filter { o -> fresh.none { near(it, o) } } // las que esta lectura no ha visto (a medio salir, o tapadas) conservan su marca
            base = shot
            still = if (gate) live else grid.size == tiles.size && grid.indices.all { grid[it].cp == tiles[it].cp && abs(grid[it].y - tiles[it].y) < h / 100 }
            tiles = grid
            listed = grid
            readSig = s
            seen = null
            forget()
            mark(gate) // tal cual se ha leído: lo que llevaran de desvío las marcas que venían siguiendo a la lista se corrige aquí
            return false
        }
        tiles = emptyList()
        pins = emptyList()
        readSig = null
        val band = whiteText(bmp, w, h)
        ocr.process(InputImage.fromBitmap(band, 0)).addOnCompleteListener(back) { task ->
            band.recycle()
            if (id != turn) return@addOnCompleteListener bmp.recycle()
            try {
                if (!drop) second(bmp, found, if (task.isSuccessful) lines(task.result) else emptyList())
            } catch (e: Exception) {
                Scans.fail(e.toString())
            }
            done(bmp)
        }
        return true
    }

    /** Con la franja de arriba releída: lo que se saca de la ficha. */
    private fun second(bmp: Bitmap, found: List<Line>, top: List<Line>) {
        val w = width
        val h = height
        // La parte alta, donde se cuentan los destellos píxel a píxel, se lee de una vez: preguntar a la imagen por cada uno es lento.
        val rows = h * 32 / 100
        val head = IntArray(w * rows)
        bmp.getPixels(head, 0, w, 0, 0, w, rows)
        val read = Reader.read(w, h, found, top) { x, y -> if (y < rows) head[y * w + x] else bmp.getPixel(x, y) }
        Scans.frame(read.why, found + top, w, h)
        if (read.scan != null && read.more != null) Scans.note(read.scan, read.more, Scans.listed(listed, read.seen!!))
        // Dos lecturas seguidas iguales: la ficha ya está quieta (al pasar de un Pokémon a otro las barras se animan).
        if (read.scan != null && read.scan == seen) save(read.scan)
        seen = read.scan
        settle(read.seen, bmp)
        mark()
    }

    /**
     * Qué Pokémon se da por delante tras una lectura, para que el marco no baile. Mientras su nombre siga donde estaba,
     * una lectura sin cabecera (el Pokémon se mueve y a ratos tapa el PC) no quita el marco hasta la quinta seguida,
     * y pasar de guardado a sin guardar (una cifra mal leída) pide verlo dos veces seguidas. Lo demás se aplica en el acto.
     */
    private fun settle(now: Seen?, bmp: Bitmap) {
        val old = last
        val at = old?.at
        val was = name
        val here = at != null && was != null && !Reader.changed(was, Reader.trace(at, width, height) { x, y -> bmp.getPixel(x, y) })
        if (now == null) {
            if (here && ++misses <= 4) return
            return forget()
        }
        misses = 0
        if (here && old != null && !doubt && Scans.knows(old) && !Scans.knows(now)) {
            doubt = true
            return
        }
        doubt = false
        last = now
        val spot = now.at
        val mine = spot?.let { Reader.trace(it, width, height) { x, y -> bmp.getPixel(x, y) } }
        name = mine
        // ¿Y si la ficha ya se ha ido mientras se leía? Se mira en la última imagen llegada.
        val fresh = latest
        if (unread && fresh != null && spot != null && mine != null && Reader.changed(mine, Reader.trace(spot, width, height) { x, y -> fresh.getPixel(x, y) })) forget()
    }

    /** Ya no hay ficha delante que dar por buena. */
    private fun forget() {
        last = null
        name = null
        misses = 0
        doubt = false
    }

    /** Acabada una lectura, su imagen queda libre para la siguiente. */
    private fun done(bmp: Bitmap) {
        busy = false
        drop = false
        if (spare == null) spare = bmp else bmp.recycle()
    }

    private fun save(scan: Scan): Boolean {
        if (!Scans.add(scan)) return false
        getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createOneShot(35, VibrationEffect.DEFAULT_AMPLITUDE))
        getSystemService(NotificationManager::class.java).notify(1, note())
        return true
    }

    /** Pinta lo que toca según lo último visto: el marco de la ficha o las marcas del almacén. */
    private fun mark(exact: Boolean = false) {
        val state = last?.let { if (Scans.knows(it)) 2 else 1 } ?: 0
        val slid = scroll - base
        // Por arriba, la cabecera del almacén tapa la lista: la marca que se mete debajo se quita.
        val marks = if (still) pins.mapNotNull { if (it.y + slid in height / 5 until height) it.copy(y = it.y + slid) else null } else emptyList()
        // Las marcas que ya están puestas se dejan donde están si la lectura solo baila unos píxeles: repintarlas daría otra imagen que leer, sin fin.
        // `exact`: no es una lectura que baila, es la lista que se ha movido; se repintan aunque sea un píxel.
        val slack = if (exact) 1 else height / 100
        val same = marks.size == shown.size && marks.indices.all { marks[it].saved == shown[it].saved && abs(marks[it].x - shown[it].x) < width / 50 && abs(marks[it].y - shown[it].y) < slack }
        if (state == Scans.state && same) return
        Scans.state = state
        Scans.marks = marks.size
        shown = marks
        main.post { frame?.set(state, marks) }
    }

    private fun note(): Notification = Notification.Builder(this, CHANNEL)
        .setSmallIcon(R.drawable.ic_scan)
        .setContentTitle("Leyendo tu pantalla")
        .setContentText("${Scans.count()} leídos · toca para terminar")
        .setOngoing(true)
        .setContentIntent(PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE))
        .build()

    override fun onDestroy() {
        val p = projection
        projection = null
        frame?.hide()
        frame = null
        handler.removeCallbacks(tick)
        // Se recoge en el hilo del escáner, cuando acabe con la imagen que tenga entre manos: cerrarle el lector a medias tumbaría la app.
        handler.post {
            turn++ // lo que vuelva de una lectura a medias ya no cuenta
            display?.release()
            images?.close()
            p?.stop()
            ocr.close()
        }
        thread.quitSafely() // antes de parar despacha lo ya encolado, la recogida incluida
        super.onDestroy()
    }

    private companion object {
        const val CHANNEL = "scan"
    }
}
