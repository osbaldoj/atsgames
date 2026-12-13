# Mahjong Solitaire · Jardín de té

Candidato original de ATS Arcade del 13 de diciembre de 2026. Las fichas representan flores, aves, paisajes, círculos y bambús propios del jardín. Las parejas se definen por coincidencia exacta. Cada ficha necesita la parte superior despejada y al menos un lado horizontal abierto en su nivel.

## Iteraciones

1. **Geometría y reglas.** Los 30 patrones de alturas reflejadas generan adyacencias una sola vez. Cada reparto asigna las caras después de construir una secuencia legal. Se conserva un recorrido simétrico de respaldo.
2. **Recuperación.** Las parejas repetidas permiten rutas alternativas. Cuando dos fichas terminan apiladas sin salida, mezclar puede recolocar las parejas restantes en una base resoluble. Deshacer recupera movimientos y la mezcla más reciente en la sesión. Tras recargar se mantienen los movimientos posteriores a la última mezcla. La pista cuesta 25 y la mezcla 50 puntos.
3. **Progresión.** El menú Jardín ofrece 30 tableros en tres bandas editoriales, tres temas y modos relajado, diario y con reloj. El diario se calcula por día UTC. Cada modo conserva un tablero. Una nueva partida de ese modo lo sustituye. Los récords se separan por modo y diseño.
4. **Arte y sonido.** Se dibujaron 24 símbolos vectoriales y los paisajes con formas propias. Una pareja produce dos tonos, una breve retirada de fichas y puntos. El ajuste de movimiento reducido omite la animación. La portada usa las piezas del juego. Las tres capturas se obtuvieron jugando en Chromium con el marco de pruebas oculto.
5. **Revisión visual.** El sol se deformaba en vertical. Ahora tiene proporción fija y los pájaros se escalan aparte. Las fichas superiores muestran su altura con puntos. Se reservó espacio lateral al título en horizontal y se mantuvo la segunda pista después del primer toque. La navegación actualiza la selección sin reconstruir el tablero.
6. **Interacción y ciclo de vida.** Flechas e Intro, ratón y toque. X muestra una pista y E deshace. Los controles del menú usan el teclado nativo. Se verifican los repartos al reanudar y se guarda al mover, pausar o salir. El contador mjRemaining solo anuncia tableros guardados con avance. Al reiniciar o terminar vuelve a cero.
7. **Prueba independiente de rutas alternativas.** En 600 partidas sintéticas se escogieron 15 531 parejas legales en un orden distinto al certificado. En 114 casos se necesitó mezclar. Los 600 terminaron. Se comprobó restauración y deshacer tras cada extracción no final. Esta prueba puntual no representa la frecuencia de bloqueo de jugadores.

## Verificación

- `node --import tsx arcade/mahjong/test.ts` comprobó 3 000 repartos, 81 800 extracciones con deshacer, 450 mezclas con restauración y el caso final bloqueado.
- `node arcade/mahjong/qa.mjs` usó Chromium y WebKit con diez tamaños desde 375×667 hasta 2560×1440, incluyendo giros. Pasaron inicio, bloqueo, pista, mezcla, deshacer, guardado, recarga, pausa, cambio de modo y tema, victoria, fin de reloj acelerado, teclado y destrucción. Capturas locales en arcade-results/mj.
- `node arcade/mahjong/qa.mjs --serve` abre un servidor manual en la dirección local impresa. `--art` regenera solo la portada y las tres imágenes del juego.
- Evaluación editorial del candidato 8,1/10. La partida es legible y recuperable. Las últimas composiciones requieren toques precisos en pantallas pequeñas. Faltan iPhone físico, validación humana de dificultad y una revisión de accesibilidad con lector de pantalla. El banco aislado no valida la publicación, el modo instalado ni el catálogo completo.
