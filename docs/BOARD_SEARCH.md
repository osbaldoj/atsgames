# ATS Arcade · rivales locales de diez juegos de mesa

## Alcance y reglas

La versión anterior de estos diez juegos usaba `tabletop` con dos personas en el mismo dispositivo, guardado local por secuencia de entradas y deshacer. Carecía de rivales de CPU y de salas propias. Las variantes de la tabla se verificaron en los módulos de reglas de ATS. Otras ediciones comerciales o regionales pueden diferir. La interfaz, las salas y el guardado pertenecen al controlador de partida. El ajedrez y el backgammon tienen motores separados.

| Juego y variante | Legalidad y final | Decisión de la CPU |
|---|---|---|
| Damas 8×8 | Marfil comienza. Peones hacia delante. Capturas y secuencias obligatorias. Coronar termina el turno. Pierde el jugador bloqueado. Empate tras 80 movimientos de damas sin captura. | Valor de dama, promoción, centro, movilidad y persecución en finales. Hasta dos turnos adicionales en intercambios forzados. |
| Tres en raya 3×3 | Una marca por turno, tres alineadas ganan y tablero lleno sin línea empata. | Minimax completo memorizado. Principiante, Casual y Hábil permiten pérdidas de valor decrecientes. Perfecto solo desempata entre opciones óptimas. |
| Puntos y cajas | 4×4 puntos y nueve cajas. Se continúa al cerrar una o dos. Gana la mayoría tras completar las nueve. | Calcula cierres y riesgos de terceros lados. Sigue cadenas y bucles. La búsqueda exacta por subconjuntos incluye sacrificios y cesiones dobles. Al máximo resuelve hasta 16 aristas libres si alcanza el tiempo. El tablero conserva su tamaño original. |
| Go 9×9 | Ónix sale. Sin suicidio ni repetición de posición. Retirar las piedras muertas capturándolas antes de los dos pases. Se suman piedras y áreas vacías rodeadas por un solo color. Marfil recibe 5,5 puntos. | Libertades, atari, conexiones, ojos, influencia, defensa, capturas, territorio y pase. Los niveles superiores comparan la mejor respuesta sobre 5 o 12 candidatas. Esta búsqueda selectiva limita el coste. Puede equivocarse en vida y muerte y en luchas largas de ko. |
| Molino | Nueve por lado. Colocar, deslizar y volar con tres. Un molino retira una ficha rival, fuera de molinos si se puede. Pierde el bando bloqueado o con menos de tres tras la colocación. Empate tras 100 deslizamientos sin captura. | Movilidad, cruces, cierres posibles por fase, bloqueos, dobles amenazas y retiradas. |
| Oware | Se omite el hoyo de origen. Es obligatorio alimentar al rival. Capturas consecutivas de dos o tres semillas. Barrer la fila anula la captura. Se gana con 25. Si falta alimento o se repite posición, cada cual suma su fila y cabe empate. | Reutiliza la siembra de Oware. Valora puntuación, huecos vulnerables, depósitos grandes y capturas. Comprueba las 48 semillas durante los torneos. |
| Halma 8×8 | Seis fichas, pasos o saltos enlazados sobre ambos colores. Sin salida del campo objetivo. Se gana llenándolo con al menos una ficha propia. Triple repetición empata. | Distancia, formación, saltos encadenados, huecos profundos del campo y vías de entrada abiertas. |
| Alquerque 5×5 | Paso por línea en cualquier dirección, capturas por salto y cadena completa obligatorias, sin repetir punto en la cadena. Bloqueo o eliminación gana. Empate a los 60 turnos sin captura. | Material, cruces, movilidad y secuencias forzadas. |
| Hnefatafl 7×7 | Variante de rey débil. Ónix ataca primero. Deslizamiento ortogonal y captura por pinza con aliado o casilla especial vacía. El rey huye por las esquinas. Quedarse sin jugadas pierde. Triple repetición empata. | Los defensores buscan salidas y formación protectora. Los atacantes cierran corredores y coordinan pinzas contra el rey. |
| Fanorona 9×5 | Captura inicial obligatoria por aproximación o retirada. Puede detenerse la continuación. No se permite repetir punto o dirección consecutiva. Bloquear o eliminar gana. Empate a los 60 turnos sin captura. | Compara ambos lados de la captura y la longitud de la cadena, el control de cruces y la respuesta rival. |

