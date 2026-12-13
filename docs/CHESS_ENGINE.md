# ATS Chess · motor local y validación

## Motor de reserva y niveles

ATS Chess 1 está escrito en TypeScript original. La entrada `arcade/boards/chess/engine.ts` comparte generación de movimientos, promoción y pruebas de jaque con `arcade/classics/rules/chess.ts`. Devuelve toques legales, profundidad completada, nodos y evaluación en centipeones desde la perspectiva del jugador al turno. El resultado es una estimación de búsqueda limitada. La configuración por perfil y las bonificaciones posicionales no son una escala Elo.

La búsqueda negamax usa poda alfa-beta, profundización iterativa, orden de capturas, movimientos de corte y extensión de capturas y evasiones de jaque. El primer movimiento cuenta con un repertorio pequeño de elaboración propia. Se evalúan material, desarrollo, seguridad del rey, pareja de alfiles, peones pasados, doblados y aislados, columnas abiertas y actividad de los reyes en finales. En cada nivel se puede limitar tiempo, nodos y profundidad. Un presupuesto agotado conserva la última iteración completa o una alternativa legal si no hubo tiempo para acabar la primera. La cancelación externa pertenece al controlador del Worker.

| Perfil | Profundidad máxima | Extensión | Nodos | Conducta del motor ATS |
|---|---:|---:|---:|---|
| Pip | 1 | 0 | 160 | Atraído por capturas y con alternativas poco profundas |
| Luna | 1 | 2 | 520 | Evita destinos amenazados y valora el enroque |
| Bolt | 2 | 2 | 2200 | Favorece jaques, capturas e iniciativa |
| Sage | 3 | 3 | 6200 | Prefiere desarrollo y seguridad |
| Nova | 4 | 4 | 16000 | Busca secuencias tácticas y jaques |
| Orion | 5 | 5 | 36000 | Evaluación equilibrada y margen de error reducido |
| Singularity | 7 | 6 | 95000 | Mejor jugada de la última iteración, sin error voluntario |

La integración opcional de Stockfish tiene su propio protocolo y licencia. La tabla y el torneo de esta página solo describen el motor ATS. Los dos niveles superiores pueden diferir si la interfaz usa Stockfish. Las pruebas de reserva sirven para dispositivos sin ese recurso.

## Reglas y notación

Se distinguen las reclamaciones en la tercera repetición y tras 100 semijugadas de las tablas automáticas en la quinta repetición o a las 150 semijugadas. El mate tiene prioridad. Las claves de repetición incluyen el turno, las opciones de enroque y solo las casillas de captura al paso realmente utilizables. `canMate` distingue material por bando para decisiones de tiempo. El detector cubre material básico y alfiles del mismo color. No certifica todas las posiciones muertas con peones completamente bloqueados ni reclamaciones anticipadas al declarar un movimiento.

La importación de FEN valida estructura, reyes, cantidades básicas, derechos de enroque, captura al paso y seguridad del rey que no tiene el turno. No reconstruye partidas históricas a partir de FEN ni certifica alcanzabilidad retroactiva. El lector PGN procesa una partida, conserva su línea principal, ignora comentarios y variantes y limita el texto a 65 536 caracteres y 1024 semijugadas. Comprueba cada movimiento SAN con la misma legalidad que usa el tablero. PGN conserva la posición inicial cuando no es la estándar. Los encabezados desconocidos y las anotaciones no se exportan.

## Evidencia y repetición

Ejecutar `npx --no-install tsx arcade/boards/chess/test.ts`. Se verificaron cinco árboles perft con 197281, 97862, 43238, 9467 y 62379 nodos en sus profundidades finales, además de enroque, clavada, captura al paso, subpromoción, jaque doble, material por bando, reclamaciones, precedencia del mate, SAN, FEN, PGN y búsqueda. Como contraste independiente se compararon 2189 posiciones con python-chess 1.11.2 en un directorio temporal de QA. Coincidieron los 65 715 movimientos SAN legales, cadenas FEN y comprobaciones de material. El paquete de comparación no se distribuye con el juego.

El paquete aislado del motor ATS producido con esbuild minificado midió 19,9 KiB y 9431 bytes con gzip. En tres búsquedas del nivel superior desde la posición inicial, el heap de Node pasó de 6,84 MB tras recolección explícita a una muestra de 16,26 MB y volvió a 7,12 MB tras recolección. Son muestras de proceso, no una medición del pico real ni de Safari o de la memoria WASM.

