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
import android.view.WindowInsets
import android.view.WindowManager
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
        text("CP 839", 540f, 205f, 105f, 0xFFFFFFFF.toInt()) // a la altura de la ficha real: entre el 5 y el 9 % del alto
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
    private val stored = listOf("Treecko" to 839, "Pidgey" to 412, "Squirtle" to 1203, "Rattata" to 96, "Eevee" to 655, "Snorlax" to 2890, "Machop" to 301, "Geodude" to 577, "Abra" to 143)

    /** Un almacén como el del juego: tres por fila, arriba «CP» en pequeño pegado a la cifra y abajo el nombre. El tercero lleva los destellos del variocolor. */
    private fun storage(c: Canvas, w: Int) {
        val k = w / 1080f
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = Typeface.DEFAULT_BOLD
            textAlign = Paint.Align.CENTER
        }
        c.drawColor(0xFFF0F0F0.toInt())
        stored.forEachIndexed { i, (name, cp) ->
            val x = (180 + 360 * (i % 3)) * k
            val y = (520 + 600 * (i / 3)) * k
            p.color = 0xFF44696C.toInt()
            p.textAlign = Paint.Align.LEFT
            p.textSize = 64 * k
            val digits = p.measureText("$cp")
            p.textSize = 28 * k
            val label = p.measureText("CP") + 6 * k
            val left = x - (label + digits) / 2
            c.drawText("CP", left, y, p)
            p.textSize = 64 * k
            c.drawText("$cp", left + label, y, p)
            p.textAlign = Paint.Align.CENTER
            p.textSize = 52 * k
            c.drawText(name, x, y + 330 * k, p)
            if (i != 2) return@forEachIndexed
            p.color = 0xFF206070.toInt()
            c.drawRect(x - 100 * k, y + 20 * k, x - 76 * k, y + 44 * k, p)
        }
    }

    /** Lo que la ficha enseña sin palabras, dibujado con bordes suaves como los de una pantalla de verdad: estrella, destellos, fondo de dibujo y fecha. */
    @Test fun leeLosDetallesDibujados() {
        val bmp = Bitmap.createBitmap(1080, 2400, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        page(c, 1080)
        val ocr = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        val plain = Reader.read(1080, 2400, lines(Tasks.await(ocr.process(InputImage.fromBitmap(bmp, 0))))) { x, y -> bmp.getPixel(x, y) }
        assertEquals(plain.why, More(false, 0, 0, "2025 06/29"), plain.more)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.color = 0xFFF0B400.toInt()
        c.drawCircle(974f, 182f, 34f, p) // la estrella, rellena
        p.color = Color.WHITE
        p.strokeWidth = 4f
        for ((x, y, turn) in listOf(Triple(300f, 420f, 25f), Triple(780f, 560f, 70f))) { // dos destellos, cada uno con su giro
            c.save()
            c.rotate(turn, x, y)
            c.drawLine(x - 24, y, x + 24, y, p)
            c.drawLine(x, y - 24, x, y + 24, p)
            c.restore()
        }
        p.color = 0xFF802020.toInt()
        for (x in 560 until 1040 step 12) c.drawRect(x.toFloat(), 40f, x + 6f, 96f, p) // arriba a la derecha, rayas nítidas
        val read = Reader.read(1080, 2400, lines(Tasks.await(ocr.process(InputImage.fromBitmap(bmp, 0))))) { x, y -> bmp.getPixel(x, y) }
        val more = read.more!!
        Log.i("agendago-prueba", "detalles: $more")
        assertEquals("$more", Triple(true, 2, "2025 06/29"), Triple(more.fav, more.sparkles, more.date))
        assertTrue("$more", more.sharp > 200)
    }

    @Test fun leeUnAlmacenDibujado() {
        val bmp = Bitmap.createBitmap(1080, 2400, Bitmap.Config.ARGB_8888)
        storage(Canvas(bmp), 1080)
        val found = words(Tasks.await(TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(InputImage.fromBitmap(bmp, 0))))
        val tiles = Reader.grid(1080, 2400, found) { x, y -> bmp.getPixel(x, y) }
        assertEquals("$found", stored, tiles.sortedBy { it.y / 100 * 10000 + it.x }.map { it.name to it.cp })
        assertEquals("$tiles", listOf("Squirtle"), tiles.filter { it.shiny }.map { it.name })
        assertTrue("$tiles", tiles.none { it.fav })
    }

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
     * Sin valorar, el marco la da por nueva (rojo); al abrir la valoración se lee, llega a lo que recoge la web y el marco pasa a guardada (verde).
     * Después, con el almacén delante, cada Pokémon lleva su marca: verde el recién guardado, roja los demás.
     */
    @Test fun escaneaLoQueHayEnPantalla() {
        val inst = InstrumentationRegistry.getInstrumentation()
        fun sh(cmd: String) = ParcelFileDescriptor.AutoCloseInputStream(inst.uiAutomation.executeShellCommand(cmd)).use { it.readBytes() }
        sh("appops set app.agendago PROJECT_MEDIA allow") // concede la captura sin el diálogo, que una prueba no puede pulsar
        sh("pm grant app.agendago android.permission.POST_NOTIFICATIONS")
        sh("appops set app.agendago SYSTEM_ALERT_WINDOW allow") // y pintar sobre la pantalla
        sh("settings put secure immersive_mode_confirmations confirmed") // sin el aviso de pantalla completa, que taparía la ficha
        // Ni el de «no responde»: en el emulador el lanzador se atasca a ratos, y su aviso tapa la ficha y esconde el marco.
        sh("settings put global hide_error_dialogs 1")
        sh("logcat -b system -c") // para ver al final si algo ha dejado de responder durante esta prueba
        Scans.take()
        Scans.setKnown("")
        Scans.state = 0
        var appraisal = false
        var list = false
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
                        override fun onDraw(canvas: Canvas) = if (list) storage(canvas, width) else page(canvas, width, appraisal)
                    }
                    a.setContentView(sheet)
                    // A pantalla completa, como el juego: lo dibujado cae en la pantalla donde cae en la ficha real.
                    a.window.attributes = a.window.attributes.apply { layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES }
                    a.window.setDecorFitsSystemWindows(false)
                    a.window.insetsController?.hide(WindowInsets.Type.systemBars())
                    app = a.Bridge().info()
                    a.Bridge().startScan()
                }
                val t0 = SystemClock.elapsedRealtime()
                wait(90_000) { Scans.state == 1 }
                val before = Scans.state
                val took = SystemClock.elapsedRealtime() - t0
                val cpu = String(sh("dumpsys cpuinfo")).lineSequence().take(8).joinToString(" ¦ ") { it.trim().take(110) }
                appraisal = true
                inst.runOnMainSync { sheet.invalidate() }
                wait(60_000) { Scans.count() > 0 && Scans.state == 2 }
                val after = Scans.state
                Thread.sleep(600) // que el marco termine de pintarse
                // Si falla, que diga qué había de verdad en pantalla (otra captura, leída aquí) además de lo que vio el servicio.
                val shot = inst.uiAutomation.takeScreenshot().copy(Bitmap.Config.ARGB_8888, false)
                val texts = lines(Tasks.await(TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(InputImage.fromBitmap(shot, 0))))
                val onScreen = Reader.read(shot.width, shot.height, texts) { x, y -> shot.getPixel(x, y) }
                // El marco, visto en la captura: guardado es una raya verde pegada al borde izquierdo, de arriba abajo.
                fun green(p: Int) = Color.green(p) > 170 && Color.red(p) < 140 && Color.blue(p) < 190
                fun red(p: Int) = Color.red(p) > 200 && Color.green(p) < 150 && Color.blue(p) < 160
                var edge = 0
                for (y in 0 until shot.height) for (x in 0 until shot.width / 100) if (green(shot.getPixel(x, y))) edge++
                val out = Scans.take()
                // Y el almacén: el Treecko recién guardado lleva marca verde; los otros ocho, roja.
                list = true
                inst.runOnMainSync { sheet.invalidate() }
                wait(90_000) { Scans.marks == stored.size }
                Thread.sleep(600)
                val grid = inst.uiAutomation.takeScreenshot().copy(Bitmap.Config.ARGB_8888, false)
                val tiles = Reader.grid(grid.width, grid.height, words(Tasks.await(TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(InputImage.fromBitmap(grid, 0))))) { x, y -> grid.getPixel(x, y) }
                val marks = tiles.map { t ->
                    var ok = 0
                    var no = 0
                    for (y in t.y - 40..t.y + 40) for (x in t.x - 40..t.x + 40) grid.getPixel(x, y).let { if (green(it)) ok++ else if (red(it)) no++ }
                    "${t.name} ${if (ok > 600) "verde" else if (no > 600) "roja" else "nada"}"
                }
                // ¿Ha dejado de responder alguna app mientras se escaneaba? El sistema lo apunta, con quién acaparaba el procesador.
                val anr = String(sh("logcat -d -b system -s ActivityManager:E")).lineSequence().dropWhile { "ANR in" !in it }.take(30)
                    .joinToString(" ¦ ") { it.substringAfter("ActivityManager: ").take(150) }
                val info = "marco $before→$after (a los $took ms), $edge px verdes en el borde, ${Scans.marks} marcas: $marks, app $app · $out · en pantalla ${shot.width}x${shot.height}: ${onScreen.why} ${texts.map { it.text }} · procesador: $cpu · sin responder: $anr"
                Log.i("agendago-prueba", info)
                assertEquals(info, 1 to 2, before to after)
                assertTrue(info, edge > shot.height * 5)
                assertEquals(info, stored.map { (name) -> "$name ${if (name == "Treecko") "verde" else "roja"}" }.sorted(), marks.sorted())
                assertEquals(info, 1, out.getInt("known"))
                assertTrue(info, out.getBoolean("badge") && JSONObject(app).getBoolean("overlay") && JSONObject(app).getString("version").startsWith("1."))
                val scans = out.getJSONArray("scans")
                assertEquals(info, 1, scans.length())
                val s = scans.getJSONObject(0)
                assertEquals(info, treecko, Scan(s.getString("name"), s.getInt("cp"), s.getInt("hp"), s.getInt("a"), s.getInt("d"), s.getInt("s"), s.getBoolean("lucky")))
                // Del color no se sabe (no se pasó antes por el almacén) y no hay destellos; ni favorito ni fondo especial.
                assertEquals(info, "2025 06/29 true false false false", "${s.getString("date")} ${s.isNull("shiny")} ${s.getBoolean("glint")} ${s.getBoolean("fav")} ${s.getBoolean("bg")}")
                assertEquals(info, "", anr) // escanear no puede dejar sin aire al resto del móvil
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
