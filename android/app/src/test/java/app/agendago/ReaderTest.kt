package app.agendago

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** El lector, con una pantalla dibujada a mano: texto ya reconocido más los píxeles de las barras. */
class ReaderTest {
    private val w = 1080
    private val h = 2400
    private val px = IntArray(w * h) { 0xFFFFFF }
    private fun rect(l: Int, t: Int, r: Int, b: Int, color: Int) {
        for (y in t until b) for (x in l until r) px[y * w + x] = color
    }

    /** Barra de tres tramos separados por rayas blancas, rellena hasta `iv` de 15. */
    private fun bar(l: Int, t: Int, iv: Int) {
        var drawn = 0
        for (x in l until l + 420) {
            if ((x - l) % 140 >= 134) continue
            rect(x, t, x + 1, t + 26, if (drawn < 402 * iv / 15) 0xE29436 else 0xE2E2E2)
            drawn++
        }
    }

    private val labels = listOf(Line("Ataque", 140, 1668, 270, 1708), Line("Defensa", 140, 1798, 290, 1838), Line("PS", 140, 1928, 186, 1968))
    private val page = listOf(
        Line("12:34", 60, 30, 150, 60), // el reloj no es el PC
        Line("PC 839", 380, 170, 700, 270),
        Line("Treecko", 400, 1065, 680, 1140),
        Line("94 / 94 PS", 430, 1225, 650, 1265),
    )
    private fun read(lines: List<Line>) = Reader.read(w, h, lines) { x, y -> px[y * w + x] }

    private fun draw(a: Int, d: Int, s: Int) {
        labels.forEach { rect(it.l, it.t, it.r, it.b, 0x44696C) } // las letras, que no deben contarse como barra
        bar(140, 1724, a)
        bar(140, 1854, d)
        bar(140, 1984, s)
        rect(60, 2080, 1020, 2082, 0xCCCCCC) // el borde del recuadro: una raya fina no es una barra
    }

    @Test fun leeLaFicha() {
        draw(15, 7, 0)
        assertEquals(Scan("Treecko", 839, 94, 15, 7, 0, false), read(page + labels).scan)
    }

    @Test fun leeCadaValorDeLasBarras() {
        for (iv in 0..15) {
            draw(iv, 15 - iv, (iv * 7) % 16)
            val scan = read(page + labels).scan!!
            assertEquals(listOf(iv, 15 - iv, (iv * 7) % 16), listOf(scan.a, scan.d, scan.s))
        }
    }

    @Test fun conSuerteNoEsElNombre() {
        draw(10, 10, 10)
        val scan = read(page + labels + Line("POKÉMON CON SUERTE", 330, 1160, 750, 1195)).scan!!
        assertEquals("Treecko" to true, scan.name to scan.lucky)
    }

    @Test fun sinValoracionNoHayLectura() {
        draw(10, 10, 10)
        val r = read(page)
        assertNull(r.scan)
        assertEquals("sin valoración", r.why)
    }

    @Test fun sinValoracionSeReconoceLaFicha() {
        // Más abajo en la ficha hay otra cifra con barra, la fecha de captura: los PS son la de arriba.
        val r = read(listOf(Line("21/12/2026", 400, 2200, 680, 2240)) + page)
        assertNull(r.scan)
        assertEquals(Seen("Treecko", 839, 94), r.seen)
        assertNull(read(listOf(Line("Tienda", 400, 300, 680, 380))).seen) // cualquier otra pantalla no es una ficha
    }

    @Test fun sabeCualesEstanYaGuardados() {
        Scans.setKnown("839|94|Treecko\n1500|120|Raichu (Alolan)\nlínea rota")
        assertTrue(Scans.knows(Seen("Treecko", 839, 94)))
        assertTrue(Scans.knows(Seen("Treecko ♂", 839, 94))) // el signo del sexo, leído junto al nombre
        assertTrue(Scans.knows(Seen("Raichu", 1500, 120))) // en el juego la forma no va en el nombre
        assertFalse(Scans.knows(Seen("Treecko", 840, 94)))
        assertFalse(Scans.knows(Seen("Torchic", 839, 94)))
        assertFalse(Scans.knows(Seen("Mudkip", 500, 80)))
        Scans.add(Scan("Mudkip", 500, 80, 1, 2, 3, false)) // recién valorado: desde ya, guardado
        assertTrue(Scans.knows(Seen("Mudkip", 500, 80)))
        Scans.setKnown("")
        assertFalse(Scans.knows(Seen("Treecko", 839, 94)))
    }

    @Test fun sinBarrasNoSeInventaNada() {
        val r = read(page + labels) // pantalla en blanco bajo las etiquetas
        assertNull(r.scan)
        assertEquals("barras 0/0 0/0 0/0", r.why)
    }
}
