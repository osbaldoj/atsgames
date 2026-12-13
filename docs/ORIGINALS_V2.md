# Originales · revisión de la segunda edición

Partida inicial en 52fe973. Notas editoriales sobre diez considerando control, presentación, repetición y robustez. A indica buen acabado y B una base jugable con carencias. La comparación corresponde a las dos entregas de originales. Cada prueba usa una sesión local de QA. No hay estadísticas de jugadores.

| Ruta | Antes | Ahora | Evidencia y límite principal |
|---|---:|---:|---|
| highway-outlaws | 7.9 | 8.3 B | Antes el coche desbloqueado cambiaba la respuesta del reto. Se comprobó Vega fijo, conservación de la elección habitual y pintura neón tras cinco roces en una carrera. El paquete de física sigue pesando más de 2 MB. |
| voxel-golf | 8.3 | 8.6 A | La guía resolvía 1335 de 1350 tiros de prueba, ahora 1341 con el mismo límite de tiempo que la partida. Rebotes contados, cancelación de arrastre y quinta bola por par en todos los hoyos. Nueve tiros alcanzaron el límite sin resultado. |
| island-tycoon | 7.0 | 7.5 B | El faro agotaba los objetivos. Tres rutas comerciales añaden banderas y dos conchas por envío cada una. Con jardín completo se verificaron 20 conchas por envío. Sigue habiendo un techo de crecimiento. |
| honey-dash | 8.0 | 8.5 A | El segundo dedo podía interrumpir el vuelo. Ahora se sigue el puntero inicial. Desviarse del néctar permite recoger pétalos de borde y desbloquear Violeta sin cambiar la puntuación. El piloto alcanzó tres pétalos con 24 semillas. Falta tacto físico. |
| drift-king | 7.6 | 7.7 B | Se concreta el valor sumado al soltar el derrape. Cinco circuitos simulados. La curva de aprendizaje de los derrapes continúa siendo exigente. |
| last-stand | 7.2 | 7.4 B | La línea de estado indica la salud del guardián activo. Senderos en dos variantes del terreno facilitan la orientación sin alterar las colisiones. Repetición de escenarios y señal visual con varios guardianes por revisar. |
| tower-builder | 7.6 | 7.9 B | El indicador fino del tejado se complementa con color y texto en el botón durante la ventana de alineación. Primera caída perfecta verificada en ambos motores. El ritmo avanzado requiere precisión. |
| space-miner | 7.1 | 7.6 B | Antes convenía repetir la ruta más corta. Mezclar minerales añade 6, 12 o 18 créditos según sector. Se comprobaron liquidación única y 96 recorridos. El regreso a la base continúa siendo repetitivo. |
| island-survivor | 7.6 | 7.9 B | La misión y la mochila duplicaban cantidades. Ahora se muestra el siguiente recurso, la cantidad necesaria y una marca al reunirla. 4086 rutas simuladas. Falta validar el inventario lleno en teléfonos pequeños. |
| tiny-kingdom | 7.9 | 8.0 B | El consejo muestra salidas del castillo y tropas del vecino enfocado con teclado. La perspectiva insular es legible al inicio. Las últimas misiones siguen concentrando objetivos táctiles. |
| skate-rush | 8.2 | 8.5 A | Aviso de riesgo durante el descenso, récord de trucos en un salto y circuito fijo al aceptar un reto. Azoteas conservó la pista habitual. Se simuló un salto doble y se lograron las tres metas de cada pista. El aviso de aterrizaje es una estimación. |
| factory-idle | 7.1 | 7.6 B | El nombre pequeño de la máquina lenta se convirtió en atajo táctil. Se confirmó el salto a la estación y la restauración de la economía. El panel lateral sigue siendo denso en horizontal. |
| kart-racing | 8.1 | 8.4 B | Mejor vuelta durante la carrera, piloto único sin selector vacío, Turbo+ al prolongar un derrape con señal de color y sonido. Seis circuitos simulados. Faltan equilibrio con jugadores y prueba de mando. |

## Evidencia reproducible

- Ejecutar npm run test:simulations. Las pruebas de Golf comparan cada tiro pronosticado con la simulación, incluso los indeterminados. Honey Dash recorre 2448 puertas sin colisión con lectura de entrada cada ocho pasos. Al retrasarla a 21 pasos hay 274 impactos, con vida restaurada para seguir midiendo. La ruta de pétalos usa un piloto distinto con lectura cada seis pasos.
- Ejecutar npm run test:mobile sobre un servidor local con BASE y aislar la carpeta con MATRIX_DIR cuando se usen varios candidatos. Se revisaron fotogramas iniciales de los 13 títulos en vertical y escritorio. En Chromium se comprobaron diez dimensiones, audio y pausa. Los cinco candidatos comerciales y Last Stand se volvieron a comprobar en Chromium y WebKit tras la segunda entrega.
- En contextos separados de Chromium y WebKit se probaron 375×667 y 390×844 con estados locales de ensayo. Se validaron la selección del coche, la pista de reto, la expansión del muelle, el atajo industrial, la primera caída alineada, la selección de cosméticos y el primer hoyo. Las pruebas con partidas preparadas verifican los desbloqueos existentes al cargar y no representan sesiones orgánicas.
- Los archivos locales arcade-results/qa-originals conservan matrices, recorridos y capturas. La primera prueba local de carga en paralelo con el servidor básico de Python tuvo errores de conexión. Se repitió aumentando la cola del servidor local. La ventana de alineación de Tower Builder se verificó sincronizando la pulsación con el fotograma.

## Próxima revisión

La selección comercial editorial incluye Golf, Skate, Honey, Kart y Highway por su lectura rápida, profundidad y controles transferibles. Cubrir las seis pasadas creativas de cada título aún requiere ensayos largos, revisión humana de la mezcla sonora, comparación de todos los niveles y pruebas en hardware. La matriz de pantalla mide encaje y audio breve, sin certificar estabilidad térmica, diversión o rendimiento sostenido. Las sesiones de navegador usan emulación.
