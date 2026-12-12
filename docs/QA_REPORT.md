# QA

Baseline 49fed27 has corporate, media, physics, browser, offline and session tests. New test evidence belongs to the specific release that ran it. Do not count a viewport as physical hardware. Run tests in Chromium, WebKit and Firefox where supported.

## First expansion release

Local Wrangler and production build. Strict TypeScript, website and video tests, 120 traffic interactions, full 18-hole solver, island economy, profile migration and XP limit assertions passed. Chromium and WebKit covered both corporate languages, nine viewports, touch, pause, emulated controller, golf turns and island economy. The initial context-loss test incorrectly attempted WebGL on the Canvas 2D runner. It now checks blur and resume there. Six offline restarts passed on each of four titles in Chromium. Library migration, nickname, favorites, search, genres, 2560×1440, personal music and recent items tested via arcade/qa/library.mjs.
