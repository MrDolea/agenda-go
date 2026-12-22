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

    /** Las medidas de una captura real del juego en inglés (756×1674, llevadas a este ancho): etiqueta de fecha a la derecha y un PC con la primera cifra tapada. */
    @Test fun leeUnaFichaRealConFechaYElPcTapado() {
        val real = listOf(
            Line("CP", 369, 154, 429, 193), // el PC es 5165: el Pokémon tapa el 5, y sobre su dibujo las cifras no se leen
            Line("2025", 946, 851, 1031, 886), Line("06/29", 954, 897, 1031, 926),
            Line("Zacian", 436, 960, 643, 1023), Line("168 / 168 HP", 454, 1091, 626, 1117),
            Line("66.44kg", 140, 1250, 315, 1300), Line("FAIRY / STEEL", 447, 1318, 640, 1344),
            Line("Attack", 129, 1746, 257, 1779), Line("Defense", 129, 1846, 257, 1879), Line("HP", 129, 1944, 174, 1976),
            Line("This Zacian was caught on 6/29/2025", 76, 2154, 893, 2200),
        )
        real.filter { it.t in 1700..2000 }.forEach { rect(it.l, it.t, it.r, it.b, 0xF2A64A) }
        bar(127, 1796, 11)
        bar(127, 1896, 11)
        bar(127, 1994, 15)
        val top = listOf(Line("165", 493, 131, 640, 203)) // en la franja en blanco y negro sí
        fun both(lines: List<Line>, top: List<Line>) = Reader.read(w, h, lines, top) { x, y -> px[y * w + x] }
        assertEquals(Scan("Zacian", 165, 168, 11, 11, 15, false), both(real, top).scan)
        assertEquals(Seen("Zacian", 165, 168), both(real.filter { it.t < 1700 }, top).seen) // sin la valoración, la misma cabecera
        assertEquals("sin PC", both(real, emptyList()).why)
        // Si las dos lecturas traen el PC, manda la franja: sobre el dibujo se cuelan cifras que no son.
        assertEquals(165, both(real + Line("CP 7165", 369, 131, 640, 203), top).seen!!.cp)
        // Y lo que se lea a un lado (el reloj, la batería) no es el PC.
        assertEquals(165, both(real, top + Line("1234", 40, 20, 300, 120)).seen!!.cp)
        assertTrue(Reader.white(0xFFFFFF) && Reader.white(0xFFF0EBF5.toInt()) && !Reader.white(0xFFE29436.toInt()) && !Reader.white(0xFFDDDDDD.toInt()))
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
        // A un Pokémon grande el modelo le tapa cifras del PC: guardado con 5165, en pantalla se lee 165 (o 565, o entero).
        Scans.setKnown("5165|168|Zacian (Crowned Sword)")
        assertTrue(Scans.knows(Seen("Zacian", 165, 168)))
        assertTrue(Scans.knows(Seen("Zacian", 565, 168)))
        assertTrue(Scans.knows(Seen("Zacian", 5165, 168)))
        assertFalse(Scans.knows(Seen("Zacian", 5166, 168)))
        assertFalse(Scans.knows(Seen("Zacian", 615, 168))) // las cifras, en otro orden
        assertFalse(Scans.knows(Seen("Zacian", 165, 167)))
        Scans.add(Scan("Zamazenta", 165, 170, 1, 2, 3, false)) // valorado con el PC tapado: luego puede verse entero
        assertTrue(Scans.knows(Seen("Zamazenta", 4165, 170)))
        Scans.setKnown("")
        assertFalse(Scans.knows(Seen("Treecko", 839, 94)))
    }

    /** Una estrella de cuatro puntas girada, como los destellos del variocolor. */
    private fun sparkle(cx: Int, cy: Int, degrees: Double) {
        for (arm in 0 until 2) for (t in -22..22) {
            val a = Math.toRadians(degrees + arm * 90)
            val x = (cx + t * Math.cos(a)).toInt()
            val y = (cy + t * Math.sin(a)).toInt()
            rect(x - 1, y - 1, x + 2, y + 2, 0xFFFFFF)
        }
    }

    /** Lo que la ficha enseña sin palabras: estrella de favorito, destellos de variocolor, fondo que es un dibujo y la fecha de captura. */
    @Test fun leeLosDetallesDeLaFicha() {
        draw(15, 7, 0)
        rect(0, 0, w, 750, 0x204060) // el fondo, liso
        assertEquals(More(false, 0, 0, ""), read(page + labels).more)
        assertNull(read(page).more) // sin valoración no se guarda nada, así que tampoco se mira
        rect(950, 150, 1000, 215, 0xF0B400) // la estrella, rellena
        sparkle(300, 400, 30.0)
        sparkle(760, 520, 75.0)
        rect(400, 300, 440, 340, 0xFFFFFF) // una mancha blanca no es un destello
        rect(100, 600, 900, 603, 0xFFFFFF) // ni una raya
        for (x in 560 until 1040 step 12) rect(x, 40, x + 6, 96, 0xD04040) // arriba a la derecha, un dibujo de rayas nítidas
        val date = listOf(Line("2025", 946, 851, 1031, 886), Line("06/28", 954, 897, 1031, 926))
        val more = read(page + labels + date).more!!
        assertEquals(Triple(true, 2, "2025 06/28"), Triple(more.fav, more.sparkles, more.date))
        assertTrue("${more.sharp}", more.sharp > 200)
        assertEquals("06/28", read(page + labels + date.drop(1)).more!!.date) // si el año no se lee, lo que haya
    }

    /**
     * El almacén, con las medidas de una captura real (756×1674) y otros Pokémon: tres por fila, el PC arriba y el nombre abajo.
     * El variocolor lleva sus destellos verde azulado bajo el PC, a la izquierda; el favorito, su estrella dorada, a la derecha.
     */
    @Test fun leeElAlmacen() {
        val gw = 756
        val gh = 1674
        val g = IntArray(gw * gh) { 0xF0F0F0 }
        fun paint(l: Int, t: Int, r: Int, b: Int, color: Int) {
            for (y in t until b) for (x in l until r) g[y * gw + x] = color
        }
        val names = listOf("Bulbasaur", "• Charmander", "Squirtle", "Pidgey", "Rattata", "OEevee", "Snorlax", "Machop", "• Geodude")
        val rows = listOf(366 to 544, 639 to 816, 912 to 1089)
        val cols = listOf(72 to 195, 312 to 435, 550 to 674)
        val lines = listOf(Line("POKÉMON", 307, 98, 449, 126), Line("790/825", 327, 146, 430, 166), Line("Search", 352, 256, 442, 280), Line("9/12", 580, 146, 638, 165)) +
            names.indices.flatMap { i ->
                val (top, name) = rows[i / 3]
                val (l, r) = cols[i % 3]
                listOf(Line("Q${2150 - i * 50}", l, top, r, top + 31), Line(names[i], l + 20, name, r - 10, name + 24))
            }
        for ((x, y) in listOf(80 to 402, 100 to 410, 84 to 424, 318 to 675, 338 to 683, 322 to 697)) paint(x, y, x + 8, y + 8, 0x206070) // destellos del 1.º y del 5.º
        paint(190, 396, 206, 411, 0xF0B400) // estrella del 1.º
        paint(668, 942, 684, 957, 0xF0B400) // y del 9.º
        paint(540, 400, 600, 440, 0x206070) // el 3.º es un Pokémon de ese verde azulado: no es el icono
        val tiles = Reader.grid(gw, gh, lines) { x, y -> g[y * gw + x] }
        assertEquals(names.map { it.trim() }, tiles.map { it.name })
        assertEquals(List(9) { 2150 - it * 50 }, tiles.map { it.cp })
        assertEquals(listOf(0, 4), tiles.indices.filter { tiles[it].shiny })
        assertEquals(listOf(0, 8), tiles.indices.filter { tiles[it].fav })
        assertEquals(Tile("Bulbasaur", 2150, true, true, 133, 594), tiles[0]) // la marca, sobre su barra de vida
        assertEquals(373 to 866, tiles[4].x to tiles[4].y)
        // Con pocas casillas no es el almacén: la ficha también tiene cifras con texto debajo, los caramelos.
        assertTrue(Reader.grid(gw, gh, lines.take(4 + 10)) { x, y -> g[y * gw + x] }.isEmpty())
        val sheet = listOf(Line("Q4000", 259, 94, 449, 142), Line("Zamazenta", 256, 676, 498, 713), Line("159 / 159 HP", 318, 765, 438, 782), Line("34", 380, 1167, 418, 1192), Line("ZAMAZENTA", 331, 1212, 467, 1227), Line("75", 612, 1167, 648, 1192), Line("ZAMAZENTA", 562, 1212, 698, 1227))
        assertTrue(Reader.grid(gw, gh, sheet) { x, y -> g[y * gw + x] }.isEmpty())
    }

    /** El resumen con el que se sabe, sin leer la pantalla, si el almacén se ha movido: es lo que quita las marcas en cuanto se desliza. */
    @Test fun notaSiElAlmacenSeMueve() {
        val g = IntArray(w * h) { 0xF0F0F0 }
        fun paint(l: Int, t: Int, r: Int, b: Int, color: Int) {
            for (y in t until b) for (x in l until r) g[y * w + x] = color
        }
        val centres = listOf(162, 518, 875) // las casillas van algo a la izquierda, como en el juego
        for (cx in centres) for (k in 0 until 4) for (y in 400 + 560 * k until 700 + 560 * k step 14) paint(cx - 110, y, cx + 110, y + 6, 0x406080) // cada Pokémon, a rayas
        val still = Reader.sign(w, h) { x, y -> g[y * w + x] }
        assertFalse(Reader.moved(still, still.copyOf(), w))
        val slid = Reader.sign(w, h) { x, y -> g[minOf(h - 1, y + 6) * w + x] } // la lista, seis píxeles más arriba
        assertTrue(Reader.moved(still, slid, w))
        assertTrue(Reader.moved(still, slid, w, centres))
        for (cx in centres) for (k in 0 until 3) paint(cx - 33, 697 + 560 * k, cx + 33, 763 + 560 * k, 0x3DDC84) // las marcas, puestas
        val marked = Reader.sign(w, h) { x, y -> g[y * w + x] }
        assertFalse(Reader.moved(still, marked, w, centres)) // ponerlas no es moverse, si se sabe dónde caen
        assertTrue(Reader.moved(still, marked, w))
        paint(900, 1000, 1040, 1300, 0xFFFFFF) // el tirador de la lista, a un lado: tampoco
        assertFalse(Reader.moved(marked, Reader.sign(w, h) { x, y -> g[y * w + x] }, w, centres))
    }

    /** El nombre de la ficha, resumido: si deja de estar donde estaba, es que se ha pasado a otro Pokémon. */
    @Test fun notaSiElNombreSeVa() {
        val at = Line("Treecko", 400, 1065, 680, 1140)
        for (x in 400 until 680 step 20) rect(x, 1070, x + 9, 1135, 0x44696C) // las letras
        val name = Reader.trace(at, w, h) { x, y -> px[y * w + x] }
        assertFalse(Reader.changed(name, name.copyOf()))
        assertTrue(Reader.changed(name, Reader.trace(at, w, h) { x, y -> px[y * w + minOf(w - 1, x + 10)] })) // la ficha, deslizándose
        assertTrue(Reader.changed(name, Reader.trace(at, w, h) { _, _ -> 0xFFFFFF })) // otra pantalla, en blanco
        rect(500, 1090, 506, 1096, 0xFFFFFF) // una mota que pasa por encima no es irse
        assertFalse(Reader.changed(name, Reader.trace(at, w, h) { x, y -> px[y * w + x] }))
        assertEquals(at, read(page).seen!!.at) // la cabecera dice dónde está el nombre
    }

    /** El almacén deslizándose: cuánto se ha movido de una imagen a la siguiente, para que cada marca vaya con su Pokémon. */
    @Test fun mideCuantoSeDeslizaElAlmacen() {
        val noise = kotlin.random.Random(7).let { r -> IntArray(4096) { r.nextInt(256) } }
        // Una pantalla con dibujo: cada columna, a tramos de siete píxeles de un gris cualquiera. `d` la baja; `other` la cambia entera.
        fun screen(d: Int, other: Int = 0) = Reader.lanes(w, h, null) { x, y, to, at, n ->
            for (i in 0 until n) to[at + i] = noise[x * 31 + Math.floorDiv(y + i - d, 7) * 17 + other and 4095] * 0x010101
        }
        val a = screen(0)
        assertEquals(0, Reader.shift(a, screen(0), w, h))
        assertEquals(37, Reader.shift(a, screen(37), w, h)) // ha bajado
        assertEquals(-120, Reader.shift(a, screen(-120), w, h)) // ha subido
        assertEquals(-5, Reader.shift(a, screen(-5), w, h, listOf(162, 518, 875))) // sin mirar por donde van las marcas
        assertNull(Reader.shift(a, screen(700), w, h)) // demasiado de golpe para medirlo
        assertNull(Reader.shift(a, screen(0, 99), w, h)) // otra pantalla
    }

    @Test fun sabeCualesDelAlmacenEstanGuardados() {
        fun tile(name: String, cp: Int, shiny: Boolean = false) = Tile(name, cp, shiny, false, 0, 0)
        Scans.setKnown("2150|130|Bulbasaur|1\n1800|110|Rhyperior|0\n900|80|Eevee\n700|60|Raichu (Alolan)|0")
        assertTrue(Scans.knows(tile("Bulbasaur", 2150, true)))
        assertFalse(Scans.knows(tile("Bulbasaur", 2150))) // el guardado es el variocolor: este es otro
        assertFalse(Scans.knows(tile("Bulbasaur", 2151, true)))
        assertTrue(Scans.knows(tile("Rhypenor", 1800))) // la letra del almacén es pequeña y alguna se lee mal
        assertFalse(Scans.knows(tile("Rhydon", 1800)))
        assertTrue(Scans.knows(tile("OEevee", 900, true))) // la etiqueta del juego, leída como una letra; y de este no se sabe el color
        assertTrue(Scans.knows(tile("Raichu", 700)))
        assertTrue(Scans.knows(Seen("Bulbasaur", 2150, 130))) // la ficha sigue reconociéndolos
        assertTrue(Scans.add(Scan("Torchic", 510, 70, 1, 2, 3, false))) // otro que el de la prueba de la ficha: lo leído se comparte entre pruebas
        assertTrue(Scans.knows(tile("Torchic", 510)) && Scans.knows(tile("Torchic", 510, true))) // recién valorado
        // Al abrir un Pokémon desde el almacén, su casilla dice si es variocolor.
        val seen = listOf(tile("Bulbasaur", 2150, true), tile("Zacian", 5165, true), tile("Pidgey", 300), tile("Pidgey", 300, true), tile("Eevee", 900))
        assertEquals(true, Scans.listed(seen, Seen("Bulbasaur", 2150, 130)))
        assertEquals(false, Scans.listed(seen, Seen("Eevee", 900, 80)))
        assertEquals(true, Scans.listed(seen, Seen("Zacian", 165, 168))) // con el PC a medio tapar
        assertNull(Scans.listed(seen, Seen("Pidgey", 300, 50))) // dos iguales, uno de cada color: no se sabe cuál es
        assertNull(Scans.listed(seen, Seen("Snorlax", 3000, 200))) // no estaba a la vista
        Scans.setKnown("")
    }

    @Test fun sinBarrasNoSeInventaNada() {
        val r = read(page + labels) // pantalla en blanco bajo las etiquetas
        assertNull(r.scan)
        assertEquals("barras 0/0 0/0 0/0", r.why)
    }
}
