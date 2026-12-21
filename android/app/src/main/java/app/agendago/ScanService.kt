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
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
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
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.OvershootInterpolator
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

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
    private val known = HashMap<String, MutableList<Pair<String, String>>>() // los ya guardados: PS → (PC, nombre)

    /** Lo que marca el círculo sobre el juego: 0, no hay ficha delante · 1, Pokémon sin guardar · 2, ya guardado. */
    @Volatile var state = 0

    /** Si el círculo llegó a ponerse en pantalla en este escaneo, para el diagnóstico. */
    @Volatile var badge = false

    /** Los Pokémon que la app ya tiene, que la web manda al empezar: uno por línea, «PC|PS|nombre». */
    @Synchronized fun setKnown(text: String) {
        known.clear()
        text.lineSequence().map { it.split('|', limit = 3) }.filter { it.size == 3 }.forEach { learn(it[0], it[1], it[2]) }
    }

    private fun learn(cp: Any, hp: Any, name: String) {
        known.getOrPut("$hp") { ArrayList() }.add("$cp" to Reader.norm(name))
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
        return n.length >= 3 && known["${s.hp}"]?.any { (c, name) -> (within(cp, c) || within(c, cp)) && name.length >= 3 && (name.contains(n) || n.contains(name)) } == true
    }

    @Synchronized fun add(s: Scan): Boolean {
        if (!list.add(s)) return false // con la pantalla quieta se vuelve a ofrecer el mismo varias veces por segundo
        learn(s.cp, s.hp, s.name)
        return true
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
        if (why == "sin valoración" && dump?.getString("why").let { it != null && it != why }) return
        dump = JSONObject().put("why", why).put("w", w).put("h", h)
            .put("lines", JSONArray(lines.map { JSONArray(listOf(it.text, it.l, it.t, it.r, it.b)) }))
    }

    @Synchronized fun fail(what: String) {
        frames++
        error = what
    }

    @Synchronized fun take(): JSONObject {
        val out = JSONObject().put("frames", frames).put("dump", dump ?: JSONObject.NULL).put("error", error ?: JSONObject.NULL)
            .put("reasons", JSONObject(reasons as Map<*, *>)).put("last", last).put("known", known.values.sumOf { it.size }).put("badge", badge)
            .put("scans", JSONArray(list.map {
                JSONObject().put("name", it.name).put("cp", it.cp).put("hp", it.hp).put("a", it.a).put("d", it.d).put("s", it.s).put("lucky", it.lucky)
            }))
        list.clear()
        frames = 0
        dump = null
        error = null
        reasons.clear()
        last = ""
        return out
    }
}

/**
 * El círculo que flota sobre el juego y dice si el Pokémon abierto ya está guardado: ✓ guardado, + nuevo, un punto si no hay ficha delante.
 * Es un dibujo, sin letras, para que el propio escáner no lo lea; y se arrastra, por si tapa algo del juego.
 */
private class Badge(c: Context) : View(c) {
    private val wm = c.getSystemService(WindowManager::class.java)
    private val d = resources.displayMetrics.density
    private val lp = WindowManager.LayoutParams(
        (56 * d).toInt(), (56 * d).toInt(), WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT,
    ).apply { gravity = Gravity.TOP or Gravity.START }
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val mark = Path()
    private val pop = OvershootInterpolator()
    private var dx = 0f
    private var dy = 0f

    var state = -1
        set(v) {
            if (field == v) return
            field = v
            contentDescription = if (v == 2) "Ya guardado" else if (v == 1) "Sin guardar" else "Agenda GO mirando la pantalla"
            invalidate()
            if (v == 2) { // el momento que importa, que se note: ya está guardado
                scaleX = .6f
                scaleY = .6f
                animate().scaleX(1f).scaleY(1f).setInterpolator(pop).setDuration(260)
            }
        }

