# Performance

Measure actual gameplay callbacks and loading separately. Do not infer GPU frame time or phone thermal stability from browser emulation. Production builds split modules by game. The starting PWA installs all screenshots, which must change as the catalog expands.

Release 1 expansion moves screenshots and game styles to game-specific caches. Initial JS module totals including shared dependencies are 2,226,346 bytes Highway, 526,613 golf, 520,422 port and 11,087 Honey. Local Chromium 90-callback offline samples at 390×844 were 60, 60, 60 and 54 Hz respectively. Highway startup to a positive score measured 467 ms Chromium, 322 ms WebKit. Short desktop observations only.

Second release Chromium local 390×844 startup until first visible game UI, one run. Highway 558 ms, golf 128, port 135, Honey 80, Drift 166, Stand 240, Tower 134 and Miner 128. The last four introduce 526–540 KB each including the shared renderer. Downloads now estimate compressed artwork and game CSS along with raw JS. Shared modules may be reused by browser cache. Audio checks are signal tests only.

Third release. Local 90-frame sampling while offline was 60.0–60.1 callbacks/s across 13 games on Mac Chromium with a 390×844 viewport. These are refresh rates measured by requestAnimationFrame, not GPU timers. Navigation tiles use dedicated 520px thumbnails. A high-resolution key image is now part of the active game's download rather than automatically downloading every full cover. The diagnostic test in racing reported 36 draws and 22 geometries at 844×390 with outlines on.

## Final local sample

Each title was launched at 390×844 in a shared browser session per engine. From Play to the first visible game control the range was 83–1,273 ms in Chromium and 64–1,698 ms in WebKit. Highway had the largest dependency set at 2,236,302 bytes of raw game modules. Other games were at or below 554,239 bytes. This excludes site shell and artwork. Other suites were active during this run. First input to a positive Highway score in a separate test was 854 ms in Chromium and 777 ms in WebKit. The offline callback samples were about 60 Hz. The Highway preview panel with diagnostics on reported 52.9 Hz, p95 18.8 ms, 36 draws and 22 geometries.

Six offline music renders had peaks of 0.0375–0.0584 and RMS of 0.0071–0.0078. All 13 titles produced measurable output and suspended audio on pause in both engines. These measurements do not establish perceived balance on phone speakers.

## Revisión 2.0 · 2026-12-13

Playwright local. Una pasada por motor, orden fijo y caché compartida. C y W indican Chromium y WebKit. Milisegundos desde tocar Jugar hasta el selector inicial, con ficha ya cargada. Se toman 30 intervalos requestAnimationFrame, no fotogramas del renderizador ni prueba sostenida. Memoria en MiB de JSHeapUsedSize del contexto de Chromium en ese momento. No mide memoria GPU ni descarta fugas. La máquina ejecutaba pruebas concurrentes. Usar como señal para repetir cada caso en aislamiento.

- Base 41 C · medianas 90 ms y 60 callbacks/s. Apertura más lenta highway-outlaws con 401 ms.
- Candidato 46 C · medianas 104.5 ms y 60 callbacks/s. Apertura más lenta highway-outlaws con 2287 ms.
- Candidato 46 W · medianas 68 ms y 60 callbacks/s. Apertura más lenta highway-outlaws con 1509 ms.

