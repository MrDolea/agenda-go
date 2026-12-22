package app.agendago

import java.text.Normalizer
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

/** Una línea de texto leída en la pantalla, con su caja en píxeles. */
data class Line(val text: String, val l: Int, val t: Int, val r: Int, val b: Int)

/** Lo que se lee de la ficha de un Pokémon con la valoración abierta. Qué Pokémon es lo decide la web, que tiene los datos del juego. */
data class Scan(val name: String, val cp: Int, val hp: Int, val a: Int, val d: Int, val s: Int, val lucky: Boolean)

/** La cabecera de la ficha, que se ve con la valoración abierta o sin ella: basta para saber si ese Pokémon ya está guardado. */
data class Seen(val name: String, val cp: Int, val hp: Int) {
    /** Dónde está el nombre en la pantalla: mientras siga ahí, la ficha es la misma. No cuenta al comparar dos cabeceras. */
    var at: Line? = null
}

/**
 * Lo que la ficha enseña sin palabras: la estrella de favorito, cuántos destellos de variocolor hay a la vista,
 * cuánto borde nítido tiene el fondo (los fondos normales están desenfocados) y la etiqueta con la fecha de captura.
 */
data class More(val fav: Boolean, val sparkles: Int, val sharp: Int, val date: String)

/** Una casilla del almacén: lo que la lista deja ver de cada Pokémon, y el punto donde va su marca (sobre su barra de vida). */
data class Tile(val name: String, val cp: Int, val shiny: Boolean, val fav: Boolean, val x: Int, val y: Int)

/** La lectura, o el motivo por el que esta pantalla no vale; y la cabecera, si la pantalla es la ficha de un Pokémon. */
class Read(val scan: Scan?, val why: String, val seen: Seen? = null, val more: More? = null)

/**
 * Lee la ficha del juego a partir del texto ya reconocido y de los píxeles. No depende de Android: se prueba con pantallas dibujadas.
 * Todo se mide respecto a las etiquetas «Ataque» y «Defensa» de la valoración, así vale para cualquier tamaño de pantalla.
 */
object Reader {
    private val CP = Regex("^\\D{0,3}(\\d{2,5})$")
    private val HP = Regex("(\\d{1,3})\\s*/\\s*(\\d{1,3})")
    private val LUCKY = Regex("suerte|lucky")
    private val YEAR = Regex("^20\\d\\d$")
    private val DAY = Regex("^\\d{1,2}/\\d{1,2}$")
    private const val RING = 32

    /** La franja de arriba que se relee en blanco y negro, en centésimas del alto: ahí está el PC. */
    const val TOP = 22

    /** ¿Es blanco puro, como las cifras del PC? El fondo y el Pokémon rara vez lo son. */
    fun white(c: Int) = minOf(c shr 16 and 255, c shr 8 and 255, c and 255) >= 235
    fun norm(s: String) = Normalizer.normalize(s.lowercase(), Normalizer.Form.NFD).replace(Regex("[^a-z]"), "")

    /** `top`: la franja de arriba releída en blanco y negro (ver [TOP]); ahí las cifras del PC se leen mejor que sobre el dibujo del Pokémon. */
    fun read(w: Int, h: Int, lines: List<Line>, top: List<Line> = emptyList(), px: (Int, Int) -> Int): Read {
        val atk = lines.find { norm(it.text) in setOf("ataque", "attack") }
        val def = lines.find { norm(it.text) in setOf("defensa", "defense") }
        val (seen, miss) = header(w, h, lines, top, atk?.t ?: h)
        if (atk == null || def == null) return Read(null, "sin valoración", seen)
        val pitch = def.t - atk.t
        if (pitch < h / 60) return Read(null, "valoración rara", seen)

        // PS va una fila por debajo de Defensa, a la misma distancia que hay entre Ataque y Defensa; su etiqueta es corta y puede no leerse.
        val third = lines.find { norm(it.text) in setOf("ps", "hp") && it.t > def.t + pitch / 2 } ?: Line("", atk.l, def.t + pitch, atk.r, def.b + pitch)
        val bars = listOf(atk, def, third).mapIndexed { k, label -> bar(w, h, atk.l, atk.t + k * pitch, pitch, label, px) }
        val longest = bars.maxOf { it.second }
        val shown = bars.joinToString(" ") { "${it.first}/${it.second}" }
        if (longest < w * 15 / 100 || bars.any { it.second < longest * 85 / 100 }) return Read(null, "barras $shown", seen)
        if (seen == null) return Read(null, miss)
        val (a, d, s) = bars.map { (15.0 * it.first / it.second).roundToInt() }
        val lucky = lines.any { LUCKY.containsMatchIn(norm(it.text)) }
        return Read(Scan(seen.name, seen.cp, seen.hp, a, d, s, lucky), "ok", seen, more(w, h, lines, px))
    }

