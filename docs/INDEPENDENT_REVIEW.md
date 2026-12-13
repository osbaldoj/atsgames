# Revisión independiente de navegación · 13 de diciembre de 2026

Candidato local de 46 fichas, servido en el puerto 8891. Se recorrieron la portada, los controles y el recorrido de Honey Dash sin modificar el código. Las observaciones corresponden a esta compilación, antes del siguiente ajuste editorial.

| Recorrido | Resultado observado |
|---|---|
| Primera visita | Chromium en inglés a 1366×768 y español a 375×667. El botón principal era visible en ambas vistas. Los destacados secundarios pasan de columna lateral a dos tarjetas inferiores. La versión con movimiento reducido abrió sin vídeo activo. |
| Cabecera y búsqueda | Se midieron anchos de 320, 375, 390, 428, 1024 y 1366 px. Sin desplazamiento horizontal de la página ni botones visibles fuera de pantalla. En 320 se oculta el acceso superior a Clásicos. Buscar «honey» devolvió una ficha y un término inexistente mostró una sugerencia. |
| Perfil y ajustes | En 375 px el cuadro de perfil tiene 351 px de ancho interior sin desborde lateral. Los seis avatares se distribuyen en dos líneas. En escritorio caben en una. Los ajustes ofrecen volumen, movimiento, gráficos, idioma y gestión de descargas. |
| Regreso | Tras marcar Honey Dash, descargarlo, iniciarlo, pausar, salir y recargar, apareció en Recientes. Con 375×667 la ficha comienza a verse al pie de la primera pantalla. En Chromium móvil y escritorio volvió a abrirse sin conexión desde esa fila. |
| Caché en WebKit | La opción de desconexión de Playwright produjo un error interno en la recarga. Se repitió en un origen local temporal que cortaba las respuestas HTTP después de instalar el servicio. La página recargó desde caché, Honey Dash inició sin red y la gestión de descargas mostró un título de ≈0,3 MB. Al retirarlo quedó la caché general y se conservó el favorito. |

## Ajustes prioritarios al cierre de esta revisión

1. **Descubrimiento.** «Recién añadidos» mostraba siete fichas anteriores, entre ellas Sumas por fila y columna y Puzle binario. Los cinco lanzamientos nuevos quedaron fuera porque el orden de concatenación del catálogo sitúa los clásicos al final. Usar las fechas o los lotes de lanzamiento para esta fila y comprobar qué juegos se muestran a un visitante nuevo.
2. **Navegación móvil.** El perfil tiene unos 1412 px de contenido en 558 px visibles. Al llegar al final de Logros desaparece la X de cierre. Mantenerla accesible al desplazarse o añadir un botón de cierre al pie.
3. **Claridad.** En escritorio la explicación sobre nuevos avatares sigue inmediatamente a la sección de récords vacía. Ubicarla junto al selector de avatar y mostrar un mensaje específico al no haber marcas.

Sin bloqueos funcionales reproducidos en estos recorridos. WebKit se ejecutó en emulación y no acredita Safari instalado, iPhone físico, mando, lector de pantalla ni consumo de batería. Las capturas locales están en `arcade-results/review2/`. Los resultados de desconexión corresponden al navegador de pruebas con un favorito creado en una sesión aislada.