## Integración y límites

`arcade/boards/search/games.ts` ofrece el registro de reglas y el ganador con signo (+1 Marfil, −1 Ónix). Se consulta el indicador de final para distinguir empate de partida en curso. `decide` devuelve las pulsaciones de una acción confirmada desde la posición recibida, su valoración relativa al jugador activo, la profundidad completada y los nodos. Las selecciones intermedias producen 0 y la última entrada 1 al aplicar `rules.play`. Si el jugador conserva el turno, el controlador solicita otra acción. Esto permite animar cada salto y guardar una partida en mitad de una cadena.

Siete estrategias usan negamax con poda alfa-beta y profundización iterativa. Las acciones de continuación conservan el signo y la profundidad. Se cachean resultados exactos en juegos que no dependen del historial. Al llegar al límite de tiempo o nodos se conserva la última iteración completa o una opción legal. En los niveles inferiores se introduce un margen de error con semilla, en unidades propias del juego. Las puntuaciones de juegos distintos no son comparables. Tres en raya siempre resuelve el árbol pequeño completo, incluso ante un presupuesto mínimo. La estimación inicial de cajas también tiene coste fijo.

Los cinco niveles usan como tope de búsqueda general 350, 1 800, 6 000, 20 000 y 70 000 nodos. Tres en raya y cajas tienen cuatro niveles, con límites propios. El tiempo real puede recortar una búsqueda en dispositivos lentos. Las pruebas por semillas requieren que el límite de tiempo no interrumpa antes del tope de nodos.

## Calibración por partidas

Se reprodujeron 214 401 acciones confirmadas de 3 800 partidas completas de CPU, con 100 partidas por cruce y 50 semillas por ambos lados. La reproducción pasó por las reglas de producción, comprobando ganador y motivo de final. Ningún movimiento rechazado ni partida sin terminar en la serie definitiva. En el primer intento de damas 3–4, una partida superó las 400 acciones del límite de QA. Al repetir ese lote con tope de 640 terminó por las reglas del juego.

Cada celda contiene victorias, empates y derrotas del nivel superior, en ese orden. El nivel inicial es 0. Se usaron presupuestos de torneo reproducibles de 180, 650, 1 700, 4 500 y 9 000 nodos, excepto el nivel superior de cajas con 65 536, y un límite de seguridad de 2 segundos por decisión.

| Juego | 1 vs 0 | 2 vs 1 | 3 vs 2 | 4 vs 3 |
|---|---|---|---|---|
| alquerque | 100 / 0 / 0 | 65 / 32 / 3 | 77 / 16 / 7 | 52 / 27 / 21 |
| dots | 95 / 0 / 5 | 93 / 0 / 7 | 84 / 0 / 16 | — |
| draughts | 100 / 0 / 0 | 90 / 5 / 5 | 69 / 23 / 8 | 44 / 41 / 15 |
| fanorona | 83 / 0 / 17 | 93 / 5 / 2 | 99 / 1 / 0 | 98 / 2 / 0 |
| go | 69 / 0 / 31 | 63 / 0 / 37 | 77 / 0 / 23 | 60 / 0 / 40 |
| halma | 83 / 0 / 17 | 84 / 1 / 15 | 78 / 2 / 20 | 79 / 0 / 21 |
| mill | 100 / 0 / 0 | 74 / 0 / 26 | 65 / 0 / 35 | 49 / 5 / 46 |
| oware | 99 / 0 / 1 | 97 / 1 / 2 | 89 / 6 / 5 | 79 / 5 / 16 |
| tafl | 90 / 0 / 10 | 95 / 0 / 5 | 75 / 3 / 22 | 72 / 0 / 28 |
| three-in-row | 51 / 22 / 27 | 37 / 59 / 4 | 11 / 89 / 0 | — |

Todos los niveles superiores obtuvieron más victorias que derrotas en esta muestra. Hay sesgos importantes. En Molino 3–4 el rival más fuerte ganó 6 de 50 con Marfil y 43 de 50 con Ónix. Su intervalo descriptivo de Wilson del 95 % para victoria va de 39,4 % a 58,7 %. Otra muestra de 20 partidas con el presupuesto completo acabó 12 / 0 / 8. Por tanto la separación entre esos dos niveles es incierta. En Hnefatafl, las victorias del nivel superior como defensor y atacante fueron respectivamente 48 y 42, 49 y 46, 30 y 45, 42 y 30 sobre 50 partidas por rol. En Go 3–4 Ónix solo ganó 22 veces entre ambos niveles. Las aperturas compartidas y líneas repetidas reducen la independencia estadística. No se infieren Elo ni resultados contra personas.