Ejecutar `npx --no-install tsx arcade/boards/chess/tournament.ts`. Opciones de entorno `PAIRS=0,1,2` para las tres primeras parejas, `GAMES=100` por pareja, `SEED`, `FEN`, `MS`, `NODES`, `PLIES` y `OUT`. Cada semilla y posición inicial se prueba con colores intercambiados. El torneo alterna doce aperturas si no se da FEN. `arcade-results/boards/chess/pair-*.json` guarda posiciones, listas SAN, duraciones, nodos, profundidades, resultados y repeticiones. Un fallo de legalidad deja un archivo de reproducción y detiene esa ejecución.

## Calibración local de seis parejas

Resultados desde el nivel superior de cada pareja, con semilla 479381 y 10 s de límite externo por decisión. El tope de nodos específico de cada perfil se mantuvo. La primera muestra de Sage vs Bolt agotó el tope de 320 semijugadas en una partida. Repetir el mismo lote con 512 permitió terminar las 100 partidas. La pareja Nova vs Sage también usó 512 y las restantes usaron 320. En la muestra final concluyeron 416 partidas sin movimiento rechazado ni estado ilegal detectado.

| Pareja | Juegos | Victorias | Derrotas | Tablas | Media ms | p95 ms |
|---|---:|---:|---:|---:|---:|---:|
| Luna vs Pip | 100 | 99 | 1 | 0 | 0.24 | 0.747 |
| Bolt vs Luna | 100 | 96 | 2 | 2 | 1.737 | 5.941 |
| Sage vs Bolt | 100 | 89 | 6 | 5 | 6.819 | 19.456 |
| Nova vs Sage | 100 | 87 | 10 | 3 | 21.378 | 47.602 |
| Orion vs Nova | 10 | 6 | 3 | 1 | 59.166 | 119.492 |
| Singularity vs Orion | 6 | 3 | 2 | 1 | 168.297 | 314.135 |

El nivel superior sumó más victorias que derrotas en cada pareja de esta ejecución. Las primeras diferencias son muy marcadas, por lo que conviene observar a jugadores principiantes antes de aumentar la dificultad. Las dos muestras de mayor coste son pequeñas y las aperturas compartidas crean dependencia entre observaciones. No permiten asignar una clasificación Elo ni asegurar que el orden se mantendrá en torneos más grandes.

## Dos niveles superiores en Workers de navegador

La prueba usa los controladores reales `Brain.request` y `Uci.search` por separado para cada bando. Nova busca con el motor ATS hasta 640 ms. Orion usa Stockfish.js 19.0.2 Lite de un hilo, nivel de habilidad 10, profundidad máxima 9 y 930 ms. Singularity usa el mismo motor, habilidad 20, profundidad máxima 17 y 1350 ms. La tabla de transposición UCI recibe el valor 8 MiB. Cada búsqueda puede terminar al alcanzar la profundidad. Las mediciones incluyen espera del controlador, inicialización y mensaje, con la demora visual artificial desactivada.