    /**
     * Las casillas del almacén que hay a la vista: cada PC con el nombre que tiene debajo. `lines` son aquí palabras sueltas.
     * Con menos de seis no es el almacén (la ficha también tiene cifras con texto debajo: los caramelos).
     * El juego marca al variocolor con tres destellos verde azulado bajo el PC, a la izquierda, y al favorito con una estrella dorada, a la derecha.
     * Medido sobre una captura real del almacén: unos 165-235 píxeles de destello y 230-255 de estrella por cada 756 de ancho; sin marca, menos de 10.
     */
    fun grid(w: Int, h: Int, lines: List<Line>, px: (Int, Int) -> Int): List<Tile> {
        val unit = w * w / 9500 // esos iconos crecen con la pantalla
        val tiles = lines.mapNotNull { c ->
            val cp = CP.find(c.text.replace(" ", ""))?.groupValues?.get(1)?.toInt() ?: return@mapNotNull null
            val cx = (c.l + c.r) / 2
            val name = lines.filter { it.t > c.b && it.t - c.b < h * 14 / 100 && abs((it.l + it.r) / 2 - cx) < w * 12 / 100 && norm(it.text).length >= 3 }
                .minByOrNull { it.t } ?: return@mapNotNull null
            val shiny = count(w, h, cx - w * 12 / 100, c.b - h * 3 / 1000, cx - w / 200, c.b + h * 32 / 1000, px, ::teal)
            val fav = count(w, h, cx + w * 45 / 1000, c.b - h / 100, cx + w * 14 / 100, c.b + h * 2 / 100, px, ::gold)
            // Con tope: un Pokémon de ese mismo color llenaría la zona entera, y eso no es el icono.
            Tile(name.text.trim(), cp, shiny in unit..unit * 6, fav in unit * 2..unit * 8, cx, name.b + h * 16 / 1000)
        }
        return if (tiles.size >= 6) tiles else emptyList()
    }

    /** Lo que la ficha enseña sin palabras. Se mira por encima de la tarjeta blanca, donde están el Pokémon y su fondo. */
    private fun more(w: Int, h: Int, lines: List<Line>, px: (Int, Int) -> Int): More {
        val l = w * 86 / 100
        val t = h * 55 / 1000
        val r = w * 945 / 1000
        val b = h * 97 / 1000
        // La estrella de arriba a la derecha: rellena de dorado si es favorito, solo el contorno blanco si no.
        val fav = count(w, h, l, t, r, b, px, ::gold) * 100 >= (r - l) * (b - t) * 15
        // La etiqueta naranja de la derecha: el año y, debajo, el día.
        val date = listOfNotNull(lines.find { it.l > w * 6 / 10 && YEAR.matches(it.text.trim()) }, lines.find { it.l > w * 6 / 10 && DAY.matches(it.text.trim()) })
        return More(fav, sparkles(w, h, px), sharp(w, h, px), date.joinToString(" ") { it.text.trim() })
    }

