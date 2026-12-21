package app.agendago

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import androidx.lifecycle.Lifecycle
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith

/** En un Android de verdad (el emulador de GitHub): el reconocimiento de texto real sobre una ficha dibujada, y que la app arranca. */
@RunWith(AndroidJUnit4::class)
class OcrTest {
    @Test fun leeUnaFichaDibujada() {
        val w = 1080
        val h = 2400
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = Typeface.DEFAULT_BOLD }
        fun text(s: String, x: Float, y: Float, size: Float, color: Int, align: Paint.Align = Paint.Align.CENTER) {
            p.color = color
            p.textSize = size
            p.textAlign = align
            c.drawText(s, x, y, p)
        }
        fun rect(l: Int, t: Int, r: Int, b: Int, color: Int) {
            p.color = color
            c.drawRect(l.toFloat(), t.toFloat(), r.toFloat(), b.toFloat(), p)
        }
        c.drawColor(0xFF4F8FC0.toInt())
        text("PC 839", w / 2f, 260f, 120f, 0xFFFFFFFF.toInt())
        rect(0, 1000, w, h, 0xFFFFFFFF.toInt())
        text("Treecko", w / 2f, 1130f, 84f, 0xFF44696C.toInt())
        rect(240, 1180, 840, 1196, 0xFF6DEDB1.toInt())
        text("94 / 94 PS", w / 2f, 1260f, 44f, 0xFF7A8A8C.toInt())
        // La valoración: cada etiqueta y, debajo, su barra de tres tramos.
        listOf("Ataque" to 15, "Defensa" to 7, "PS" to 0).forEachIndexed { k, (label, iv) ->
            val y = 1700 + k * 130
            text(label, 140f, y.toFloat(), 40f, 0xFF44696C.toInt(), Paint.Align.LEFT)
            var drawn = 0
            for (x in 140 until 560) {
                if ((x - 140) % 140 >= 134) continue
                rect(x, y + 24, x + 1, y + 50, if (drawn < 402 * iv / 15) 0xFFE29436.toInt() else 0xFFE2E2E2.toInt())
                drawn++
            }
        }
        val found = lines(Tasks.await(TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(InputImage.fromBitmap(bmp, 0))))
        val read = Reader.read(w, h, found) { x, y -> bmp.getPixel(x, y) }
        assertEquals("${read.why} $found", Scan("Treecko", 839, 94, 15, 7, 0, false), read.scan)
    }

    @Test fun laAppArranca() {
        ActivityScenario.launch(MainActivity::class.java).use {
            Thread.sleep(4000)
            assertEquals(Lifecycle.State.RESUMED, it.state)
        }
    }
}
