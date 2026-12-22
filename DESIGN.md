---
name: Agenda GO
description: Eventos y jefes de Pokémon GO de un vistazo, con tu equipo y tu colección.
colors:
  bg: "#0b0a14"
  s1: "rgba(255, 255, 255, .07)"
  s2: "rgba(255, 255, 255, .11)"
  s3: "#2b2842"
  tx: "#ffffff"
  mu: "rgba(255, 255, 255, .72)"
  ink: "#04161c"
  live: "#ff2d55"
  g1: "#19d3ff"
  g2: "#2fe6a8"
  g3: "#b8f53d"
typography:
  display: { fontFamily: "'Schibsted Grotesk', system-ui, sans-serif", fontSize: "48px", fontWeight: 800, lineHeight: 0.98, letterSpacing: "-0.04em" }
  headline: { fontFamily: "'Schibsted Grotesk', system-ui, sans-serif", fontSize: "32px", fontWeight: 800, lineHeight: 1.1, letterSpacing: "-0.03em" }
  title: { fontFamily: "'Schibsted Grotesk', system-ui, sans-serif", fontSize: "21px", fontWeight: 800, lineHeight: 1.15, letterSpacing: "-0.025em" }
  body: { fontFamily: "'Schibsted Grotesk', system-ui, sans-serif", fontSize: "14px", fontWeight: 500, lineHeight: 1.35 }
  label: { fontFamily: "'Schibsted Grotesk', system-ui, sans-serif", fontSize: "12px", fontWeight: 800, lineHeight: 1.3 }
rounded: { card: "26px", tile: "24px", panel: "18px", pill: "999px" }
spacing: { pad: "18px", section: "46px", gap: "12px" }
---

# Design System: Agenda GO

## Overview

**«Luz»**: una noche con luces de color. El fondo es casi negro con un punto de violeta, y todo lo que hay encima da luz propia:
cada evento, la de su arte; cada Pokémon, la del color de su tipo. Moderno, con mucho color, tarjetas grandes y muy redondeadas.
Sustituye a «La Cartelera» (plana, sin sombras y sin color de marca), que el usuario encontró demasiado simple.

Lo pidió así: sin cortes visibles entre bloques, luz alrededor de cada pieza y no solo debajo, bloques bien separados,
botones en degradado y efectos al tocar, deslizar y cambiar de pantalla. Rechazó las pieles temáticas (pase, carta, píxel):
nada de marcos, tramas ni adornos.

## Colors

- **Fondo** `#0b0a14`, con tres focos difusos (violeta, cian, rosa) que se repiten página abajo cada 1400 px.
- **Superficies**: blanco translúcido al 7 % y al 11 %. Nunca grises opacos.
- **Marca**: un degradado claro de rosa a lila a celeste (`--g1`, `--g2`, `--g3`) con texto oscuro (`--ink`). Sustituye al de
  turquesa a lima, que chocaba con el arte rojo o morado de algunos eventos: este, suave y con varios tonos, va con cualquiera. Solo para la acción principal
  y lo elegido: botón principal, opción activa, pestaña activa, barras de valor, anillo de tiempo. Cambiarlo es tocar esas tres variables y `--halo`.
- **Rojo** `--live`: solo lo que está en directo y el anillo cuando queda poco.
- **Tipo**: cada carátula va del color vivo de su tipo, arriba, a violeta, abajo. Todas acaban en la misma noche.

## Typography

Schibsted Grotesk 500/600/800. Titulares apretados (interlineado 1 y tracking negativo); cifras tabulares solo en números sueltos.

## Layout

Una columna de 560 px como máximo, 18 px de margen, 46 px entre secciones. Las filas que se deslizan dejan 50 px arriba y abajo
para la luz de lo que llevan, y esa luz se dimensiona para caber entera en ese hueco: así nunca se corta en seco.

Cinco pestañas: Hoy (jefes de ahora, eventos en curso y próximos, nada más), Eventos, Incursiones, Colección (escanear arriba
y todos tus Pokémon, por PC, con orden y filtros) y Gestión (transferir, subir, evolucionar, mejores por tipo y por liga).

## Elevation & Depth

La profundidad es luz, no sombra gris:

- **Halo de tipo**: `0 0 28px -6px` del color del tipo, alrededor de la carátula.
- **Halo de arte**: la tarjeta de evento lleva detrás su propio arte desenfocado (`.gl`); Hoy, el del evento principal (`.amb`).
- **Halo de marca**: `0 0 26px -6px var(--halo)` en lo que lleva el degradado.
- **Sin desenfoque del fondo**: pestañas, etiquetas sobre arte y el anillo son superficies oscuras casi opacas. El desenfoque
  en vivo (`backdrop-filter`) frenaba el móvil y no se usa.

## Components

- **Botón**: píldora de 50–54 px. Principal, degradado de marca con un brillo que lo cruza una vez al aparecer; secundario, superficie translúcida.
- **Anillo de tiempo** (`.rg`): lo que le queda a un evento en directo, como arco que se vacía con la cifra dentro. Sustituye a la barra roja.
- **Carátula** (`.tile`): 4:5, radio 24 px; el Pokémon (render grande) asoma por arriba; el variocolor lleva un destello fijo.
- **Tarjeta de evento** (`.card`): 16:10, radio 26 px, arte a sangre, etiqueta oscura, anillo abajo a la derecha.
- **Fila de jefe** (`.brow`): luz del tipo desde la izquierda, jefe grande, la valoración de tu equipo y sus caras debajo.
- **Valoración del equipo** (`.gr` + texto): una nota de clasificación en una ficha de color (S dorada, A verde, B azul,
  C gris) y dos palabras («Equipo élite», «bueno», «normal», «débil»). Sustituye al porcentaje y, después, a las cuatro barras
  (parecían la señal del wifi); el porcentaje queda solo para cada Pokémon dentro de la ficha del jefe.
- **Selector de Gestión** (`.seg`): una cápsula con tres opciones; la elegida lleva el degradado.
- **Pestañas**: cápsula flotante oscura; la marca de la pestaña elegida se desliza de casilla en casilla.
- **Ficha de un Pokémon tuyo**: él a 240 px sobre un foco del color de su tipo, nombre y etiquetas centrados, una banda con
  PC, nivel e IV, qué hacer con él y un panel (`.pn`) por tema: IV, ataques, para qué sirve, coste, PvP, evoluciones.

## Motion

- **Al tocar**: la pieza se hunde hacia el dedo y se enciende; los botones sueltan una onda desde el punto de contacto.
- **Al deslizar**: cada bloque que entra en pantalla sube y aparece, una sola vez.
- **Al cambiar de pantalla**: la marca de la pestaña se mueve en el acto y la pantalla nueva entra desde su lado; una ficha sube al abrirse.
- **La fluidez manda**: solo se animan opacidad y posición, que el móvil mueve sin volver a pintar. Nada de animaciones sin fin
  en listas, de transiciones de página completa, de máscaras sobre lo que se desliza ni de efectos ligados al desplazamiento.
  Solo flota el Pokémon grande de una ficha.
- Todo es mejora progresiva y se apaga con `prefers-reduced-motion`.

## Do's and Don'ts

- **Sí**: que el color salga del contenido; contraste de texto 4,5:1 como mínimo; objetivos táctiles de 44 px.
- **No**: marcos, tramas, adornos o pieles temáticas; grises opacos; el degradado de marca en algo que no sea acción o selección; imitar el aspecto del juego.