    /**
     * Cuántos destellos hay alrededor del Pokémon: la ficha de un variocolor los suelta sin parar, y no lleva ningún icono fijo que lo diga.
     * Un destello es una estrella de cuatro puntas, girada de cualquier manera: en un anillo alrededor de su centro claro
     * hay cuatro picos a 90° y, entre ellos, cuatro valles. Una mancha lisa, una raya o el arco del nivel no lo cumplen.
     * No se mira donde están el PC, la estrella y la cámara, ni donde este escáner pinta su etiqueta.
     */
    fun sparkles(w: Int, h: Int, px: (Int, Int) -> Int): Int {
        val rings = listOf(w / 150, w / 90, w / 55).map { d -> Array(RING) { k -> intArrayOf((d * cos(2 * PI * k / RING)).roundToInt(), (d * sin(2 * PI * k / RING)).roundToInt()) } }
        val far = rings[2]
        val cores = ArrayList<IntArray>()
        val v = IntArray(RING)
        fun at(x: Int, y: Int) = lo(px(x.coerceIn(0, w - 1), y.coerceIn(0, h - 1)))
        for (y in h * 2 / 100 until h * 31 / 100) for (x in w * 3 / 100 until w * 97 / 100) {
            val label = x < w / 2 && y < h * 95 / 1000
            val cp = x in w * 28 / 100..w * 72 / 100 && y in h * 45 / 1000..h * 95 / 1000
            val icons = x > w * 82 / 100 && y in h * 45 / 1000..h * 17 / 100
            if (label || cp || icons) continue
            val c = at(x, y)
            if (c < 205) continue
            if (minOf(at(x + far[0][0], y + far[0][1]), at(x + far[3][0], y + far[3][1]), at(x + far[5][0], y + far[5][1])) >= c - 25) continue // liso
            if (cores.any { abs(it[0] - x) < w / 40 && abs(it[1] - y) < w / 40 }) continue // ese ya está contado
            val star = rings.any { ring ->
                for (k in 0 until RING) v[k] = at(x + ring[k][0], y + ring[k][1])
                val turns = 0 until RING / 4 // las cuatro puntas pueden caer en cualquier giro
                turns.any { o ->
                    var arms = 255
                    var gaps = 0
                    for (i in 0 until 4) {
                        arms = minOf(arms, v[o + i * 8])
                        for (j in 3..5) gaps = maxOf(gaps, v[(o + j + i * 8) % RING])
                    }
                    arms - gaps >= 40 && c >= arms
                }
            }
            if (star) cores.add(intArrayOf(x, y))
        }
        return cores.size
    }

    /**
     * Cuánto borde nítido hay en el fondo, en milésimas: la mayor de tres zonas donde no suele llegar el Pokémon (arriba a la derecha y los dos lados).
     * Medido sobre fichas reales: un fondo normal, desenfocado, da de 0 a 5; uno especial, que es un dibujo, de 22 a 39.
     * Lo blanco no cuenta: son destellos o letras. Las zonas esquivan el marco y la etiqueta que pinta este escáner;
     * la de arriba se queda en el 88 % del ancho, antes de donde el marco dobla la esquina de la pantalla.
     * shortcut: un Pokémon tan ancho que llegue a los lados pasa por dibujo; se toma la medida más baja de todas las miradas, por si se mueve.
     */
    fun sharp(w: Int, h: Int, px: (Int, Int) -> Int): Int {
        val k = maxOf(2, (w + 189) / 378) // el paso crece con la pantalla, para medir lo mismo en todas
        fun zone(l: Int, t: Int, r: Int, b: Int): Int {
            var n = 0
            var all = 0
            for (y in t until b step k) for (x in l until r step k) {
                all++
                val p = px(x, y)
                val q = px(x + k, y)
                val s = px(x, y + k)
                if (lo(p) >= 225 || lo(q) >= 225 || lo(s) >= 225) continue
                if (abs(lum(p) - lum(q)) >= 28 || abs(lum(p) - lum(s)) >= 28) n++
            }
            return 1000 * n / all
        }
        return maxOf(zone(w / 2, h * 15 / 1000, w * 88 / 100, h * 4 / 100), zone(w * 3 / 100, h * 12 / 100, w / 10, h * 24 / 100), zone(w * 9 / 10, h * 17 / 100, w * 97 / 100, h * 24 / 100))
    }

    private const val COLS = 46
    private const val ROWS = 78
    private const val SPOTS = 24

    /**
     * La pantalla resumida en unos miles de puntos de luz (una columna cada 2 % del ancho, una fila cada 1 % del alto),
     * para saber de un vistazo si se ha movido, sin leerla entera. No mira arriba ni pegado a los bordes,
     * donde este escáner pinta su etiqueta y su marco.
     */
    fun sign(w: Int, h: Int, px: (Int, Int) -> Int): IntArray {
        val out = IntArray(COLS * ROWS)
        for (c in 0 until COLS) {
            val x = w * (4 + 2 * c) / 100
            for (r in 0 until ROWS) out[c * ROWS + r] = lum(px(x, h * (15 + r) / 100))
        }
        return out
    }

