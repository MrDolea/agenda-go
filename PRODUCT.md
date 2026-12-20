# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Un jugador activo de Pokémon GO, hispanohablante, que hace incursiones y PvP. La usa sobre todo en casa, con calma, para planificar: qué eventos aprovechar, qué subir, qué transferir y qué equipo llevar. Consultas rápidas en la calle son secundarias.

## Product Purpose

Cruzar el calendario de eventos del juego con la colección real del jugador, para que cada evento, jefe y Pokémon le diga qué le conviene hacer con lo que tiene. Éxito: al abrirla sabe de un vistazo qué pasa hoy y cuál es su siguiente paso, casi sin leer.

## Positioning

Los calendarios (LeekDuck) dicen qué pasa; las calculadoras (PvPoke, Poke Genie) puntúan un Pokémon suelto. Agenda GO une las dos cosas: el evento leído contra tu almacén.

## Operating Context

- Se instala en la pantalla de inicio del móvil desde una página pública (GitHub Pages).
- La colección se importa de un archivo CSV exportado con Poke Genie y solo se guarda en el dispositivo. No hay inicio de sesión en la cuenta del juego.
- Al abrir, lo primero es «lo de hoy»: evento en curso, jefes actuales y siguiente mejora. El calendario completo va en otra pestaña.

## Capabilities and Constraints

- Eventos en orden de fecha, filtrables por tipo, con bonus, polvos por captura, shiny y utilidad para incursiones y PvP.
- Incursiones: debilidades del jefe y equipo ideal de seis con los Pokémon del jugador, mega incluida, avisos de cambio de ataque y evoluciones que entrarían.
- Colección: qué transferir, qué subir y qué evolucionar, con motivo y coste.
- Pedido para esta versión: jefes de incursión actuales con equipo y buscador de cualquier jefe; ficha de cada Pokémon propio; mejores equipos por tipo y por liga PvP.
- Descartado por el usuario para esta versión: huevos y tareas de investigación.
- Sin framework ni paso de compilación: HTML, CSS y JS. Datos públicos: ScrapedDuck/LeekDuck (eventos y jefes), PvPoke (meta PvP), PokeMiners (datos e iconos del juego).
- Los nombres de los eventos llegan en inglés desde la fuente. El equipo ideal es una estimación de daño, no una simulación.
- El archivo de Poke Genie no indica shinies ni qué Pokémon tienen Dinamax.

## Brand Commitments

- Nombre: Agenda GO. Todo el texto en español.
- App de fan: sin relación con Niantic ni The Pokémon Company, y lo dice.
- Queja del usuario sobre la versión anterior: «visualmente muy básica» y «demasiado texto en todos lados». Pide estética moderna, animada, profesional y atractiva.

## Evidence on Hand

- Arte de cada evento (LeekDuck), iconos de Pokémon, de tipos y de objetos del juego (PokeMiners).
- `ejemplo.csv`: colección inventada de 38 Pokémon para probar sin importar nada. No es la del usuario.

## Product Principles

1. Ver antes que leer: la imagen, el icono y la cifra van delante de la frase.
2. Todo se responde con lo que tienes tú, no con el meta en abstracto.
3. Nunca arriesgar la cuenta: sin contraseñas ni accesos no oficiales.
4. Nunca proponer transferir algo irrecuperable sin avisar.