El anfitrión HTTP solo escucha en bucle local. Sirve el archivo WASM sin modificar y el JavaScript UCI de [la versión distribuida](https://registry.npmjs.org/stockfish/-/stockfish-19.0.2.tgz). Se guardan hashes, versión del navegador, apertura, color, secuencia de movimientos SAN, posición inicial y final, duración, profundidad y nodos. Cada movimiento debe ser legal para las reglas ATS y cada nivel UCI debe identificarse como Stockfish. La partida se detiene al poder reclamar tablas. Las aperturas fijas están emparejadas por color. La semilla controla el motor ATS y la apertura. Stockfish puede elegir otras alternativas entre ejecuciones.

Los dos archivos suman 1 874 331 bytes, de los que 1 845 971 corresponden al módulo WASM. El total con gzip de nivel 9 fue de 1 213 277 bytes, sin textos de licencia. El módulo declara 2048 páginas iniciales y un máximo de 32 768. Representan 128 MiB iniciales y un límite de 2 GiB de memoria lineal lógica. La memoria residente, la memoria del resto de la página y los picos de un teléfono físico no se midieron. Es importante conservar un único Worker de Stockfish activo durante la partida normal y cancelarlo al terminar. El torneo usa más Workers para poder enfrentar dos motores.

Para una validación corta ejecutar `node arcade/boards/chess/uci-bench.mjs --checks`. La opción `--checks` cancela una búsqueda, comprueba que la siguiente se completa y prueba por separado el fallo al cargar el script y una decisión legal del motor de reserva. Estas comprobaciones pasaron en Chromium 145 y WebKit 26 de Playwright sin aislamiento entre orígenes y sin respuestas de la búsqueda cancelada. La transición automática desde la pantalla de juego queda fuera de esta prueba.

Con `ENGINE=webkit GAMES=2 CONCURRENCY=2 node arcade/boards/chess/uci-bench.mjs` se completaron cuatro partidas de control. Orion ganó las dos contra Nova. Singularity ganó una contra Orion y empató la otra. El percentil 95 por decisión fue 132 ms para Nova, 67 ms para Orion frente a Nova, 64 ms para Orion frente a Singularity y 454 ms para Singularity. Se trata de WebKit de escritorio.

## Calibración con los motores de juego

En Chromium 145.0.7632.6 se probaron 20 aperturas con colores intercambiados, 100 partidas por pareja y cinco partidas simultáneas. La orden fue `GAMES=100 PLIES=420 CONCURRENCY=5 OUT=arcade-results/boards/chess/extended node arcade/boards/chess/uci-bench.mjs`. Los resultados se guardan en `arcade-results/boards/chess/extended/uci-chromium.json`. La prueba de WebKit usó el directorio predeterminado. Una comprobación independiente con python-chess 1.11.2 confirmó los 15 225 movimientos SAN de Chromium, los 277 de WebKit y todas las posiciones FEN y resultados finales de esas 204 partidas.

| Pareja | Juegos | Victorias del superior | Derrotas | Tablas | Media del superior | p95 del superior |
|---|---:|---:|---:|---:|---:|---:|
| Orion vs Nova | 100 | 96 | 0 | 4 | 15,2 ms | 53 ms |
| Singularity vs Orion | 100 | 99 | 0 | 1 | 298,4 ms | 896 ms |

Los 200 juegos de Chromium terminaron sin errores del controlador, movimientos ilegales ni límite de jugadas. La profundidad media fue 3,2 para Nova, 9 para Orion y 17 para Singularity. En 28 de 3814 decisiones de Singularity el tiempo hasta la respuesta superó los 1350 ms de búsqueda, con un máximo observado de 1356 ms. Conviene reservar margen para la entrega de mensajes en controles rápidos y medir en dispositivos físicos.

Las primeras cuatro parejas del torneo ATS y estas dos parejas con Worker proporcionan 100 partidas por cada transición de la configuración prevista, 600 en total. Las 16 partidas adicionales entre los dos pares superiores del motor de reserva y las cuatro de control en WebKit quedan fuera de esa cuenta. Las muestras de Chromium muestran saltos pronunciados. La victoria sistemática del perfil superior frente al perfil inferior aconseja validar la progresión con jugadores de distintos niveles antes de publicar equivalencias de fuerza. Los tiempos de escritorio no pronostican los de un teléfono.

## Licencias y fuentes

El código ATS de búsqueda, reglas y notación no contiene código de Stockfish. La comparación de alternativas se basó en el [repositorio oficial de Stockfish](https://github.com/official-stockfish/Stockfish#terms-of-use) y la [distribución de navegador de Stockfish.js](https://github.com/nmrugg/stockfish.js). La variante 19 Lite de un solo hilo se anuncia con un tamaño aproximado de 1,7 MB y la completa con 94 MB. Distribuir un binario GPLv3 requiere incluir la licencia y asegurar acceso al código fuente correspondiente a esa compilación, incluidas las modificaciones. Ejecutar en un Worker no sustituye esas obligaciones. Las condiciones del motor opcional deben revisarse con sus propios ficheros de distribución.

Se contrastaron posiciones de referencia con los [casos perft de Stockfish](https://github.com/official-stockfish/Stockfish/blob/master/tests/perft.sh) y las [reglas de ajedrez de la FIDE](https://handbook.fide.com/chapter/e012023).