    /**
     * ¿Se ha movido la pantalla entre dos resúmenes? `marks`: por dónde caen las marcas que este escáner pinta sobre el almacén
     * (el centro de cada una); las columnas de su alrededor no cuentan, o ponerlas y quitarlas parecería movimiento.
     * Tiene que cambiar en dos tercios del ancho: una animación suelta o el tirador de la lista no son moverse.
     */
    fun moved(a: IntArray, b: IntArray, w: Int, marks: List<Int> = emptyList()): Boolean {
        var thirds = 0
        for (t in 0 until 3) {
            var cols = 0
            for (c in COLS * t / 3 until COLS * (t + 1) / 3) {
                val x = w * (4 + 2 * c) / 100
                if (marks.any { abs(it - x) < w * 45 / 1000 }) continue
                var hits = 0
                for (r in 0 until ROWS) if (abs(a[c * ROWS + r] - b[c * ROWS + r]) >= 24) hits++
                if (hits >= 2) cols++
            }
            if (cols >= 2) thirds++
        }
        return thirds >= 2
    }

    /** Lo que hay escrito en una línea, resumido en puntos de luz a tres alturas: para saber de un vistazo si sigue ahí. */
    fun trace(at: Line, w: Int, h: Int, px: (Int, Int) -> Int): IntArray {
        val out = IntArray(3 * SPOTS)
        for (k in 0 until 3) {
            val y = (at.t + (at.b - at.t) * (k + 1) / 4).coerceIn(0, h - 1)
            for (i in 0 until SPOTS) out[k * SPOTS + i] = lum(px((at.l + (at.r - at.l) * (2 * i + 1) / (2 * SPOTS)).coerceIn(0, w - 1), y))
        }
        return out
    }

    /** ¿Ha cambiado lo escrito en esa línea? Tiene que cambiar la sexta parte de los puntos: una mota que pasa por encima no es irse. */
    fun changed(a: IntArray, b: IntArray): Boolean {
        var hits = 0
        for (i in a.indices) if (abs(a[i] - b[i]) >= 40) hits++
        return hits * 6 >= a.size
    }

    private const val LANES = 28
    private const val FROM = 26 // la lista del almacén, en centésimas del alto: por debajo de su cabecera y por encima de sus botones
    private const val TO = 90
    private const val REACH = 10 // hasta dónde se busca el desplazamiento: menos que una fila de casillas, que se parecen entre sí

    private fun lane(c: Int, w: Int) = w * (6 + 3 * c) / 100

    /**
     * Unas franjas verticales de la pantalla, píxel a píxel (una cada 3 % del ancho, sin llegar al tirador de la derecha):
     * con las de dos imágenes seguidas se mide cuánto se ha deslizado el almacén (ver [shift]).
     * `column(x, y, to, at, n)` deja en `to`, desde `at`, los `n` píxeles de la columna `x` que hay de `y` hacia abajo.
     * `into`: una tabla ya usada, para no gastar otra en cada imagen.
     */
    fun lanes(w: Int, h: Int, into: IntArray?, column: (Int, Int, IntArray, Int, Int) -> Unit): IntArray {
        val n = h * (TO - FROM) / 100
        val out = into?.takeIf { it.size == LANES * n } ?: IntArray(LANES * n)
        for (c in 0 until LANES) {
            column(lane(c, w), h * FROM / 100, out, c * n, n)
            for (i in c * n until (c + 1) * n) out[i] = lum(out[i])
        }
        return out
    }

    /** Lo que se diferencian `a` y `b` con `b` corrida `d` píxeles. Con tope: pasado de `stop`, ese desplazamiento ya no puede ganar y se deja de sumar. */
    private fun gap(a: IntArray, b: IntArray, on: IntArray, n: Int, reach: Int, d: Int, stop: Int): Int {
        var sum = 0
        for (c in on) {
            var i = c * n + reach
            val end = (c + 1) * n - reach
            while (i < end) {
                sum += abs(a[i] - b[i + d])
                i += 3
            }
            if (sum > stop) break
        }
        return sum
    }

