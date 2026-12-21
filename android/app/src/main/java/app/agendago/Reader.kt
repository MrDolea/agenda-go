package app.agendago

import java.text.Normalizer
import kotlin.math.abs
import kotlin.math.roundToInt

/** Una línea de texto leída en la pantalla, con su caja en píxeles. */
data class Line(val text: String, val l: Int, val t: Int, val r: Int, val b: Int)

/** Lo que se lee de la ficha de un Pokémon con la valoración abierta. Qué Pokémon es lo decide la web, que tiene los datos del juego. */
data class Scan(val name: String, val cp: Int, val hp: Int, val a: Int, val d: Int, val s: Int, val lucky: Boolean)

/** La lectura, o el motivo por el que esta pantalla no vale. */
class Read(val scan: Scan?, val why: String)

/**
 * Lee la ficha del juego a partir del texto ya reconocido y de los píxeles. No depende de Android: se prueba con pantallas dibujadas.
 * Todo se mide respecto a las etiquetas «Ataque» y «Defensa» de la valoración, así vale para cualquier tamaño de pantalla.
 */
object Reader {
    private val CP = Regex("^\\D{0,3}(\\d{2,5})$")
    private val HP = Regex("(\\d{1,3})\\s*/\\s*(\\d{1,3})")
    private val LUCKY = Regex("suerte|lucky")
    private fun norm(s: String) = Normalizer.normalize(s.lowercase(), Normalizer.Form.NFD).replace(Regex("[^a-z]"), "")

    fun read(w: Int, h: Int, lines: List<Line>, px: (Int, Int) -> Int): Read {
        val atk = lines.find { norm(it.text) in setOf("ataque", "attack") } ?: return Read(null, "sin valoración")
        val def = lines.find { norm(it.text) in setOf("defensa", "defense") } ?: return Read(null, "sin valoración")
        val pitch = def.t - atk.t
        if (pitch < h / 60) return Read(null, "valoración rara")

        // PS va una fila por debajo de Defensa, a la misma distancia que hay entre Ataque y Defensa; su etiqueta es corta y puede no leerse.
        val third = lines.find { norm(it.text) in setOf("ps", "hp") && it.t > def.t + pitch / 2 } ?: Line("", atk.l, def.t + pitch, atk.r, def.b + pitch)
        val bars = listOf(atk, def, third).mapIndexed { k, label -> bar(w, h, atk.l, atk.t + k * pitch, pitch, label, px) }
        val longest = bars.maxOf { it.second }
        val shown = bars.joinToString(" ") { "${it.first}/${it.second}" }
        if (longest < w * 15 / 100 || bars.any { it.second < longest * 85 / 100 }) return Read(null, "barras $shown")
        val (a, d, s) = bars.map { (15.0 * it.first / it.second).roundToInt() }

        val cpLine = lines.filter { it.b < h * 3 / 10 && CP.matches(it.text.replace(" ", "")) }.maxByOrNull { it.b - it.t }
            ?: return Read(null, "sin PC")
        val hpLine = lines.find { it.t > cpLine.b && it.b < atk.t && HP.containsMatchIn(it.text) } ?: return Read(null, "sin PS")
        // El nombre es el texto justo encima de los PS; «Pokémon con suerte» no cuenta.
        val lucky = lines.any { LUCKY.containsMatchIn(norm(it.text)) }
        val name = lines.filter { it.t > cpLine.b && it.b <= (hpLine.t + hpLine.b) / 2 && it !== hpLine && norm(it.text).length >= 3 && !LUCKY.containsMatchIn(norm(it.text)) }
            .maxByOrNull { it.b } ?: return Read(null, "sin nombre")

        val cp = CP.find(cpLine.text.replace(" ", ""))!!.groupValues[1].toInt()
        val hp = HP.find(hpLine.text)!!.groupValues[2].toInt()
        return Read(Scan(name.text.trim(), cp, hp, a, d, s, lucky), "ok")
    }

    /**
     * La barra de la fila que empieza en `top`: (píxeles rellenos, píxeles de barra) a lo largo de ella.
     * Se busca en toda la fila, esté la barra debajo de la etiqueta o a su derecha. Una raya fina (un borde) no cuenta: la barra tiene grosor.
     */
    private fun bar(w: Int, h: Int, left: Int, top: Int, pitch: Int, label: Line, px: (Int, Int) -> Int): Pair<Int, Int> {
        val x0 = maxOf(0, left - w / 100)
        val x1 = minOf(w - 1, left + w * 6 / 10)
        val gapMax = w / 50 // los tramos de la barra van separados por rayas finas; un hueco mayor ya es otra cosa
        val rows = (maxOf(0, top) until minOf(h, top + pitch) step 2).map { y ->
            var fill = 0
            var total = 0
            var gap = 0
            var best = 0 to 0
            for (x in x0..x1) {
                val inLabel = y in label.t..label.b && x in label.l..label.r // las letras de la etiqueta no son barra
                val kind = if (inLabel) 0 else kind(px(x, y))
                if (kind != 0) {
                    gap = 0
                    total++
                    if (kind == 2) fill++
                } else if (total > 0 && ++gap > gapMax) {
                    if (total > best.second) best = fill to total
                    fill = 0
                    total = 0
                    gap = 0
                }
            }
            if (total > best.second) fill to total else best
        }
        val tol = w / 50
        return rows.indices.filter { i -> i in 1 until rows.size - 1 && abs(rows[i - 1].second - rows[i].second) <= tol && abs(rows[i + 1].second - rows[i].second) <= tol }
            .map { rows[it] }.maxByOrNull { it.second } ?: (0 to 0)
    }

    /** 0: fondo blanco · 1: tramo vacío (gris) · 2: tramo relleno (de color). */
    private fun kind(c: Int): Int {
        val r = c shr 16 and 255
        val g = c shr 8 and 255
        val b = c and 255
        val hi = maxOf(r, g, b)
        val lo = minOf(r, g, b)
        return if (lo >= 238) 0 else if (hi - lo >= 45) 2 else 1
    }
}
