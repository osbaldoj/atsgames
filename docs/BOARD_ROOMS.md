# ATS Arcade · Salas de tablero en vista previa

## Alcance

Las partidas en línea tienen un Worker de desarrollo separado. La configuración `wrangler.rooms.jsonc` conserva el objeto `Match` de los tres juegos anteriores y añade `BoardRoom` con almacenamiento SQLite. La ruta de tablero se monta exclusivamente en esa configuración. El despliegue web ordinario no debe anunciar las salas. Ninguna prueba crea infraestructura remota, cuentas ni avisos externos.

La interfaz bilingüe está en `arcade/boards/online/index.ts` y la autoridad en `worker/rooms/boards.mjs`. Ambos usan el mismo registro de juegos y el mismo contrato que la mesa local. Cada tablero debe registrarse en `arcade/boards/registry.ts` y tener opciones en `arcade/boards/manifest.json`. La interfaz no importa bots, asistencia de motor ni herramientas de análisis.

## Probar en local

1. Ejecutar `npm run rooms:dev`. Conservar el proceso activo para probar la reconexión y el cierre de pestañas.
2. En la vista previa habilitada abrir `http://127.0.0.1:8819/games/chess/?boardRoom=new`. Elegir apodo, lado y tiempo. Abrir el enlace en un segundo perfil de navegador, entrar con otro apodo y marcar «Listo» en ambos. Dos pestañas del mismo perfil comparten el asiento.
3. Para probar correspondencia, jugar una vez, cerrar, mover desde el otro perfil y volver con la invitación original o desde «Partidas». Una revancha invierte los colores. El QR apunta al mismo origen. La dirección de bucle local solo funciona en ese ordenador.
4. En otra terminal ejecutar estas comprobaciones desde la raíz. La variable `BASE` admite otro puerto de bucle local. Para aislar el componente antes de conectar el menú, añadir `--isolated` a la última orden. Esta opción proporciona el HTML de prueba y mantiene el Worker local real.

```sh
node --import tsx worker/rooms/board-clock.mjs
node worker/rooms/board-test.mjs
node --import tsx worker/rooms/board-registry.mjs
node arcade/boards/online/browser.mjs
```

El primer programa simula almacenamiento y el paso del tiempo. Verifica los siete controles, recarga del objeto, incremento, alarmas, tiempo agotado y caducidad. El segundo prueba el Worker mediante HTTP, incluidos origen, sala llena, credenciales, turnos, duplicados, selección incompleta, jaque mate, tablas, revancha y abandono. El tercero reproduce acciones en cada entrada disponible del registro y compara las vistas de ambos asientos. El último enfrenta Chromium y WebKit táctil y conserva capturas en `arcade-results/boards/rooms`.

La primera validación de ajedrez usó Wrangler local y `--isolated`. Se verificaron la entrada de dos jugadores, una interrupción de red, una recarga, el mate del loco, el regreso desde «Partidas», el cambio de colores de la revancha y un empate pactado. Core Image decodificó la URL pública desde una captura de WebKit de 375 × 667. Las doce familias de reglas pasaron una comprobación adicional con almacenamiento simulado. Al ampliar el registro de la vista previa se debe repetir la prueba HTTP del registro y la prueba de navegador sin `--isolated` para cubrir el menú generado.

## Invitaciones y credenciales

El enlace `/games/<id>/?boardRoom=<código>` solo lleva un código de 16 caracteres de base 32, producido con aleatoriedad criptográfica. El primer invitado que entra ocupa la segunda plaza. No hay vistas de espectadores. El QR se dibuja en el dispositivo con [versión 5-L](https://www.thonky.com/qr-code-tutorial/error-correction-table). Para enlaces que excedan 106 bytes quedan disponibles el código y la copia del enlace.

Cada asiento recibe una credencial de 192 bits generada en el navegador. Viaja en el cuerpo JSON, con POST de mismo origen, sin parámetros de URL, caché ni reenvío por redirección. El servidor almacena su SHA-256 y no devuelve credenciales, resúmenes criptográficos ni semillas de dados. El navegador conserva sus asientos en `localStorage` por juego y origen. Borrar esos datos o cambiar de dispositivo impide reanudar. Si falla el guardado, la interfaz avisa. El código compartido no recupera una plaza ocupada. No hay registro ni recuperación por correo.

## Protocolo y relojes

`POST /games/board-rooms/<id>/new` crea una sala. Las demás operaciones usan `POST /games/board-rooms/<id>/<código>`. El Worker valida origen, tipo de contenido, tamaño, identidad, estado, versión, turno e índices. Cada mensaje de juego admite hasta ocho toques y exactamente una acción confirmada por las reglas. La posición enviada por el navegador nunca sustituye la que guarda el servidor. Las actualizaciones se serializan con [blockConcurrencyWhile](https://developers.cloudflare.com/durable-objects/api/state/). Dos avisos independientes de preparación de la misma ronda pueden cruzarse. Un movimiento atrasado recibe HTTP 409 y provoca resincronización. Un movimiento ilegal recibe 422.

El servidor establece la hora límite, revisa vencimientos en cada solicitud y programa una [alarma persistente](https://developers.cloudflare.com/durable-objects/api/alarms/). El cliente estima el desfase con el punto medio de la petición y actualiza su contador. Ocultar una pestaña suspende la consulta periódica. Volver al primer plano o recuperar la conexión solicita la posición vigente. Si el jugador cerró el navegador, el reloj siguió avanzando.

Se ofrecen 5+3, 10+0, 12 horas, 24 horas, 3 días y 7 días por turno, además de la partida sin reloj. Las secuencias que conservan el turno mantienen su límite. El incremento se suma una vez al cambiar el turno. En ajedrez, el abandono o el tiempo agotado dan tablas si el otro bando carece del material básico para dar mate, conforme a los [artículos 5.1.2 y 6.9 de la FIDE](https://handbook.fide.com/chapter/e012023). El detector no cubre todas las posiciones muertas con peones bloqueados.

La sala de espera caduca en 30 minutos. Las partidas sin reloj se retiran tras 30 días de inactividad y los resultados se conservan durante siete días desde el final. El límite de prevención de abuso es de 1500 acciones confirmadas por partida. El servidor conserva el registro de la ronda actual y hasta 12 resultados anteriores. La lista del navegador conserva las partidas activas y hasta 32 terminadas por juego. El estado se consulta cada 1,15 segundos en tiempo real y cada 3,2 segundos en correspondencia. Si la versión coincide, el servidor solo envía una confirmación breve con la hora.

## Antes de habilitarlo en producción

Estimar peticiones, cómputo, almacenamiento y alarmas con concurrencia real. Revisar las cuotas del plan y pedir autorización si se necesita gasto. Acordar retención y privacidad, añadir límites por origen y sala, proteger el entorno contra scripts de terceros, asegurar HTTPS y excluir cuerpos, credenciales y códigos de las trazas. Ensayar migración, recuperación, desconexiones prolongadas y dispositivos físicos. Verificar que el cliente no almacene respuestas de la API ni incluya enlaces de invitación en analítica. La prueba local no mide latencia intercontinental, congestión ni resistencia al abuso. Publicar requiere una decisión separada sobre infraestructura y la activación conjunta del cliente y el Worker.
