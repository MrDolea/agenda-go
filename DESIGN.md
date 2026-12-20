---
name: Agenda GO
description: Eventos y jefes de Pokémon GO de un vistazo, con tu equipo y tu colección.
colors:
  live: "#dc3033"
  bg: "#0e0e10"
  s1: "#17171a"
  s2: "#1f1f23"
  s3: "#2a2a2f"
  tx: "#f5f3ef"
  mu: "rgba(245, 243, 239, .66)"
  ln: "rgba(245, 243, 239, .1)"
typography:
  display:
    fontFamily: "'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "50px"
    fontWeight: 800
    lineHeight: 0.96
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.03em"
  title:
    fontFamily: "'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "15px"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.35
  label:
    fontFamily: "'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.3
  badge:
    fontFamily: "'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "11px"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "0.04em"
  figure:
    fontFamily: "'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "28px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
rounded:
  badge: "4px"
  rank: "6px"
  r: "8px"
  pill: "18px"
  circle: "50%"
spacing:
  gap: "8px"
  inner: "12px"
  pad: "18px"
  section: "26px"
components:
  button-primary:
    backgroundColor: "{colors.tx}"
    textColor: "{colors.bg}"
    rounded: "{rounded.r}"
    padding: "0 16px"
    height: "44px"
  button-secondary:
    backgroundColor: "rgba(245, 243, 239, .14)"
    textColor: "{colors.tx}"
    rounded: "{rounded.r}"
    padding: "0 16px"
    height: "44px"
  badge-live:
    backgroundColor: "{colors.live}"
    textColor: "#ffffff"
    typography: "{typography.badge}"
    rounded: "{rounded.badge}"
    padding: "3px 7px"
  tile:
    backgroundColor: "{colors.s1}"
    textColor: "{colors.tx}"
    rounded: "{rounded.r}"
    width: "104px"
  tile-score:
    backgroundColor: "{colors.tx}"
    textColor: "{colors.bg}"
    rounded: "{rounded.badge}"
    padding: "2px 6px"
  boss-row:
    backgroundColor: "{colors.s1}"
    textColor: "{colors.tx}"
    rounded: "{rounded.r}"
    height: "112px"
  event-card:
    backgroundColor: "{colors.s2}"
    textColor: "{colors.tx}"
    rounded: "{rounded.r}"
    width: "280px"
  chip:
    backgroundColor: "{colors.s2}"
    textColor: "{colors.tx}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "36px"
  chip-selected:
    backgroundColor: "{colors.tx}"
    textColor: "{colors.bg}"
  segment:
    backgroundColor: "{colors.s2}"
    textColor: "{colors.tx}"
    typography: "{typography.figure}"
    rounded: "{rounded.r}"
    padding: "12px"
  segment-selected:
    backgroundColor: "{colors.tx}"
    textColor: "{colors.bg}"
  rank-chip:
    backgroundColor: "{colors.s2}"
    textColor: "{colors.tx}"
    rounded: "{rounded.rank}"
    padding: "0 12px"
    height: "34px"
  field:
    backgroundColor: "{colors.s2}"
    textColor: "{colors.tx}"
    rounded: "{rounded.r}"
    padding: "0 14px"
    height: "46px"
  tab-bar:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.tx}"
    height: "62px"
---

# Design System: Agenda GO

## Overview

**Creative North Star: "La Cartelera"**

Agenda GO se hojea como el catálogo de una app de series: la imagen manda y el dato es una etiqueta sobre la carátula. El suelo es casi negro y neutro; todo el color llega de fuera: el arte del evento a sangre, los sprites del juego y el tinte de tipo que tiñe el fondo de cada carátula. La interfaz solo aporta dos tintas propias: un blanco cálido para el foco y la acción principal, y un rojo que significa una sola cosa, «en directo».

La densidad es la de una estantería: filas horizontales de carátulas 2:3 que se deslizan, con el nombre abajo y una cifra arriba a la derecha. Las frases son cortas y van en gris; lo que se lee de verdad son títulos, nombres y números. Sustituye a una versión anterior que el usuario rechazó por «muy básica» y con «demasiado texto en todos lados».

El sistema es plano: la profundidad sale de capas tonales y de degradados que funden el arte con el fondo, no de sombras. El movimiento es breve, con una sola curva de salida, y nunca esconde contenido.

