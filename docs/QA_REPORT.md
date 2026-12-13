# QA

Baseline 49fed27 has corporate, media, physics, browser, offline and session tests. New test evidence belongs to the specific release that ran it. Do not count a viewport as physical hardware. Run tests in Chromium, WebKit and Firefox where supported.

## First expansion release

Local Wrangler and production build. Strict TypeScript, website and video tests, 120 traffic interactions, full 18-hole solver, island economy, profile migration and XP limit assertions passed. Chromium and WebKit covered both corporate languages, nine viewports, touch, pause, emulated controller, golf turns and island economy. The initial context-loss test incorrectly attempted WebGL on the Canvas 2D runner. It now checks blur and resume there. Six offline restarts passed on each of four titles in Chromium. Library migration, nickname, favorites, search, genres, 2560×1440, personal music and recent items tested via arcade/qa/library.mjs.

First release 6feb90d passed CI and Workers Builds. During propagation, 13 of 15 pages matched. A fresh check reached 15/15. Public Playwright tested the corporate pages, racing, golf, port and offline restarts on the four games.

Second release. Replaced two readiness checks on containers with zero-height absolute children with checks on actual visible Start buttons. Chromium tests now enter the action before sampling. Eight games, 56 game/viewport combinations in Chromium, no clipped controls detected. Web Audio analyser detected nonzero output on every game and suspended audio contexts on pause. Six offline restarts and context recovery or blur passed on all eight. Firefox Nightly launch timed out before opening a page with both SWGL headless and windowed modes. Chrome and WebKit evidence does not cover Firefox.

Second release e39bba3. CI and Workers Builds succeeded. All 19 pages matched and the public game suite and Chromium viewport / sound checks passed.

Third release. Strict types and the corporate site suite passed. Both browser engines checked all 13 games across seven layouts, 182 combinations. Six restart cycles per game without a network connection, including context loss recovery with WebGL and blur for 2D. A seeded legacy record was lost on reload because the outgoing browse view was writing stale state. Restricted that write to game pause. Verified the old 256 record, filter, recent games and nickname in Chromium and WebKit. The cache upgrade test opened two tabs, blocked an early switch, closed the other tab, activated the new worker and reopened golf offline with the favorite retained. All 18 simulation suites ran. Guidance on the northern edge of Island Survivor was corrected and the route checks rerun.

Optional diagnostics on preview builds accept ?seed=47&stats&collisions on Highway. Confirmed green physics outlines, measured callback panel and cleanup on exit. The production build excludes the QA and invitation hooks.

Third public release 65c50d0 matched all 24 canonical pages. Browser gameplay, offline restarts and Chromium layout and sound checks passed.

## Final integration checks

Run npm run validate and npm run test:simulations. With the normal build on port 8792 run npm run test:games, npm run test:catalog, npm run test:mobile, npm run test:upgrade, npx tsx arcade/qa/profile.ts and node arcade/qa/mix.mjs. Use a separate preview Worker for npm run test:rooms and node arcade/qa/instrument.mjs. Retain the current output during browser tests.

All 19 simulation suites, 9 site tests and 4 range tests passed locally. The golf solver cleared 18 holes within par. The guide agreed with 1,335 simulated landings. Another 15 paths exceeded the guide horizon. Repeated the 182 browser layout samples and 78 offline restart cycles. Tested the featured carousel in both directions. Both browser engines preserved legacy guest data. The local room tests included reconnection and rematch for all three titles. The preview diagnostic panel showed real collision shapes on Highway and was removed on leaving play.

The matrix checks the canvas and tool and HUD button bounds, page errors, network errors, an audio sample and suspension. It cannot detect every visual overlap. A second Firefox build also failed at startup. Physical and human testing is listed in KNOWN_ISSUES.md.


## Seguimiento de la segunda edición · 2026-12-13

Candidato local integrado. Chromium y WebKit, 46 títulos × diez tamaños por motor, de 375×667 a 2560×1440. Apertura táctil una vez por juego y motor y cambio de tamaño en partida. Se comprobó el lienzo, botones principales, señal Web Audio, suspensión y salida. Seis reinicios por juego y apertura sin red en Chromium, con pérdida y restauración de contexto donde corresponde. Las partidas largas y los finales se comprueban en casos concretos, no en todas las combinaciones.

En a7fd0a7 pasaron validate y 17 grupos adicionales, entre ellos 27 suites de simulación, títulos regionales, guardados, catálogo, PWA, ajedrez, Daily, navegación y los cinco estrenos. Verificación pública 70/70 más siete recorridos de navegador. La ampliación de tableros comprueba ocho sumas antes y después de intercambiar, líneas involucradas, recuento y ejecución de captura, y límites de pantalla en 375, 844 y 1366. Se validó la persistencia de Luma y la preferencia de movimiento. Consultar ARCADE_V2_ROADMAP para repetir.

26b9d3b se verificó en producción 70/70 y en cuatro recorridos. La siguiente ampliación usa `node --import tsx arcade/qa/extra-games.ts` para reproducir 128 partidas de Klondike con la lógica publicada, 13 tiros que llegan a copa en simulación, órdenes de entrega de XP y un final desde una partida de QA restaurada en ambos motores. El modo libre mantiene sus repartos aleatorios. `node --import tsx arcade/qa/duels.ts` comprueba 45 configuraciones de Drift y 108 de Kart, controles bloqueados en una de cada clase y el progreso conservado de Golf. No equivale a correr todas las configuraciones en pantalla.