Las primeras pruebas de Go detectaron pases prematuros y respuestas sobrevaloradas. Se retrasó el pase en zonas disputadas, se reconsideró la defensa de grupos y se reservó el análisis de respuesta a los niveles superiores. En Fanorona se distinguió el nivel fácil por su evaluación defensiva de las próximas capturas. En Halma se aumentó el valor de ocupar los huecos interiores. En damas se extendieron capturas y se favoreció perseguir al rival en finales con ventaja. Las repeticiones del informe cuentan coincidencias de tablero y turno. Pueden incluir secuencias legales como dos pases de Go y no implican por sí solas bucles infinitos.

## Pruebas reproducibles

Desde la raíz, con dependencias instaladas, estos comandos regeneran los resultados en `arcade-results/boards/search/`. Si dos etiquetas contienen el mismo cruce, la última prevalece. Cada registro JSON conserva semilla, acciones, ganador, duración y errores. Se puede probar una apertura con `--games=three-in-row --opening='[[4],[0]]'`. Las pruebas locales se ejecutan fuera del cliente y del sistema de métricas.

```sh
node --import tsx arcade/boards/search/test.ts
node --import tsx arcade/boards/search/benchmark.ts
ENGINE=chromium node --import tsx arcade/boards/search/worker-benchmark.mjs
ENGINE=webkit node --import tsx arcade/boards/search/worker-benchmark.mjs
tournament=arcade/boards/search/tournament.ts
node --import tsx "$tournament" --matches=100 --games=three-in-row,oware --tag=light
node --import tsx "$tournament" --matches=100 --games=dots --nodes=180,650,1700,65536 --tag=boxes
node --import tsx "$tournament" --matches=100 --games=go --seed=809005 --tag=territory4
node --import tsx "$tournament" --matches=100 --games=tafl --seed=40842 --tag=asymmetric
node --import tsx "$tournament" --matches=100 --games=alquerque --seed=76233 --tag=alq
node --import tsx "$tournament" --matches=100 --games=fanorona --seed=75463 --tag=fan
node --import tsx "$tournament" --matches=100 --games=draughts,mill,halma --seed=40918 --tag=formations-final
node --import tsx arcade/boards/search/report.ts light boxes territory4 asymmetric alq fan formations-final
```

El informe `replay.md` desglosa lados, ventaja inicial, líneas distintas, repeticiones, duración, tiempos de decisión e intervalos de Wilson. Los lotes originales separados para Fanorona y las formaciones se reúnen con `node --import tsx arcade/boards/search/report.ts light boxes territory4 asymmetric alq fan fan0 fan1 def-draughts def-mill def-halma kings`.

Las pruebas exhaustivas de tres en raya recorren los 5 478 tableros alcanzables y cotejan los 4 520 tableros no terminales con un minimax independiente basado en las reglas. Perfecto siempre conservó el mejor resultado. En cajas se probaron las 40 320 continuaciones de un final en que cerrar una caja pierde y ceder dos gana. Hay posiciones tácticas, selecciones parciales, presupuestos agotados e invariancia de la entrada para los diez juegos.

En Node 25.2.1 en macOS arm64 se midieron 240 decisiones con límites normales. El máximo observado fue 382,4 ms. Los tiempos incluyen cachés calientes. En cuatro rondas de búsquedas de máximo nivel desde la apertura, el heap de Node tras recolección explícita osciló entre 8,49 y 8,71 MB. La muestra mayor inmediatamente después de una decisión fue de 35,82 MB. Esto no estima el pico ni la memoria de teléfonos.

Cada navegador de escritorio lanzó un worker aislado nuevo por decisión. Los 40 movimientos por navegador fueron legales, sin errores de consola ni workers activos al cierre. El percentil 95 de inicio más cálculo fue de 190,9 ms en Chromium 145 y 230 ms en WebKit 26. Firefox no completó el arranque de Playwright en este equipo. Esta prueba aislada excluye la interfaz y la red. Quedan por medir batería, presión térmica y memoria en dispositivos físicos.
