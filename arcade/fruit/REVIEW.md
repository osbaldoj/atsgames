# Fruit Merge · revisión local

Juego de física en Canvas 2D. Los once personajes, huertos y caja se dibujan en el navegador. El material de portada usa los mismos dibujos a escala mayor. Las tres tomas WEBP proceden de partidas de la simulación ordinaria. No se compraron ni importaron recursos. La música procede del mezclador de ATS y las señales se sintetizan al jugar.

## Iteraciones

1. **Caídas.** La proyección entre círculos reparte el desplazamiento según el área y solo aplica un impulso al acercarse. El paso fijo de 60 Hz se divide en dos, con cuatro rondas de contactos cada una. Dos frutas iguales producen una del nivel siguiente. La pareja de nivel máximo se retira y deja espacio.
2. **Ritmo.** El primer tiro apunta a una pareja. Una ventana de 1,04 s permitía mantener el multiplicador máximo durante casi toda una serie rápida. Se redujo a 0,46 s para premiar cascadas. El factor se limita a cinco. El riesgo de perder empieza tras el primer contacto y exige 2,25 s continuos sobre la línea.
3. **Decisiones.** Cada cinco fusiones, Madurar sube la fruta en espera un nivel. La guía calcula el primer contacto y deja que los rebotes posteriores dependan de la geometría. La cola muestra las tres siguientes. En el modo Diario, antes del primer tiro, el objetivo son 1500 puntos en 30 tiros. La semilla rota a las 00:00 UTC al comenzar una partida. La repetición usa el mismo orden de frutas.
4. **Dibujo y legibilidad.** Cada nivel combina silueta, adornos, expresión y paleta. Se revisaron capturas de móvil y escritorio. El borde de madera se cortaba en 1024×768. El cálculo de escala ahora incluye el travesaño. Se oculta el diagrama lateral cuando queda poco espacio vertical.
5. **Respuesta y audio.** Las caras parpadean y se comprimen en impactos. El efecto de ascenso usa brillo, acordes y puntuación. La primera captura mostró mensajes acumulados. Se conectó el reloj de efectos a la simulación y se revisaron las tres escenas. El modo de movimiento reducido conserva guía y puntos sin partículas. Queda pendiente escuchar la mezcla en altavoces físicos.
6. **Progreso y revisión.** La primera barra mostraba un multiplicador de cero al terminar la cadena. Ahora muestra las fusiones acumuladas entre cadenas. Los huertos Ocaso y Luna se desbloquean tras 8 y 32 fusiones. Se conserva la mejor marca de cada modo, tema y contador en el perfil local. Reiniciar empieza con la caja inicial. No se guarda una pila a mitad de partida.

## Pruebas

- `node --import tsx arcade/fruit/test.ts` comprueba límites, reposo, bloqueo de lanzamientos repetidos, maduración, cascada de cinco, pareja máxima, final por desborde y 32 semillas diarias. El piloto determinista ganó 29 de 32 al primer intento. Con alternativas ganó 32 de 32. Resultados simulados, sin mediciones de jugadores ni garantía para otras semillas.
- `node arcade/fruit/qa.mjs` ejecuta Chromium y WebKit con servidor local, CSP, perfiles desechables y el bucle de tiempo fijo. Se probaron once tamaños de 320×568 a 2560×1440, toque, teclado, pausa, cambio de modo, pérdida, repetición, desbloqueos, recarga y destrucción. El modo `--assets` actualiza expresamente los cuatro WEBP. `--serve` ofrece juego manual en localhost.
- Se probó la integración de la ficha, partida real, reinicio, récord local, selección diaria y regreso al catálogo en Chromium y WebKit con vista móvil. Faltan iPhone, mando físico y sesiones largas de rendimiento en hardware modesto.

Valoración editorial provisional **8,2/10 · B**. Los rostros, el gesto de caída y el recurso solar se entienden rápido. La guía de evolución solo cabe en paisajes amplios. Faltan pruebas físicas y validar si las partidas libres largas necesitan un guardado de reanudación.