**Key Characteristics:**
- Fondo casi negro neutro; el color lo ponen el arte, los sprites y el tinte de tipo.
- Carátulas 2:3 en filas horizontales con ajuste al desplazar.
- Una sola familia, Schibsted Grotesk, en tres pesos (500, 600, 800).
- Blanco cálido para foco, selección y acción principal; rojo solo para lo que está en directo.
- Plano: capas tonales y degradados, sin sombras de elevación.
- Columna única de 560px como máximo, también en escritorio.

## Colors

Paleta de dos tintas propias sobre cuatro grises casi negros; el resto del color es contenido.

### Primary
- **Blanco cálido** (`tx`): texto principal y, como relleno, la señal de «esto es lo activo»: botón principal, segmento y chip seleccionados, etiqueta de puntuación de una carátula. También es el anillo de foco (2px) y el de la carátula enfocada.

### Secondary
- **Rojo en directo** (`live`): insignia «EN DIRECTO» (texto blanco de 11px, contraste 4,6:1) y barra de progreso de un evento en curso. Es deliberadamente más oscuro que el rojo del boceto (#e5383b) para que el texto blanco de la insignia alcance 4,5:1.

### Tertiary
- **Tinte de tipo** (`--tc`, uno por tipo de Pokémon; los 18 valores viven en `TYPE_COLOR` de `core.js`): nunca se usa puro. Se mezcla al 44–46 % con el fondo (`color-mix(in oklab, var(--tc) 46%, var(--bg))`) y se degrada a 165° hacia `s1` en carátulas y filas de jefe, o en vertical hacia `bg` en cabeceras de ficha y en el héroe.

### Neutral
- **Negro cartelera** (`bg`): fondo de página, de la barra de pestañas y de las fichas; base de todos los velos sobre imagen (`rgba(14, 14, 16, …)`).
- **Superficie 1** (`s1`): filas de jefe, bloques de cifras, tarjetas de liga, esqueletos de carga.
- **Superficie 2** (`s2`): controles en reposo: chips, segmentos, campo de búsqueda, chips de rango, avisos.
- **Superficie 3** (`s3`): pista de las barras de dato, aviso flotante, barra de desplazamiento.
- **Gris de apoyo** (`mu`, blanco cálido al 66 %): frases, sublíneas y contadores.
- **Línea** (`ln`, blanco cálido al 10 %): único filete del sistema, el borde superior de la barra de pestañas; también el estado pulsado de un botón de icono.

### Named Rules
**La Regla del Directo.** El rojo significa «está pasando ahora» y nada más: insignia EN DIRECTO y barra de progreso del evento en curso. Ni errores, ni avisos, ni énfasis.

**La Regla del Blanco Relleno.** Una pastilla rellena de blanco cálido es lo activo: la acción principal, el segmento o chip seleccionado, la puntuación de una carátula. Lo que solo destaca sin ser pulsable (chip de rango «bueno», etiqueta de PC) lleva un contorno interior blanco de 1px, no relleno, para no parecer un botón. Usos no pulsables ya presentes en la app y que no deben multiplicarse: la insignia «Próximo», el disco del icono de veredicto, el relleno de las barras de dato y el aviso flotante de error.

**La Regla del Color Prestado.** La interfaz no tiene color de marca. Si una pantalla necesita color, lo trae una imagen o el tinte de tipo mezclado con el fondo.

## Typography

**Display Font:** Schibsted Grotesk (con system-ui, -apple-system, 'Segoe UI', sans-serif)
**Body Font:** Schibsted Grotesk (la misma familia)

**Character:** Una grotesca compacta usada como en un cartel: 800 muy apretado para títulos y cifras, 600 para etiquetas, 500 para la poca frase que queda. Se carga desde Google Fonts en los pesos 500, 600 y 800; no está alojada en el proyecto.

### Hierarchy
- **Display** (800, 50px, 0.96, -0.04em): título del evento en el héroe de Hoy. Si el título pasa de 14 caracteres baja a 34px/1.02/-0.03em. La cifra de IV de una ficha comparte el registro (52px/0.9).
- **Headline** (800, 30px, 1.1, -0.03em): título de pestaña. Las fichas usan 36px/1 y la bienvenida de Colección 40px/1, ambas a -0.04em.
- **Title** (800, 15px, 1.2, -0.01em): cabecera de sección y de día. Título de tarjeta de evento 17px/1.12; nombre en fila de jefe 16px/1.15; nombre en carátula 12px/1.2.
- **Body** (500, 14px, 1.35): texto base. Las frases de apoyo van a 13px en gris de apoyo, con un máximo de 60–62ch.
- **Label** (600, 12px): sublíneas, contadores, leyendas de cifra; 11px en la barra de pestañas y en la sublínea de una carátula.
- **Badge** (800, 11px, 1.25, +0.04em, mayúsculas): solo las insignias de estado «EN DIRECTO» y «PRÓXIMO». La puntuación de carátula y la categoría de tarjeta usan 800/11px sin mayúsculas ni tracking.
- **Figure** (800, 28px, 1, -0.03em, cifras tabulares): números grandes de segmentos y bloques de bonus; 24px en los bloques de cifras de una ficha.

### Named Rules
**La Regla de las Cifras Sueltas.** `tabular-nums` se aplica solo a elementos que son un número (puntuaciones, contadores, cifras grandes, valores de fila), nunca al texto corrido: en Schibsted Grotesk también ensancha puntos y comas.

**La Regla de las Dos Líneas.** El nombre de una carátula puede partir en dos líneas; su sublínea es siempre una, con elipsis.

## Layout

Una sola columna centrada de 560px como máximo (`#view` y las fichas), con margen lateral de 18px (`--pad`). En escritorio la columna no se ensancha: queda centrada sobre el fondo negro y la barra de pestañas ocupa todo el ancho con sus cuatro pestañas (hasta 140px cada una) centradas.

- **Ritmo:** 26px entre secciones; 8px entre la cabecera de sección y su contenido; 8px de separación entre carátulas, chips, segmentos y filas; 12px de relleno interior en bloques.
- **Filas (rails):** desplazamiento horizontal con `scroll-snap-type: x proximity` alineado al margen de 18px, sin barra visible en táctil (barra fina en dispositivos con puntero). La fila sangra hasta el borde derecho para que asome la siguiente carátula.
- **Cuadrícula:** 3 columnas por debajo de 480px, 4 a partir de 480px, separación de 8px.
- **Héroe de Hoy:** 432px de alto mínimo; el arte ocupa los 330px superiores y se funde con el fondo. Por debajo de 480px el arte se ancla a la derecha y se amplía a 1.2 para que un logotipo situado a la izquierda quede fuera en vez de cortado.
- **Incursiones** usa filas de jefe a todo el ancho (jefe, debilidades, seis caras del equipo, puntuación) en lugar de filas de carátulas.
- **Colección** muestra la limpieza (Transferir / Subir / Evolucionar) como una sola fila que se expande a cuadrícula al pedirlo, para que «Tus mejores por tipo» quepa en la primera pantalla.
- **Barra de pestañas:** fija abajo, 62px más el área segura; el contenido reserva ese alto más 28px.
- **Objetivos táctiles:** 44px como mínimo en botones y botones de icono; los chips de 36px amplían su zona 4px arriba y abajo.

## Elevation & Depth

Sistema plano. La profundidad se construye con capas tonales (`bg` → `s1` → `s2` → `s3`) y con velos en degradado de `rgba(14, 14, 16, …)` que oscurecen el pie de cada imagen para que el texto se lea encima. Al abrir una ficha, la vista de fondo se encoge a 0.965 y baja a 0.45 de opacidad tras un velo negro al 50 %: la profundidad es de escala y atenuación, no de sombra.

### Shadow Vocabulary
- **Aviso flotante** (`box-shadow: 0 8px 24px rgba(0, 0, 0, .5)`): única sombra de elevación; solo el aviso que flota sobre la barra de pestañas.
- **Anillo** (`box-shadow: 0 0 0 2px var(--tx)`; interior de 1px en chips de rango y etiqueta de PC): selección y foco, no elevación.
- **Sombra de sprite** (`filter: drop-shadow(0 14px 16px rgba(0, 0, 0, .45))` en el sprite grande de ficha; `drop-shadow(0 2px 3px rgba(0, 0, 0, .7))` en las caras sobre el arte de una tarjeta): separa un sprite recortado de lo que tiene detrás.

### Named Rules
**La Regla del Velo.** Todo texto sobre imagen se apoya en un degradado hacia el negro del fondo, nunca en una caja opaca ni en una sombra de texto.

## Shapes

Esquinas suaves y constantes: 8px (`--r`) en carátulas, tarjetas, botones, campos y bloques; 4px en insignias y etiquetas pequeñas; 6px en chips de rango; píldora completa en chips de filtro (18px) y etiquetas de tipo (14px); círculo en botones de icono, selector de tipo y disco de veredicto. Sin bordes: las superficies se distinguen por tono. Los únicos trazos son la línea superior de la barra de pestañas y los anillos blancos de foco y selección. La silueta recurrente es el rectángulo vertical 2:3 de la carátula; las tarjetas de evento son 16:9 en fila y 2:1 en lista. Las imágenes se recortan al contenedor (`overflow: hidden`); los sprites siempre se muestran enteros (`object-fit: contain`).

Los iconos de interfaz son SVG de trazo: 2px, extremos y uniones redondeados, sin relleno, 20px por defecto.

## Components

### Buttons
- **Shape:** esquinas de 8px, 44px de alto mínimo, texto 800/14px.
- **Primary:** relleno blanco cálido con texto negro cartelera; una por pantalla o bloque («Tu equipo · NN %»).
- **Secondary:** blanco cálido al 14 % sobre el fondo, texto blanco cálido («Detalles», «Ver los 23»). La variante ancha ocupa la columna menos los márgenes.
- **Hover / Focus:** brillo 1.12 con puntero; opacidad 0.75 al pulsar; foco con contorno blanco de 2px separado 2px. Un botón que pide confirmación muestra un anillo interior blanco de 2px.
- **Icon button:** círculo de 44px sin fondo; fondo `ln` al pulsar. El botón «volver» de una ficha es un círculo de `rgba(14, 14, 16, .78)` fijo arriba a la izquierda.

### Chips
- **Filter chip:** píldora de 36px, fondo `s2`, texto 600/13px; seleccionado: relleno blanco cálido, texto negro, 800.
- **Type picker:** círculos de 48px con el icono de tipo, al 40 % de opacidad; el elegido va al 100 % con anillo interior blanco de 2px.
- **Rank chip:** 34px, esquinas de 6px, fondo `s2`, 600/13px. «Bueno»: contorno interior blanco de 1px y peso 800; «aceptable»: contorno al 40 %; «sin rango»: texto en gris de apoyo. Nunca relleno.
- **Type / tag pill:** 28px, píldora, blanco cálido al 12 %, 600/12px; la etiqueta de PC lleva contorno interior blanco de 1px y peso 800.

### Cards / Containers
- **Carátula (tile):** 104px de ancho en fila (ancho de columna en cuadrícula), 2:3, esquinas de 8px. Fondo: tinte de tipo al 46 % degradado a 165° hacia `s1`. Sprite centrado en la mitad superior (82 % del ancho). Arriba a la izquierda, etiqueta de categoría en texto 800/11px (nivel de incursión, «Mega», iconos de oscuro o suerte); arriba a la derecha, puntuación en pastilla blanca de 4px. Abajo, sobre un velo, nombre (800/12px, hasta dos líneas) y sublínea (600/11px, una línea).
- **Tarjeta de evento:** 16:9 y 280px en fila, 2:1 en lista; arte a sangre con velo arriba y abajo; arriba insignia EN DIRECTO o categoría sobre `rgba(14, 14, 16, .78)` y hasta varias caras de 40px solapadas 10px; abajo título (800/17px, dos líneas) y fecha (600/12px gris); si está en curso, barra de progreso roja de 3px pegada al borde inferior.
- **Fila de jefe:** 112px de alto mínimo, fondo `s1`, esquinas de 8px; columna de 84px con el sprite sobre tinte de tipo; a la derecha nombre (800/16px, una línea), debilidades con iconos de 18px, seis caras de 36px y la puntuación en pastilla blanca arriba a la derecha.
- **Bloque de cifra:** fondo `s1`, esquinas de 8px, relleno de 12px; cifra 800 de 24–28px con leyenda de 12px en gris.
- **Barra de dato:** pista `s3` de 6px con relleno blanco cálido; la barra de progreso de un evento es de 3px con relleno rojo.

### Inputs / Fields
- **Style:** 46px de alto, fondo `s2`, esquinas de 8px, icono de lupa en gris, texto de 16px (evita el zoom de iOS), sin borde.
- **Focus:** anillo blanco de 2px alrededor del campo completo.
- **Select:** mismo alto y fondo, 600.

### Navigation
- **Barra de pestañas:** fija abajo, fondo `bg`, línea superior `ln`. Cuatro pestañas de icono de 22px más etiqueta 600/11px al 50 % de opacidad; la activa va al 100 % y 800. Sin indicador de color.
- **Cabecera de sección:** título 800/15px a la izquierda y, a la derecha, un contador o un enlace «N ›» en 600/12px gris con zona táctil ampliada.
- **Fichas:** página completa sobre la vista, entra subiendo 26px con opacidad (0.36s); la vista de fondo se encoge y atenúa.

### Segmented control (Colección)
Tres bloques iguales con la cifra grande (800/28px, tabular) y su leyenda (600/12px). En reposo `s2`; el seleccionado es relleno blanco cálido con texto negro.

### Fila con foco (gesto propio)
Solo en «Jefes ahora», en Hoy. La primera carátula que asoma entera por la izquierda es la enfocada: escala 1.14 desde su borde izquierdo, anillo blanco de 2px, y solo ella enseña su sublínea; las demás quedan al 72 % de opacidad con el nombre bajado 17px, y las que siguen a la enfocada se apartan 15px. La transición dura 0.34s con la curva `--e`. El foco se recalcula al desplazar la fila.

### Movimiento
Una sola curva, `cubic-bezier(.16, 1, .3, 1)`, para entradas y cambios de estado (0.3–0.9s; 1.3s para el asentado del arte del héroe). Las entradas usan fotogramas clave solo con `from`: el estado final es el estilo normal del elemento, así que `prefers-reduced-motion: reduce` (que anula animaciones y transiciones) nunca deja contenido oculto. El cambio de pestaña es un fundido de 0.18s.

## Do's and Don'ts

### Do:
- **Do** dejar que el color venga del contenido: arte del evento, sprites y tinte de tipo mezclado al 44–46 % con el fondo.
- **Do** reservar el relleno blanco cálido para la acción principal, el elemento seleccionado y la puntuación de una carátula; usar contorno interior de 1px para destacar algo que no se pulsa.
- **Do** usar el rojo `live` únicamente en la insignia EN DIRECTO y en la barra de progreso de un evento en curso.
- **Do** poner el dato como etiqueta sobre la imagen: categoría arriba a la izquierda, cifra arriba a la derecha, nombre abajo sobre el velo.
- **Do** preferir el icono recortado del juego (PokeMiners) a la imagen con margen del calendario cuando la forma es conocida; el calendario y LeekDuck son repuestos (`spriteUrl` en `core.js`).
- **Do** aplicar cifras tabulares solo a elementos numéricos.
- **Do** mantener objetivos táctiles de 44px y el foco visible con contorno blanco de 2px.
- **Do** escribir las animaciones de entrada con fotogramas clave solo `from`.

### Don't:
- **Don't** añadir un color de marca o de acento a la interfaz: no hay ninguno fuera del blanco cálido y el rojo de directo.
- **Don't** rellenar de blanco chips de rango, etiquetas u otros elementos no pulsables: parecerían botones.
- **Don't** aplicar `tabular-nums` al texto corrido: en Schibsted Grotesk ensancha puntos y comas.
- **Don't** usar sombras para separar superficies; la separación es tonal (`bg`, `s1`, `s2`, `s3`).
- **Don't** apoyar texto sobre una imagen sin su velo en degradado.
- **Don't** llevar la fila con foco a otras filas: es el gesto de «Jefes ahora» y pierde valor si se repite.
- **Don't** volver a la lista de tarjetas con párrafos: si un dato cabe en una imagen, un icono o una cifra, no se escribe en una frase.
- **Don't** ensanchar la columna más allá de 560px ni convertir las filas en un panel de varias columnas en escritorio.