| ID | Base C ms | C ms | W ms | C / W callbacks/s | C / W p95 ms | C MiB |
|---|---:|---:|---:|---:|---:|---:|
| highway-outlaws | 401 | 2287 | 1509 | 60 / 60 | 18.3 / 19 | 12.2 |
| voxel-golf | 143 | 297 | 421 | 60 / 60 | 18.5 / 21 | 11.1 |
| island-tycoon | 102 | 233 | 264 | 60 / 60 | 18.5 / 21 | 11.0 |
| honey-dash | 86 | 100 | 176 | 60 / 60 | 18.4 / 19 | 7.4 |
| drift-king | 155 | 160 | 306 | 60 / 60 | 18 / 19 | 36.2 |
| last-stand | 93 | 151 | 140 | 60 / 60 | 18.6 / 18 | 10.8 |
| tower-builder | 111 | 159 | 120 | 60 / 60 | 18.6 / 19 | 12.1 |
| space-miner | 133 | 169 | 133 | 60 / 60 | 18.6 / 19 | 10.4 |
| island-survivor | 137 | 198 | 135 | 60 / 60 | 18.5 / 18 | 11.9 |
| tiny-kingdom | 105 | 151 | 124 | 60 / 60 | 18.7 / 19 | 7.9 |
| skate-rush | 86 | 102 | 133 | 60 / 60 | 18.7 / 19 | 7.6 |
| factory-idle | 132 | 134 | 137 | 60 / 60 | 18.6 / 19 | 10.2 |
| kart-racing | 170 | 197 | 173 | 60 / 60 | 18.5 / 19 | 11.7 |
| mahjong-solitaire | — | 89 | 70 | 60 / 60 | 18.7 / 19 | 12.3 |
| fruit-merge | — | 84 | 60 | 60 / 60 | 18.7 / 19 | 18.7 |
| cozy-farm | — | 191 | 122 | 60 / 60 | 18.7 / 19 | 10.0 |
| kingdom-defense | — | 109 | 66 | 60 / 60 | 18.5 / 19 | 12.4 |
| eight-ball-pool | — | 86 | 76 | 60 / 60 | 18.1 / 19 | 12.8 |
| chess | 92 | 115 | 126 | 60 / 60 | 18.6 / 19 | 10.5 |
| solitaire | 90 | 86 | 66 | 60 / 60 | 18.6 / 18 | 16.1 |
| draughts | 99 | 83 | 62 | 60 / 60 | 18.7 / 19 | 21.3 |
| fifteen | 129 | 99 | 56 | 60 / 60 | 18.6 / 19 | 6.0 |
| three-in-row | 109 | 86 | 66 | 60 / 60 | 18.5 / 18 | 7.1 |
| hanoi | 86 | 86 | 65 | 60 / 60 | 18.6 / 19 | 7.9 |
| spider | 114 | 106 | 67 | 60 / 60 | 18.6 / 19 | 8.4 |
| cells | 98 | 111 | 59 | 60 / 60 | 18.2 / 18 | 7.2 |
| pyramid | 102 | 103 | 58 | 60 / 60 | 18.6 / 19 | 8.0 |
| card-run | 86 | 87 | 58 | 60 / 60 | 18.3 / 19 | 8.5 |
| yukon | 84 | 83 | 68 | 60 / 60 | 18.7 / 18 | 7.2 |
| forty | 83 | 80 | 123 | 60 / 60 | 18.6 / 19 | 8.0 |
| number-grid | 88 | 101 | 68 | 60 / 60 | 18.5 / 19 | 9.6 |
| pegs | 86 | 107 | 63 | 60 / 60 | 18.7 / 19 | 7.3 |
| dots | 107 | 112 | 61 | 60 / 60 | 18.7 / 19 | 8.3 |
| pairs | 84 | 94 | 71 | 60 / 60 | 18.7 / 18 | 8.7 |
| magic-square | 88 | 87 | 62 | 60 / 60 | 18.6 / 19 | 8.0 |
| go | 89 | 88 | 65 | 60 / 60 | 18.6 / 19 | 9.2 |
| backgammon | 84 | 92 | 64 | 60 / 60 | 18.6 / 19 | 7.3 |
| mill | 86 | 86 | 65 | 60 / 60 | 18.6 / 19 | 8.0 |
| oware | 83 | 109 | 57 | 60 / 60 | 18.6 / 18 | 8.5 |
| halma | 86 | 108 | 117 | 60 / 60 | 18.6 / 19 | 7.3 |
| alquerque | 85 | 90 | 65 | 60 / 60 | 18.6 / 19 | 8.2 |
| tafl | 106 | 87 | 66 | 60 / 60 | 18.6 / 19 | 8.5 |
| fanorona | 85 | 106 | 66 | 60 / 60 | 18.6 / 18 | 7.8 |
| inequalities | 89 | 90 | 117 | 60 / 60 | 18.2 / 19 | 8.8 |
| binary-grid | 87 | 148 | 57 | 60 / 60 | 18.6 / 20 | 7.9 |
| sum-lines | 85 | 117 | 71 | 60 / 60 | 18.6 / 19 | 7.4 |


## Seguimiento de la segunda edición · 2026-12-13

Se repitieron cinco pares alternos desde los dos servidores locales en Chromium con contexto nuevo por grupo. Medianas de apertura desde Jugar, base → a7fd0a7. Highway Outlaws 389 → 492 ms, Voxel Golf 130 → 130 ms e Island Tycoon 100 → 121 ms. Highway requiere investigación. El pico de 2287 ms no se repitió, pero se mantiene una diferencia de 103 ms. Se excluyó un ensayo previo que se interrumpió con ERR_CONNECTION_RESET. La transferencia y la inicialización del motor se deben perfilar por separado.

**Control de la comparación.** En la primera prueba los servidores diferían (servidor estático frente a Wrangler). Se hicieron siete pares adicionales en Chromium alternando el orden y sirviendo ambos dist con el mismo servidor HTTP de Python en localhost. Medianas de Jugar al primer marcador en milisegundos, 52fe973 → candidato posterior a 26b9d3b. Highway 321 → 287, Golf 162 → 144 y Tycoon 134 → 140. Medianas hasta la última respuesta de módulos de Highway 107 → 102 ms. El paquete mantiene unos 2,24 MB de respuestas de módulos en esta prueba. No se reprodujo una penalización de 103 ms en igualdad de condiciones. Las dos series tienen metodología distinta y tampoco demuestran una aceleración en teléfonos reales.
