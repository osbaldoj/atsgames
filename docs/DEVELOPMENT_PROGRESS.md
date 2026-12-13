# ATS Arcade delivery log

- [x] Original playable releases. Highway Outlaws de58016 and 48fd81a, Voxel Golf 3ae2bb3, Island Tycoon 49fed27. Retain the existing game IDs.
- [x] Wave 1 at 6feb90d. Kit, library, profile migration, highway, Honey Dash and golf. 15/15 public HTML matches.
- [x] Wave 2 at e39bba3. Drift King, Last Stand, Tower Builder and Space Miner. 19/19 public matches.
- [x] Waves 3 and 4 shipped together at 65c50d0. Island Survivor, Tiny Kingdom, Skate Rush, Factory Idle and Kart Racing, rewards and PWA upgrades. 24/24 public matches and public browser checks passed.
- [x] Two local clients tested in all three room types. See ROOMS.md for infrastructure constraints. Online play remains hidden in production.
- [x] Wave 5 independent ranking, flagship passes, two targeted rounds each on the lowest three, arrangement changes, fresh art, library navigation, local simulation and cross-browser tests. See QA_REPORT.md and VISUAL_REVIEW.md.
- [x] Catalog home and Classics at 5167191, 526ba5a and 3f5ca47. Verified the first six and the next eleven on production. Navigation and the original 13 games remain available.
- [x] Eight additional local boards implemented. See [the release register](CLASSICS.md) for provenance, variants and QA.
- [x] Numbers collection, four additional games and 9×9 notes, hints and difficulty controls. Keep the original 9×9 ID and default seed sequence.
- [ ] Hardware validation, real network playtests and human quality review.

For a release check GitHub checks and Workers Builds on the current main commit, then run scripts/verify_public.py and the public browser suite as described in ARCADE.md. Check the ignored arcade-results/release-<commit>.json on the release machine for the exact receipt. Resume a game with its REVIEW.md and node arcade/qa/lab.mjs <folder> <port>.


## Seguimiento de la segunda edición · 2026-12-13

La base de comparación es 52fe973 con 41 juegos públicos. Los siguientes cortes se validaron por separado en GitHub y Cloudflare.

| Cambio y evidencia | Intervención y versión | Medida observada o siguiente comprobación |
|---|---|---|
| Recientes incluía partidas sin continuidad | 55b964d separa sesiones y guardados, añade Rehacer y colecciones | 65/65 páginas. Mini conserva su historial al volver desde el enlace antiguo |
| El vehículo podía cambiar la dificultad entre amigos | 1ec7720 fija Vega, añade apodo opcional, descargas y mate diario | 65/65. Verificada la conservación de la selección de uso libre |
| El indicador de golf terminaba antes que algunos tiros | 7d7398f amplía predicción | 1335 → 1341 desenlaces sobre 1350 pruebas comparables |
| Segunda entrada táctil interfería en Honey y los objetivos se agotaban | fed9f3f y 0f970bc fijan puntero, ofrecen rutas y añaden Mahjong | 66/66. Revisar abandono del primer minuto frente a 52fe973 durante 14 días equivalentes cuando exista muestra |
| La zona de novedades dependía del orden del catálogo | a7fd0a7 introduce lotes de lanzamiento y cuatro juegos | 70/70. La fila coincide con los estrenos sin duplicar destacados |
| Totales difíciles de relacionar y dos capturas ambiguas | Siguiente corte alinea las sumas y marca candidatos y cantidades. Integra Luma en el perfil | En ambos motores se validaron ocho sumas, selección, captura y movimiento reducido. Comparar solicitudes de ayuda por 100 inicios en dos semanas equivalentes cuando haya datos |

Consultar la matriz para la evidencia por título. Los cinco candidatos editoriales de originales son Voxel Golf, Honey Dash, Skate Rush, Highway Outlaws y Kart Racing. No hay mediciones de jugadores para estimar el impacto comercial.

26b9d3b → ampliación de ATS Daily. Faltaban rivales asíncronos en Golf, Drift y Kart. Se separan las carreras rápidas de las copas, se fija la configuración mediante un enlace versionado y se protege la continuación del recorrido libre. El reto de un hoyo mantiene un récord por separado. Los 128 repartos probados, 13 hoyos y cinco circuitos rotan a medianoche UTC. El bono de tres retos se calcula únicamente con los tres principales. Comprobar finalización por invitación y retorno D7 en cohortes futuras comparables sin atribuir a las pruebas de QA indicadores de uso.