    /** A la izquierda, a la altura del Pokémon: ahí la ficha del juego no tiene botones. */
    fun show(screenHeight: Int) {
        state = 0
        lp.x = (8 * d).toInt()
        lp.y = screenHeight * 22 / 100
        wm.addView(this, lp)
    }

    fun hide() = wm.removeViewImmediate(this)

    override fun onTouchEvent(e: MotionEvent): Boolean {
        if (e.actionMasked == MotionEvent.ACTION_DOWN) {
            dx = lp.x - e.rawX
            dy = lp.y - e.rawY
        } else if (e.actionMasked == MotionEvent.ACTION_MOVE) {
            lp.x = (e.rawX + dx).toInt()
            lp.y = (e.rawY + dy).toInt()
            wm.updateViewLayout(this, lp)
        }
        return true
    }

    override fun onDraw(c: Canvas) {
        val r = width / 2f
        val saved = state == 2
        paint.style = Paint.Style.FILL
        paint.color = if (saved) LIGHT else DARK
        paint.setShadowLayer(3 * d, 0f, 1.5f * d, 0x66000000)
        c.drawCircle(r, r, r - 5 * d, paint)
        paint.clearShadowLayer()
        paint.style = Paint.Style.STROKE
        paint.color = if (saved) DARK else LIGHT
        if (!saved) { // un borde claro, para que se vea también sobre fondos oscuros
            paint.strokeWidth = 1.5f * d
            c.drawCircle(r, r, r - 5 * d, paint)
        }
        paint.strokeWidth = 3 * d
        mark.rewind()
        when (state) {
            2 -> {
                mark.moveTo(r - 9 * d, r + d)
                mark.lineTo(r - 3 * d, r + 7 * d)
                mark.lineTo(r + 9 * d, r - 6 * d)
            }
            1 -> {
                mark.moveTo(r - 8 * d, r)
                mark.lineTo(r + 8 * d, r)
                mark.moveTo(r, r - 8 * d)
                mark.lineTo(r, r + 8 * d)
            }
            else -> mark.addCircle(r, r, d, Path.Direction.CW)
        }
        c.drawPath(mark, paint)
    }

    private companion object {
        const val LIGHT = 0xFFF5F3EF.toInt()
        const val DARK = 0xFF0E0E10.toInt()
    }
}

/**
 * Mira la pantalla mientras estás en el juego. Con la ficha de un Pokémon delante, el círculo dice si ya está guardado;
 * con la valoración abierta, la ficha que ve dos veces seguidas igual se guarda y el móvil vibra.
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
    private var badge: Badge? = null
    private var seen: Scan? = null
    private var last: Seen? = null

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
        // Sin el permiso de mostrarse encima se escanea igual: avisa la vibración, pero no hay círculo.
        if (Settings.canDrawOverlays(this)) badge = try {
            Badge(this).also { it.show(dm.heightPixels) }
        } catch (e: RuntimeException) {
            Scans.fail(e.toString()) // hay móviles que no dejan pintar encima aunque el permiso conste
            null
        }
        Scans.badge = badge != null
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
            val found = lines(Tasks.await(ocr.process(InputImage.fromBitmap(bmp, 0)), 20, TimeUnit.SECONDS)) // con tope: si se atasca, se pasa a la siguiente imagen
            val band = whiteText(bmp, w, h)
            val top = try {
                lines(Tasks.await(ocr.process(InputImage.fromBitmap(band, 0)), 20, TimeUnit.SECONDS))
            } finally {
                band.recycle()
            }
            val read = Reader.read(w, h, found, top) { x, y -> bmp.getPixel(x, y) }
            Scans.frame(read.why, found + top, w, h)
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

    /** Pone en el círculo lo que toca según la última ficha vista. */
    private fun mark() {
        val state = last?.let { if (Scans.knows(it)) 2 else 1 } ?: 0
        if (state == Scans.state) return
        Scans.state = state
        main.post { badge?.state = state }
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
        badge?.hide()
        badge = null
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
