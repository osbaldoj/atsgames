# ATS Backgammon · reglas, estrategia y pruebas

## Partida y dados

Marfil avanza de 1 a 24 y Ónix en sentido inverso. La barra tiene prioridad. `legal` examina todas las continuaciones para imponer el máximo número de dados y exige el mayor si solo puede usarse uno. Los dobles dan cuatro pasos. Se sale con el valor exacto o con uno superior desde la ficha más lejana cuando todas las fichas activas están en casa. El resultado distingue victoria normal, gammon y backgammon. Esta versión juega partidas individuales sin apuestas. Una serie por número de victorias no ofrece un cubo de doblaje ni aplica la regla Crawford.

Las partidas nuevas parten de `newMatch(seed)`. Un contador de tiradas y una mezcla entera reproducible generan los dados. Al convertir un entero de 32 bits en una cara se descartan los cuatro valores sobrantes. Un empate inicial repite los dos dados. Los archivos clásicos se reconstruyen con `rules.init(seed)` para conservar su secuencia. Al reproducir una partida nueva hay que conservar la semilla y los toques desde `newMatch`. Esta aleatoriedad es recreativa y predecible si se conoce la semilla. No proporciona una garantía criptográfica para partidas arbitradas a distancia.

El controlador envía a la IA los puntos, barras, fichas fuera, turno, selección y dados visibles. La búsqueda recibe su propia semilla de decisión. `decide` no solicita la semilla de partida, el contador ni el generador de tiradas. Explora movimientos con las funciones puras `legal` y `apply`. Solo el controlador ejecuta el toque 26 para cambiar de turno y tirar. Las pruebas bloquean el acceso de la búsqueda a campos privados mediante un `Proxy`.

## Estrategia

El motor genera secuencias completas y elimina órdenes equivalentes de movimiento. Evalúa la distancia total, las fichas capturadas, los puntos protegidos, las anclas, los bloqueos consecutivos, el peligro de captura directa, el control de la casa y la distribución de las fichas en una carrera. La ponderación cambia cuando ya no hay contacto. Los parámetros de cada perfil están centralizados en `arcade/boards/backgammon/index.ts`.

| Nivel | Comportamiento |
| --- | --- |
| Principiante | Valora el avance y tolera posiciones expuestas. Hay variación amplia entre decisiones. |
| Fácil | Aumentan el valor de los puntos protegidos y la precaución ante capturas. |
| Medio | Considera más la estructura, con menos variación en la evaluación. |
| Avanzado | Compara hasta tres opciones mediante seis tiradas hipotéticas y la mejor réplica del rival. |
| Experto | Compara hasta seis opciones y las 21 tiradas distintas. También estima capturas indirectas, piezas atrapadas y acumulación de fichas en casa. |

Los dos últimos niveles usan expectiminimax limitado a la respuesta del rival. Las tiradas sin dobles tienen peso dos y los dobles peso uno. Se compara cada opción con las mismas tiradas hipotéticas y solo cuentan las rondas de evaluación completas. La evaluación de posición se combina con el valor esperado de la réplica. Los límites de tiempo y nodos recortan la exploración. Se completa al menos una secuencia legal, incluso con presupuesto mínimo. La búsqueda omite simulaciones de partidas enteras para limitar la latencia móvil. Las amenazas se estiman y no existe una tabla exhaustiva de finales.

## Reproducción

Desde la raíz del repositorio ejecutar

```sh
node_modules/.bin/tsx arcade/boards/backgammon/test.ts
SAMPLE=validation SEED=291573 GAMES=400 node_modules/.bin/tsx arcade/boards/backgammon/tournament.ts
```

`LOW` selecciona el nivel inferior de una pareja, de 0 a 3. `GAMES` debe ser par. `MS` y `NODES` tienen valores predeterminados de 2000 y 30000 por decisión. `SAMPLE` separa los ensayos por carpeta. Los archivos `arcade-results/boards/backgammon/validation/pair-0.json` a `pair-3.json` registran semillas, nivel, lado, toques, nodos, tiempos y resultado. Las mediciones son del proceso de Node y excluyen el arranque del Worker, animaciones y esperas visuales. El límite temporal puede cambiar el resultado en hardware más lento.

## Resultados de validación

Una prueba de calibración de 200 juegos por cruce mostró 98 victorias del experto frente al avanzado. Se revisaron la valoración de tiros indirectos, el bloqueo de piezas atrapadas, la distribución en casa y la variación por nivel. El nuevo ensayo de validación empleó semillas distintas de las de ajuste. Cada semilla corresponde a dos partidas con los lados intercambiados y las mismas tiradas por turno. Se muestran intervalos aproximados del 95 % calculados sobre los 200 promedios por pareja de partidas de cada cruce. Son estimaciones de este torneo entre versiones del motor y no predicen la fuerza frente a personas.

| Nivel superior contra inferior | Victorias / 400 | Porcentaje e intervalo | Gana quien abre | Turnos medios | Media / p95 / máx. por decisión, ms |
| --- | ---: | --- | ---: | ---: | ---: |
| Fácil contra principiante | 277 | 69,25 % (64,7–73,8) | 179 | 92,98 | 0,065 / 0,230 / 5,814 |
| Medio contra fácil | 236 | 59,00 % (54,4–63,6) | 220 | 74,31 | 0,055 / 0,191 / 3,604 |
| Avanzado contra medio | 233 | 58,25 % (53,3–63,2) | 205 | 61,79 | 0,496 / 2,592 / 14,323 |
| Experto contra avanzado | 233 | 58,25 % (53,7–62,8) | 189 | 53,96 | 4,990 / 24,288 / 94,842 |

Las 1.600 partidas acabaron con un ganador. Se comprobaron 113.213 decisiones contra las reglas y el total de 15 fichas de cada bando tras cada turno. Se observaron ocho repeticiones de posición con turno y dados iguales, sin movimientos ilegales, estados inválidos detectados ni partidas que agotaran los 1.000 turnos. El máximo fue de 280 turnos. Ganó quien abrió en 793 partidas.

Una segunda implementación, que recorre ambos órdenes de dados por distancia a la salida, coincidió con el conjunto de primeros pasos legales en las 1.872 combinaciones de 52 posiciones y 36 tiradas. La prueba de dados cubrió 36.000 semillas. Marfil abrió 17.991 veces y Ónix 18.009. En la primera tirada ordinaria, los 36 pares ordenados aparecieron entre 937 y 1.100 veces por par. Esta comprobación detecta sesgos grandes en la muestra. Las pruebas también incluyen regreso y captura desde la barra, pase forzado, uso obligatorio de dados, dobles, salida, puntuación, compatibilidad del registro clásico y reproducción con un presupuesto mínimo.

El tablero muestra cuatro grupos de seis puntos en superficies estrechas y dos filas de doce cuando caben. Se comprobó el componente aislado en Chromium y WebKit con ocho tamaños de pantalla, incluida la orientación horizontal. Se completó una partida mediante eventos de interfaz en cada navegador. Las capturas de referencia están en `arcade-results/boards/backgammon/`. Queda pendiente la comprobación física en teléfono y tableta.
