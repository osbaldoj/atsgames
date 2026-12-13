# Clásicos · revisión de la segunda edición

Partida inicial en 52fe973, 28 fichas y 29 variantes. Cada nota es una estimación editorial sobre diez de reglas, claridad y control en la variante publicada. A indica una experiencia pulida, B necesita mejoras y C requiere una revisión importante. Ninguna puntuación representa uso real. El modo 6×6 comparte ficha y nota con Sudoku.

| Ruta | Antes | Ahora | Evidencia y límite principal |
|---|---:|---:|---|
| chess | 7.8 | 8.2 B | Coordenadas y destino de captura más claro. Perft 197281 y promoción probados. Faltan retos largos y búsqueda completa de posiciones muertas. |
| solitaire | 8.0 | 8.5 A | Las bases aceptables se marcan al elegir. El final de 26 cartas admite pausa y acaba en victoria. Repartos libres sin garantía de solución. |
| draughts | 7.3 | 7.5 B | La cadena de saltos es obligatoria. Se rehace la captura y se conserva el turno. Aún cuesta distinguir qué pieza debe saltar. |
| fifteen | 7.4 | 7.5 B | Baldosas de contraste alto y contador. El control de rehacer recupera un deslizamiento. Falta animar la trayectoria. |
| three-in-row | 7.0 | 7.1 B | X y O grandes, línea y empate comprobados. Rehacer conserva la alternancia. Solo dos personas locales. |
| hanoi | 6.9 | 7.0 B | Los aros se distinguen por tamaño y color. La repetición mantiene el orden. Solo cuatro discos. |
| spider | 7.0 | 7.5 B | Ayuda a elegir la columna para una secuencia, con doble toque y final verificados. Diez columnas estrechas en vertical. |
| cells | 7.3 | 7.8 B | Se marcan reservas y destinos según capacidad, las cuatro reservas se diferencian de las bases con símbolos pequeños. |
| pyramid | 7.3 | 7.8 B | Resalta parejas libres de suma 13 y conserva el atajo. Quedan partidas bloqueadas sin aviso de derrota. |
| card-run | 7.1 | 7.6 B | Se ven las cartas consecutivas jugables sin probar cada columna. No hay variantes de reglas. |
| yukon | 7.1 | 7.5 B | Los destinos sirven también para colas desordenadas. Las columnas largas siguen muy densas. |
| forty | 6.6 | 7.0 B | Destinos por palo y ocho bases verificadas. Con diez columnas persiste el riesgo de tocar otra carta. |
| number-grid | 8.3 | 8.6 A | Ambos tamaños conservan dificultades, candidatos y pistas al deshacer y rehacer. Los niveles aún se basan en densidad de pistas. |
| pegs | 7.0 | 7.2 B | Orificios y fichas legibles, 31 saltos hasta la victoria. Se recupera un salto completo. Un solo trazado. |
| dots | 7.2 | 7.4 B | Se distinguen las nueve cajas y se recupera una arista. Bordes próximos al vértice aún difíciles. |
| pairs | 7.2 | 7.4 B | Los ocho símbolos conservan las parejas descubiertas al rehacer. Deshacer sigue permitiendo recordar fichas, apto para práctica. |
| magic-square | 6.7 | 6.9 C | Se recuperan intercambio y sumas. Ocho totales pequeños separados del tablero dificultan ubicar cada línea. |
| go | 7.1 | 7.3 B | Se conserva el registro de repeticiones. Comprobados suicidio, capturas y área. Sin arbitraje de grupos muertos. |
| backgammon | 6.8 | 7.0 B | Rehacer mantiene la tirada, se simularon doce rondas completas. El tablero numerado exige aprender otro recorrido. |
| mill | 7.0 | 7.2 B | Molino y captura diferenciados en el historial. Los cruces son claros, falta una introducción al vuelo. |
| oware | 7.0 | 7.2 B | Dieciséis partidas completas conservan 48 semillas. Rehacer recupera la distribución. La siembra carece de recorrido animado. |
| halma | 6.9 | 7.1 B | Se recupera el salto compuesto y los campamentos tienen color propio. No se muestra el recorrido intermedio. |
| alquerque | 6.9 | 7.1 B | Se recuperan saltos obligatorios. Las fichas grandes tapan parte de las diagonales. |
| tafl | 6.9 | 7.1 B | Se comprobaron escape y captura del rey. El diamante lo identifica, pero el trono queda poco explicado. |
| fanorona | 6.6 | 6.8 C | Se recupera una captura incluyendo elección de sentido. Los nueve puntos por fila y dos sentidos precisan mejor explicación visual. |
| inequalities | 7.6 | 7.8 B | Las doce desigualdades se conservan al rehacer. Signos verticales pequeños en móvil. |
| binary-grid | 7.5 | 7.7 B | Cero y uno se diferencian por forma y color. Se recupera el ciclo de estados. Conviene destacar filas repetidas. |
| sum-lines | 7.6 | 7.8 B | El subtotal responde al tachado y se restaura al rehacer. Números de los bordes aún pequeños. |

## Reproducción

- `BASE=http://127.0.0.1:8891 node arcade/classics/review.mjs` en una compilación local. Repetir con `ENGINE=webkit` y usar `BASELINE=1 LABEL=before` contra el servidor inicial. La semilla 1324 y las jugadas provienen de `actions.json` y `sample.mjs`. En cada variante hubo una jugada efectiva, deshacer y rehacer con igualdad del guardado. El caso de ajedrez incluye teclado, límite del tablero y cambio de rama. El historial para rehacer dura la sesión. Un movimiento nuevo o un cambio de nivel lo descarta.
- En Chromium y WebKit se midieron límites de los botones en diez tamaños entre 375×667 y 2560×1440. Se revisaron visualmente las 29 comparaciones en las láminas locales `arcade-results/classics/v2/{before,candidate}-chromium/sheet{0,10,20}.jpg`. La prueba de posición no demuestra ergonomía, rendimiento en iPhone, VoiceOver ni corrección de todos los estados de fin.
- Ejecutar `node --import tsx` con `arcade/classics/test.ts`, `numbers-test.ts` y `cards-test.ts`. Pasaron las tres suites, incluidas 2200 configuraciones de números y siete finales demostrables. `cards-browser.mjs` y `numbers-browser.mjs` pasaron en ambos motores con servidor local. La primera prueba de cartas tuvo reinicios de conexión en el servidor de desarrollo. Se repitió con una cola HTTP mayor.
- El modo de contraste sigue la preferencia del navegador. Quedan pendientes las pruebas de lectores de pantalla y equipo físico. No se añadieron rivales artificiales ni clasificaciones.
