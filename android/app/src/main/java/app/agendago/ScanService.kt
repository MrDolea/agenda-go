package app.agendago

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.DisplayMetrics
import android.view.Display
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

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

    @Synchronized fun add(s: Scan) = list.add(s)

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
            .put("reasons", JSONObject(reasons as Map<*, *>)).put("last", last)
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
 * Mira la pantalla mientras estás en el juego: cada ficha con la valoración abierta que ve dos veces seguidas igual se guarda y el móvil vibra.
 * Las imágenes se leen en el propio móvil y se descartan al momento; no se guardan ni salen de él.
 */
class ScanService : Service() {
    @Volatile private var projection: MediaProjection? = null
    private var display: VirtualDisplay? = null
    private var images: ImageReader? = null
    private val thread = HandlerThread("scan").apply { start() }
    private val handler = Handler(thread.looper)
    private val ocr = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    private var seen: Scan? = null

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
            val read = Reader.read(w, h, found) { x, y -> bmp.getPixel(x, y) }
            Scans.frame(read.why, found, w, h)
            // Dos lecturas seguidas iguales: la ficha ya está quieta (al pasar de un Pokémon a otro las barras se animan).
            if (read.scan != null && read.scan == seen) save(read.scan)
            seen = read.scan
        } finally {
            bmp.recycle()
        }
    }

    private fun save(scan: Scan) {
        if (!Scans.add(scan)) return
        getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createOneShot(35, VibrationEffect.DEFAULT_AMPLITUDE))
        getSystemService(NotificationManager::class.java).notify(1, note())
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
