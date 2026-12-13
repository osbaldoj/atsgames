# ATS Arcade · tableros y rivales

## Catálogo revisado

La captura de la portada anterior a la ampliación contiene 46 títulos. El Sudoku 6×6 sigue dentro de Sudoku. De los 16 títulos que admiten dos personas, doce necesitaban un segundo jugador para competir. Estos doce pasan a ofrecer computadora por defecto, dos personas en el mismo dispositivo, práctica, historial y repetición. El progreso se guarda en este navegador.

| Juego | Niveles de CPU | Reglas y motor |
|---|---:|---|
| [Ajedrez](https://atsgames.com/games/chess/) | 7 | [Reglas y búsqueda](CHESS_ENGINE.md), [126 problemas](CHESS_PUZZLES.md) |
| [Damas inglesas](https://atsgames.com/games/draughts/) | 5 | Captura obligatoria y saltos encadenados |
| [Tres en raya](https://atsgames.com/games/three-in-row/) | 4 | Minimax completo, el nivel Perfecto conserva el resultado óptimo |
| [Timbiriche](https://atsgames.com/games/dots/) | 4 | Cadenas, cierre de cajas, sacrificios y finales exactos |
| [Go 9×9](https://atsgames.com/games/go/) | 5 | Área, libertades, ojos y respuestas selectivas. Komi de 5,5 |
| [Backgammon](https://atsgames.com/games/backgammon/) | 5 | [Turno completo y riesgo de réplica](BACKGAMMON_AI.md) |
| [Molino](https://atsgames.com/games/mill/) | 5 | Colocación, deslizamiento, retirada y vuelo |
| [Mancala, Oware](https://atsgames.com/games/oware/) | 5 | Siembra, obligación de alimentar y fin de ciclo |
| [Halma](https://atsgames.com/games/halma/) | 5 | Carrera, trayectos encadenados y ocupación de la meta |
| [Alquerque](https://atsgames.com/games/alquerque/) | 5 | Red, capturas y bloqueo |
| [Hnefatafl](https://atsgames.com/games/tafl/) | 5 | Rey débil, atacantes y defensores con evaluaciones distintas |
| [Fanorona](https://atsgames.com/games/fanorona/) | 5 | Aproximación, retirada y rutas de captura |

[Reglas, finales, algoritmos, límites de búsqueda y calibración de los diez rivales generales](BOARD_SEARCH.md). Los nombres Pip, Luna, Bolt, Sage, Nova, Orion y Singularity identifican rivales artificiales. Los perfiles de ajedrez tienen estilos explícitos y los otros juegos comparten la progresión de dificultad con estrategias propias de cada juego. Los resultados contra bots no miden el Elo de una persona.

Los otros cuatro juegos multijugador ya permitían jugar solo. Voxel Golf ofrece rondas individuales y locales. 8 Ball Pool ofrece práctica, tres dificultades y partida local. Kart Racing ofrece carreras con oponentes y Tiny Kingdom una partida individual. Las salas de desarrollo se mantienen independientes.

Los 30 títulos restantes ya admitían juego individual. Los originales son Highway Outlaws, Island Tycoon, Honey Dash, Drift King, Last Stand, Tower Builder, Space Miner, Island Survivor, Skate Rush, Factory Idle, Mahjong Solitaire, Fruit Merge, Cozy Farm y Kingdom Defense. Los clásicos restantes son Solitario, 15-Puzzle, Hanói, Spider, FreeCell, Pirámide, Card Run, Yukon, Forty Thieves, Sudoku, Solitario de clavijas, Memoria de parejas, Cuadrado mágico, Futoshiki, Binary Puzzle y Row and Column Sums. Los URL canónicos se generan desde el catálogo.

## Partidas, controles y persistencia

El manifiesto de tableros describe niveles, lados, geometría, arrastre y rotación. El registro asocia reglas y ganador, sin inferir el resultado a partir del idioma. Una acción puede contener distintas pulsaciones. Se agrupan las selecciones hasta que las reglas confirman la jugada. La interfaz valida las respuestas del motor con esas mismas reglas. Si el turno continúa se vuelve a calcular o se sigue el plan de dados. El guardado conserva semilla y acciones en vez de copiar el estado transitorio del motor.

- La clave `ats.board.2.<id>` contiene el reto en curso. El sufijo `.daily` separa la partida diaria y `.log` guarda hasta 60 resultados por juego. Si falta espacio se reduce el histórico. Las estadísticas describen los resultados retenidos. La práctica no sustituye la partida normal. La migración de una partida clásica retira su clave anterior después de escribir correctamente la partida convertida.
- El modo local admite nombres y series al mejor de tres o cinco. Un empate no suma victoria. El giro automático se aplica al cambiar de turno en los tableros compatibles.
- Los relojes usan tiempo monotónico mientras corre la partida. El tiempo que emplea la computadora cuenta. El incremento se suma al cerrar el turno. Perder el foco, pausar, abrir un diálogo o salir detiene el reloj local. Deshacer restaura las lecturas correspondientes. El reloj de una sala depende del servidor.
- La aplicación cancela las búsquedas al pausar, salir o deshacer. El motor normal se ejecuta en un Worker de módulo. Los dos niveles superiores de ajedrez solicitan Stockfish 19 Lite de un solo hilo mediante UCI, con Hash de 8 MiB, habilidad 10 y 20, y profundidades máximas 9 y 17. El controlador pasa al motor ATS si falla la carga o queda muy poco tiempo. La descarga explícita sin conexión incluye también el motor y la licencia.
- La revisión utiliza el motor ATS en segundo plano. El gráfico muestra peones desde blancas. Se compara la sugerencia superior con el SAN jugado y se suman las valoraciones sucesivas desde lados opuestos. Se señalan primero coincidencias y mates omitidos. A partir de 55, 115 y 250 centipeones de pérdida estimada se marca imprecisión, error y error grave respectivamente. El reconocimiento de aperturas cubre un pequeño repertorio. Las estimaciones pueden cambiar con el presupuesto.
- [ATS Daily](https://atsgames.com/games/daily/) conserva los tres retos principales y el bono. Hay un mate diario y cuatro partidas opcionales contra Pip, sin ayudas y con progreso separado. Las semillas rotan en UTC. El validador encuentra una línea ganadora para cada una de las 28 combinaciones. El tiempo, la racha, el historial y los XP se guardan localmente. Copiar resultado prepara texto y URL sin publicarlos.

## Distribución y privacidad

La licencia, el código correspondiente, los hashes y los datos de compilación del componente Stockfish.js 19.0.2 se enlazan desde la configuración de ajedrez. Se distribuyen los dos archivos de motor originales sin modificaciones, con [GPLv3](../arcade/engines/sf19/COPYING.txt) y [procedencia y fuentes](../arcade/engines/sf19/SOURCE.txt). La separación por UCI no sustituye las obligaciones de licencia. El motor ocupa 1 874 331 bytes de JavaScript y WASM, aproximadamente 1,21 MB con gzip. La memoria lineal inicial declarada es de 128 MiB. Es una reserva lógica, no una medición de memoria residente en un teléfono.

Las [salas privadas](BOARD_ROOMS.md) quedan disponibles en la compilación local separada. Se verificaron las doce reglas por HTTP contra el Worker local y dos navegadores completaron invitación, partida, interrupción, reconexión, mate, revancha y empate. El sitio público no tiene este servicio. Activarlo exigiría revisar provisión, cuotas, retención, seguridad, protección frente al abuso y disponibilidad del servicio.

La producción no transmite eventos de los jugadores. El diagnóstico de desarrollo se limita al búfer temporal de la compilación de QA. Los torneos funcionan fuera de las sesiones. La rama privada de informes incorpora una vista que admite agregados autorizados. No hay base de usuarios, métricas reales de satisfacción ni retención disponibles para esta revisión.

## Reproducción

Con las dependencias del proyecto instaladas, abrir dos terminales. La primera sirve el sitio con `npm run dev -- --port 8901`. En la segunda ejecutar las pruebas desde la raíz del repositorio.

```sh
export BASE=http://127.0.0.1:8901
npm run validate
npm run chess:perft
npm run ai:validate
npm run ai:benchmark
npm run ai:tournament -- --games=three-in-row,dots --matches=100 --tag=repeat
node arcade/classics/browser.mjs
node arcade/qa/play-area.mjs
node arcade/qa/mobile-flows.mjs
node scripts/check_home.mjs
```

Los torneos específicos de ajedrez y Backgammon y la suite de salas tienen órdenes propias en las guías enlazadas arriba. Para medir una actualización consultar también [la guía de reversión de la portada](../README.md#homepage-release-checks-and-rollback). Los juegos descargados y la instalación permanecen bajo `/games/`.

## Límites de comprobación

Las pruebas de Chromium y WebKit usan ventanas y dispositivos emulados. Falta comprobar Safari en iPhone y otros equipos físicos, el consumo de batería y la memoria bajo presión. Firefox de Playwright no completó el arranque en esta máquina. La repetición de partidas y el conteo de Workers sirven para detectar fugas evidentes, sin descartar otros tipos de fugas. El motor de ajedrez no reconoce todas las posiciones muertas posibles con bloqueos. Go exige terminar las capturas antes de pasar. Backgammon se juega sin cubo de doblaje. Los niveles superiores de Molino quedaron muy próximos y conviene contrastarlos con personas.