## Versión 1.1 · juego compartido con iPhone

La fuente común es Game en el proyecto iOS. Ejecutar node Tools/sync-arcade.mjs con la ruta del repositorio web desde iOS. El adaptador game.ts conserva el guardado anterior, los controles de Arcade y las ayudas directas con límite. wide.ts coloca los controles a los lados en horizontal. shell.ts se genera desde la plantilla y estilos de iOS.

Para probar la versión actual, servir dist en 127.0.0.1 puerto 8866 y ejecutar node arcade/fruit/qa.mjs. Con BASE=https://atsgames.com comprueba también la continuidad de sesión de Unity sin publicar puntuaciones. node tests/fruit-rankings.mjs verifica el adaptador con respuestas simuladas. El modo anterior de generación de imágenes de QA se retiró.

## Versión 1.2 · deshacer en Clásico

Cada lanzamiento válido conserva un único estado anterior. Deshacer consume ese estado y restaura la secuencia aleatoria, la puntuación, el contador de fusiones y la física. Eliminar o revivir termina el turno anterior. El siguiente lanzamiento permite volver a deshacer. El reto diario no genera estados de deshacer. El guardado anterior sigue siendo compatible y obtiene su primera opción de deshacer al lanzar una fruta nueva.

Las partidas con eliminación, reanimación o deshacer se guardan localmente y quedan fuera de los envíos competitivos. El botón del navegador aplica la acción directamente. La prueba de navegador comprueba siete ciclos por configuración y reanuda un guardado. El adaptador canvas-label.ts mantiene la tipografía del catálogo durante la sincronización con iOS.

## Versión 1.3 · alias públicos

La combinación de fruta y calificativo se elige en el idioma activo y se confirma antes de enviar datos. Unity Player Names conserva una clave de catálogo con la identidad anónima existente. Las claves son permanentes. Añadir nuevas palabras al final de las listas o crear otra edición del catálogo. Los códigos anteriores conservan su aspecto hasta elegir un alias. Las sugerencias no se traducen al cambiar el idioma. No se muestra el sufijo de Unity, por lo que puede haber alias iguales. La fila del propio jugador se identifica por su ID.

Validar con node tests/fruit-rankings.mjs. Para la prueba aislada de Unity se usa la tabla fruit_classic de staging. Servir dist en 127.0.0.1:8866, ejecutar node tests/fruit-staging.mjs --serve y después node tests/fruit-staging-ui.mjs. Este último usa un navegador de prueba, publica un resultado de control solo en staging y guarda el nombre y la puntuación en arcade-results/fruit/staging-result.json. Usar esos datos en testStagingAliases del simulador Debug. El entorno de Unity se fija en el adaptador de prueba y no depende del cliente.

## Versión 1.4 · récords y vinculación

Los máximos anteriores sin fecha se recuperan únicamente en Histórico. Se aceptan las ayudas en Clásico y Semana. El cliente conserva los envíos hasta recibir confirmación del máximo. El servidor gestiona la renovación de la sesión compartida por pareja en FruitLinks, con cookies independientes para los dispositivos. El código inicial caduca a los diez minutos. El perfil que genera el código conserva su alias. Se usa el mejor valor de cada tabla vigente y se oculta la fila web anterior sin borrar los datos de Unity. No se transfieren compras ni partidas activas. Borrar cookies elimina el acceso local al perfil.

Ejecutar node tests/fruit-rankings.mjs y node tests/fruit-link.mjs. Para las comprobaciones de interfaz, servir dist en 127.0.0.1:8866, ejecutar node tests/fruit-records.mjs y, con FRUIT_HTML apuntando a App/Game.html de iOS, node tests/fruit-link-ui.mjs. Estas pruebas interceptan las solicitudes a Unity. El código y la clave de comparación nunca se incluyen en la tarjeta compartida.
