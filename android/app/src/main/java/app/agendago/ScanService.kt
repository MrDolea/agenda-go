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
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.util.DisplayMetrics
import android.view.Display
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit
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
 * Lo que se pinta sobre el juego. Con la ficha de un Pokémon delante, un marco alrededor de toda la pantalla y una etiqueta:
 * verde, ya guardado; rojo, sin guardar. Con el almacén delante, una marca sobre cada Pokémon: ✓ guardado, ✗ sin guardar.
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
    private val box = RectF()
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

    override fun onDraw(c: Canvas) {
        getLocationOnScreen(at)
        c.translate(-at[0].toFloat(), -at[1].toFloat()) // se pinta en píxeles de pantalla, esté donde esté la ventana
        if (marks.isNotEmpty()) return marks.forEach { disc(c, it.x.toFloat(), it.y.toFloat(), 11 * d, it.saved) }
        val top = (rootWindowInsets?.displayCutout?.safeInsetTop ?: 0) + 6 * d // bajo la cámara, si el móvil la tiene arriba
        if (state == 0) { // sin ficha delante: un punto, para que se sepa que el escáner sigue mirando
            paint.style = Paint.Style.FILL
            paint.color = DARK
            c.drawCircle(24 * d, top + 14 * d, 9 * d, paint)
            paint.color = LIGHT
            c.drawCircle(24 * d, top + 14 * d, 3 * d, paint)
            return
        }
        val saved = state == 2
        // El marco: una raya de color pegada al borde y un halo más ancho; la mitad de cada trazo cae fuera de la pantalla.
        // Va en proporción al ancho y no pasa del 2,4 %: el lector mide el fondo de la ficha a partir del 3 %.
        paint.style = Paint.Style.STROKE
        paint.color = if (saved) OK else NO
        paint.alpha = 90
        paint.strokeWidth = w * 48 / 1000f
        c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), paint)
        paint.alpha = 255
        paint.strokeWidth = w * 24 / 1000f
        c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), paint)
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
    private var frame: Frame? = null
    private var seen: Scan? = null
    private var last: Seen? = null
    private var tiles = emptyList<Tile>() // el almacén que hay delante, si lo hay
    private var still = false // ¿está quieto? Mientras se desliza no se marca: las marcas irían a donde ya no está cada Pokémon
    private var listed = emptyList<Tile>() // el último almacén visto: dice si es variocolor el Pokémon que se abra desde él
    private var shown = emptyList<Mark>()
    private var width = 0
    private var height = 0

    private val tick = object : Runnable {
        override fun run() {
            try {
                step()
            } catch (e: Exception) {
                Scans.fail(e.toString())
            }
            if (projection != null) handler.postDelayed(this, 150)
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
        val img = images?.acquireLatestImage()
        if (img == null) {
            seen?.let(::save) // sin imagen nueva la pantalla no ha cambiado: lo último leído sigue delante, quieto
            still = true
            mark()
            return
        }
        val w = img.width
        val h = img.height
        val bmp = try {
            val plane = img.planes[0]
            Bitmap.createBitmap(plane.rowStride / plane.pixelStride, h, Bitmap.Config.ARGB_8888).apply { copyPixelsFromBuffer(plane.buffer) }
        } finally {
            img.close()
        }
        try {
            val text = Tasks.await(ocr.process(InputImage.fromBitmap(bmp, 0)), 20, TimeUnit.SECONDS) // con tope: si se atasca, se pasa a la siguiente imagen
            val found = lines(text)
            val grid = Reader.grid(w, h, words(text)) { x, y -> bmp.getPixel(x, y) }
            if (grid.isNotEmpty()) { // el almacén: aquí no hay ficha que leer, solo casillas que marcar
                Scans.frame("almacén", found, w, h)
                still = grid.size == tiles.size && grid.indices.all { grid[it].cp == tiles[it].cp && abs(grid[it].y - tiles[it].y) < h / 100 }
                tiles = grid
                listed = grid
                seen = null
                last = null
                mark()
                return
            }
            tiles = emptyList()
            val band = whiteText(bmp, w, h)
            val top = try {
                lines(Tasks.await(ocr.process(InputImage.fromBitmap(band, 0)), 20, TimeUnit.SECONDS))
            } finally {
                band.recycle()
            }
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
            last = read.seen
            mark()
        } finally {
            bmp.recycle()
        }
    }

    private fun save(scan: Scan) {
        if (!Scans.add(scan)) return
        getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createOneShot(35, VibrationEffect.DEFAULT_AMPLITUDE))
        getSystemService(NotificationManager::class.java).notify(1, note())
    }

    /** Pinta lo que toca según lo último visto: el marco de la ficha o las marcas del almacén. */
    private fun mark() {
        val state = last?.let { if (Scans.knows(it)) 2 else 1 } ?: 0
        val marks = if (still) tiles.map { Mark(it.x, it.y, Scans.knows(it)) } else emptyList()
        // Las marcas que ya están puestas se dejan donde están si la lectura solo baila unos píxeles: repintarlas daría otra imagen que leer, sin fin.
        val same = marks.size == shown.size && marks.indices.all { marks[it].saved == shown[it].saved && abs(marks[it].x - shown[it].x) < width / 50 && abs(marks[it].y - shown[it].y) < height / 100 }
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