    /**
     * Cuántos píxeles ha bajado la lista entre dos imágenes (negativo: ha subido), o null si no se sabe: la pantalla ha cambiado
     * y ningún desplazamiento lo explica, porque va demasiado rápido o porque ya es otra cosa.
     * Se prueba cada desplazamiento hasta una décima del alto y gana el que deja las dos imágenes más iguales. No hay cifras fijas:
     * «iguales» se mide contra lo que se diferencia la primera imagen de sí misma corrida a lo lejos, que es lo que da un desplazamiento cualquiera.
     * `marks`: como en [moved], las franjas que pasan por las marcas no cuentan.
     */
    fun shift(a: IntArray, b: IntArray, w: Int, h: Int, marks: List<Int> = emptyList()): Int? {
        val n = a.size / LANES
        val reach = h * REACH / 100
        if (b.size != a.size || n <= 2 * reach) return null
        val on = (0 until LANES).filter { c -> marks.none { abs(it - lane(c, w)) < w * 45 / 1000 } }.toIntArray()
        val wild = gap(a, a, on, n, reach, reach, Int.MAX_VALUE)
        val zero = gap(a, b, on, n, reach, 0, Int.MAX_VALUE)
        var best = zero
        var at = 0
        for (k in 1..reach) {
            val down = gap(a, b, on, n, reach, k, best)
            if (down < best) {
                best = down
                at = k
            }
            val up = gap(a, b, on, n, reach, -k, best)
            if (up < best) {
                best = up
                at = -k
            }
        }
        return when {
            // Si gana el desplazamiento más largo que se prueba, lo más seguro es que el de verdad sea mayor.
            at != 0 && abs(at) < reach && best * 4 <= zero * 3 && best <= wild * 2 / 5 -> at
            zero <= wild / 4 -> 0 // apenas ha cambiado: sigue donde estaba
            else -> null
        }
    }

    private fun lo(c: Int) = minOf(c shr 16 and 255, c shr 8 and 255, c and 255)
    private fun lum(c: Int) = ((c shr 16 and 255) * 3 + (c shr 8 and 255) * 6 + (c and 255)) / 10

    /** El verde azulado oscuro de los destellos con que el almacén marca al variocolor. */
    private fun teal(c: Int): Boolean {
        val r = c shr 16 and 255
        val b = c and 255
        return r <= 70 && (c shr 8 and 255) in 70..125 && b in 100..150 && b - r >= 55
    }

    /** El dorado de la estrella de favorito. */
    private fun gold(c: Int) = (c shr 16 and 255) >= 215 && (c shr 8 and 255) in 150..215 && (c and 255) <= 70

    private fun count(w: Int, h: Int, l: Int, t: Int, r: Int, b: Int, px: (Int, Int) -> Int, hit: (Int) -> Boolean): Int {
        var n = 0
        for (y in maxOf(0, t) until minOf(h, b)) for (x in maxOf(0, l) until minOf(w, r)) if (hit(px(x, y))) n++
        return n
    }

    /** Nombre, PC y PS de la ficha, o qué falta. `bottom`: donde empieza la valoración si está abierta; si no, el final de la pantalla. */
    private fun header(w: Int, h: Int, lines: List<Line>, top: List<Line>, bottom: Int): Pair<Seen?, String> {
        // El PC va arriba, centrado y en grande. Puede venir incompleto: un Pokémon grande tapa alguna cifra. Se da lo leído; la web lo completa con los PS y la valoración.
        // shortcut: si el Pokémon tapa el PC entero no hay lectura; identificarlo por peso y altura si llega a pasar.
        fun cp(from: List<Line>) = from.filter { it.b < h * 3 / 10 && abs((it.l + it.r) / 2 - w / 2) < w / 4 && CP.matches(it.text.replace(" ", "")) }.maxByOrNull { it.b - it.t }
        val cpLine = cp(top) ?: cp(lines) ?: return null to "sin PC"
        // Los PS van centrados bajo el nombre. Hay más cifras con barra en la ficha: la etiqueta con la fecha de captura (a la derecha, más arriba)
        // y la frase de la valoración; de las centradas, la de más arriba.
        val hpLine = lines.filter { it.t > cpLine.b && it.b < bottom && HP.containsMatchIn(it.text) && abs((it.l + it.r) / 2 - w / 2) < w / 6 }
            .minByOrNull { it.t } ?: return null to "sin PS"
        // El nombre es el texto justo encima de los PS; «Pokémon con suerte» no cuenta.
        val name = lines.filter { it.t > cpLine.b && it.b <= (hpLine.t + hpLine.b) / 2 && it !== hpLine && norm(it.text).length >= 3 && !LUCKY.containsMatchIn(norm(it.text)) }
            .maxByOrNull { it.b } ?: return null to "sin nombre"
        return Seen(name.text.trim(), CP.find(cpLine.text.replace(" ", ""))!!.groupValues[1].toInt(), HP.find(hpLine.text)!!.groupValues[2].toInt()).also { it.at = name } to "ok"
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
