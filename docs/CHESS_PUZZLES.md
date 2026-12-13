# ATS Chess · entrenamiento

## Catálogo y procedencia

El modo de práctica incluye 126 posiciones iniciales distintas. Todos los ejercicios proceden del proyecto ATS y se sirven localmente. No se descargan partidas, comentarios ni bases de datos externas.

| Cantidad | Objetivo | Procedencia |
| ---: | --- | --- |
| 64 | Mate en una | Aperturas generadas localmente en `arcade/kit/tactics.ts` |
| 6 | Capturar una dama indefensa | Diagramas de ATS |
| 6 | Doble de caballo | Diagramas de ATS |
| 6 | Clavada absoluta | Diagramas de ATS |
| 6 | Enfilada | Diagramas de ATS |
| 6 | Doble de alfil contra dos torres | Diagramas de ATS |
| 6 | Jaque descubierto | Diagramas de ATS |
| 6 | Coronación con mate | Diagramas de ATS |
| 6 | Única defensa ante un jaque | Diagramas de ATS |
| 10 | Final de dama con mate en dos | Diagramas de ATS |
| 4 | Final de torre con mate en tres | Diagramas de ATS |

El selector agrupa los problemas por tema. Los primeros piden un mate inmediato, después se practican patrones de una jugada y los últimos exigen una secuencia forzada. La progresión refleja ese criterio didáctico. No se ha calibrado con valoraciones de jugadores.

## Uso y progreso

El tablero se orienta hacia el bando que resuelve el ejercicio. Se puede jugar con toque, ratón o flechas y Enter. La pista selecciona la pieza de origen y la solución permite avanzar una jugada cada vez. Al resolver una línea de varias jugadas, el tablero responde automáticamente con una defensa verificada.

El botón diario usa la misma apertura que el reto de mate de la fecha UTC. La libreta de entrenamiento se guarda por separado en `ats.chess.training.1` en el almacenamiento local. Conserva la selección, los ejercicios resueltos, las ayudas, la racha actual, su récord y los diez últimos aciertos. Las repeticiones y las demostraciones no dan puntos adicionales. Una jugada legal equivocada, una pista o una demostración rompe la racha en un ejercicio nuevo. Se puede reintentar y completar ese ejercicio con ayuda. Al bloquear el almacenamiento se puede seguir jugando durante la sesión.

## Verificación y mantenimiento

Desde la raíz del repositorio, con dependencias, navegadores de Playwright y fuentes del sitio instalados, ejecutar

```sh
node_modules/.bin/tsx arcade/boards/puzzles/build.ts
node arcade/boards/puzzles/browser.mjs
```

La primera prueba reproduce las aperturas y exige un mate inmediato único en cada una. Valida los diagramas, sus piezas, el turno y el estado de jaque. Comprueba cada solución con las reglas de ajedrez del sitio, incluidas las cuatro opciones de coronación. En los motivos de una jugada exige una solución única al objetivo indicado. El análisis de mates en dos y tres recorre todas las defensas, comprueba que el mate es forzoso a la distancia solicitada y conserva una variante de máxima resistencia con decisiones únicas para el alumno. Reproduce cada secuencia de toques y rechaza inicios duplicados. Para los diagramas se verifica la posición estática y la continuación. No se ha reconstruido la partida desde su posición inicial.

La prueba de interfaz monta el componente aislado en Chromium en inglés y WebKit en español. En ambos se verificaron el ajuste de tablero y botones en 375 × 667, 390 × 844, 428 × 926, 844 × 390, 768 × 1024, 1366 × 768, 1920 × 1080 y 2560 × 1440. Se completaron los 126 problemas en cada navegador en 390 × 844 con eventos de interfaz, además de probar el reto diario, pista, reintento, demostración sin crédito, persistencia y salida. Las capturas se guardan en `arcade-results/boards/puzzles/`. Una simulación de navegador no cubre el comportamiento físico de iPhone, iPad o Android.

El comando opcional `node_modules/.bin/tsx arcade/boards/puzzles/build.ts --compose` regenera `studies.json` con la semilla 18074. El generador se ejecuta fuera del navegador. Al ampliar el catálogo, mantener estables los índices ya publicados para conservar el progreso o migrar el registro local en la misma versión.
