package app.agendago

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.lifecycle.Lifecycle
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.json.JSONObject
import org.junit.Test
import org.junit.runner.RunWith

/** En un Android de verdad (el emulador de GitHub): reconocimiento de texto real, captura de pantalla real y arranque de la app. */
@RunWith(AndroidJUnit4::class)
class OcrTest {
    /**
     * Una ficha como la del juego en inglés (Treecko, CP 839, 94 HP), con la valoración abierta (barras 15/7/0) o sin ella, dibujada a escala del ancho.
     * Lleva la etiqueta con la fecha de captura, como la ficha real: «06/29» no son los PS.
     */
    private fun page(c: Canvas, w: Int, appraisal: Boolean = true) {
        val k = w / 1080f
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = Typeface.DEFAULT_BOLD }
        fun text(s: String, x: Float, y: Float, size: Float, color: Int, align: Paint.Align = Paint.Align.CENTER) {
            p.color = color
            p.textSize = size * k
            p.textAlign = align
            c.drawText(s, x * k, y * k, p)
        }
        fun rect(l: Int, t: Int, r: Int, b: Int, color: Int) {
            p.color = color
            c.drawRect(l * k, t * k, r * k, b * k, p)
        }
        c.drawColor(0xFF4F8FC0.toInt())
        text("CP 839", 540f, 260f, 120f, 0xFFFFFFFF.toInt())
        rect(0, 1000, 1080, 4000, 0xFFFFFFFF.toInt())
        rect(900, 880, 1080, 1010, 0xFFF2A64A.toInt())
        text("2025", 990f, 930f, 44f, 0xFFFFFFFF.toInt())
        text("06/29", 990f, 990f, 40f, 0xFFFFFFFF.toInt())
        text("Treecko", 540f, 1130f, 84f, 0xFF44696C.toInt())
        rect(240, 1180, 840, 1196, 0xFF6DEDB1.toInt())
        text("94 / 94 HP", 540f, 1260f, 44f, 0xFF7A8A8C.toInt())
        if (!appraisal) return
        // La valoración: cada etiqueta y, debajo, su barra de tres tramos.
        listOf("Attack" to 15, "Defense" to 7, "HP" to 0).forEachIndexed { row, (label, iv) ->
            val y = 1700 + row * 130
            text(label, 140f, y.toFloat(), 40f, 0xFF44696C.toInt(), Paint.Align.LEFT)
            var drawn = 0
            for (x in 140 until 560) {
                if ((x - 140) % 140 >= 134) continue
                rect(x, y + 24, x + 1, y + 50, if (drawn < 402 * iv / 15) 0xFFE29436.toInt() else 0xFFE2E2E2.toInt())
                drawn++
            }
        }
    }

    private val treecko = Scan("Treecko", 839, 94, 15, 7, 0, false)

    @Test fun leeUnaFichaDibujada() {
        val bmp = Bitmap.createBitmap(1080, 2400, Bitmap.Config.ARGB_8888)
        page(Canvas(bmp), 1080)
        val found = lines(Tasks.await(TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(InputImage.fromBitmap(bmp, 0))))
        val read = Reader.read(1080, 2400, found) { x, y -> bmp.getPixel(x, y) }
        assertEquals("${read.why} $found", treecko, read.scan)
    }

    /** El PC, blanco sobre un fondo claro y recargado como el dibujo de un Pokémon grande: en la franja en blanco y negro se lee. */
    @Test fun leeElPcSobreUnFondoRecargado() {
        val bmp = Bitmap.createBitmap(1080, 2400, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        page(c, 1080)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.color = 0xFF4F8FC0.toInt()
        c.drawRect(0f, 0f, 1080f, 800f, p) // fuera el PC de la ficha dibujada
        // Rayos claros cruzando la parte de arriba, y encima el PC, como en la ficha real de un legendario.
        listOf(0xFF9BE4F2, 0xFFE6D36A, 0xFF2C6FB5, 0xFFC9F0F7, 0xFFD9B84A, 0xFF7FD0E8).forEachIndexed { i, color ->
            p.color = color.toInt()
            p.strokeWidth = 46f
            c.drawLine(-100f, 60f + i * 70f, 1180f, 330f + i * 40f - i * i * 12f, p)
        }
        p.color = Color.WHITE
        p.typeface = Typeface.DEFAULT_BOLD
        p.textAlign = Paint.Align.CENTER
        p.textSize = 120f
        c.drawText("5165", 600f, 260f, p)
        val band = whiteText(bmp, 1080, 2400)
        val top = lines(Tasks.await(TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(InputImage.fromBitmap(band, 0))))
        val found = lines(Tasks.await(TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(InputImage.fromBitmap(bmp, 0))))
        val read = Reader.read(1080, 2400, found, top) { x, y -> bmp.getPixel(x, y) }
        Log.i("agendago-prueba", "franja ${band.width}x${band.height}: ${top.map { it.text }} · tal cual: ${found.map { it.text }}")
        assertEquals("${read.why} franja $top", 5165, read.seen?.cp)
    }

    /**
     * El recorrido entero: la app pide capturar y el servicio mira la pantalla, con la ficha dibujada delante.
     * Sin valorar, el círculo la da por nueva; al abrir la valoración se lee, llega a lo que recoge la web y el círculo pasa a guardada.
     */
    @Test fun escaneaLoQueHayEnPantalla() {
        val inst = InstrumentationRegistry.getInstrumentation()
        fun sh(cmd: String) = ParcelFileDescriptor.AutoCloseInputStream(inst.uiAutomation.executeShellCommand(cmd)).use { it.readBytes() }
        sh("appops set app.agendago PROJECT_MEDIA allow") // concede la captura sin el diálogo, que una prueba no puede pulsar
        sh("pm grant app.agendago android.permission.POST_NOTIFICATIONS")
        sh("appops set app.agendago SYSTEM_ALERT_WINDOW allow") // y el círculo sobre la pantalla
        Scans.take()
        Scans.setKnown("")
        Scans.state = 0
        var appraisal = false
        var app = ""
        lateinit var sheet: View
        fun wait(ms: Long, done: () -> Boolean) {
            val end = SystemClock.elapsedRealtime() + ms
            while (!done() && SystemClock.elapsedRealtime() < end) Thread.sleep(300)
        }
        try {
            ActivityScenario.launch(MainActivity::class.java).use { scenario ->
                scenario.onActivity { a ->
                    // La web no pinta nada en esta prueba, y cargarla le quita fuerza al emulador.
                    (a.findViewById<ViewGroup>(android.R.id.content).getChildAt(0) as WebView).loadUrl("about:blank")
                    sheet = object : View(a) {
                        override fun onDraw(canvas: Canvas) = page(canvas, width, appraisal)
                    }
                    a.setContentView(sheet)
                    app = a.Bridge().info()
                    a.Bridge().startScan()
                }
                wait(90_000) { Scans.state == 1 }
                val before = Scans.state
                appraisal = true
                inst.runOnMainSync { sheet.invalidate() }
                wait(60_000) { Scans.count() > 0 && Scans.state == 2 }
                val after = Scans.state
                Thread.sleep(600) // que el círculo termine de pintarse
                // Si falla, que diga qué había de verdad en pantalla (otra captura, leída aquí) además de lo que vio el servicio.
                val shot = inst.uiAutomation.takeScreenshot().copy(Bitmap.Config.ARGB_8888, false)
                val texts = lines(Tasks.await(TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(InputImage.fromBitmap(shot, 0))))
                val onScreen = Reader.read(shot.width, shot.height, texts) { x, y -> shot.getPixel(x, y) }
                // El círculo, visto en la captura: guardado es un disco claro, a la izquierda, sobre el azul de la ficha.
                var light = 0
                for (y in shot.height * 15 / 100 until shot.height * 35 / 100) for (x in 0 until shot.width / 6) {
                    val p = shot.getPixel(x, y)
                    if (Color.red(p) > 230 && Color.green(p) > 230 && Color.blue(p) > 220) light++
                }
                val out = Scans.take()
                val info = "círculo $before→$after, $light px claros, app $app · $out · en pantalla ${shot.width}x${shot.height}: ${onScreen.why} ${texts.map { it.text }}"
                Log.i("agendago-prueba", info)
                assertEquals(info, 1 to 2, before to after)
                assertTrue(info, light > 2000)
                assertEquals(info, 1, out.getInt("known"))
                assertTrue(info, out.getBoolean("badge") && JSONObject(app).getBoolean("overlay") && JSONObject(app).getString("version").startsWith("1."))
                val scans = out.getJSONArray("scans")
                assertEquals(info, 1, scans.length())
                val s = scans.getJSONObject(0)
                assertEquals(info, treecko, Scan(s.getString("name"), s.getInt("cp"), s.getInt("hp"), s.getInt("a"), s.getInt("d"), s.getInt("s"), s.getBoolean("lucky")))
            }
        } finally {
            inst.targetContext.stopService(Intent(inst.targetContext, ScanService::class.java))
        }
    }

    @Test fun laAppArranca() {
        ActivityScenario.launch(MainActivity::class.java).use {
            Thread.sleep(4000)
            assertEquals(Lifecycle.State.RESUMED, it.state)
        }
    }
}
