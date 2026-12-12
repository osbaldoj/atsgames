# QA

Baseline 49fed27 has corporate, media, physics, browser, offline and session tests. New test evidence belongs to the specific release that ran it. Do not count a viewport as physical hardware. Run tests in Chromium, WebKit and Firefox where supported.

## First expansion release

Local Wrangler and production build. Strict TypeScript, website and video tests, 120 traffic interactions, full 18-hole solver, island economy, profile migration and XP limit assertions passed. Chromium and WebKit covered both corporate languages, nine viewports, touch, pause, emulated controller, golf turns and island economy. The initial context-loss test incorrectly attempted WebGL on the Canvas 2D runner. It now checks blur and resume there. Six offline restarts passed on each of four titles in Chromium. Library migration, nickname, favorites, search, genres, 2560×1440, personal music and recent items tested via arcade/qa/library.mjs.

First release 6feb90d passed CI and Workers Builds. During propagation, 13 of 15 pages matched. A fresh check reached 15/15. Public Playwright tested the corporate pages, racing, golf, port and offline restarts on the four games.

Second release. Replaced two readiness checks on containers with zero-height absolute children with checks on actual visible Start buttons. Chromium tests now enter the action before sampling. Eight games, 56 game/viewport combinations in Chromium, no clipped controls detected. Web Audio analyser detected nonzero output on every game and suspended audio contexts on pause. Six offline restarts and context recovery or blur passed on all eight. Firefox Nightly launch timed out before opening a page with both SWGL headless and windowed modes. Chrome and WebKit evidence does not cover Firefox.

Second release e39bba3. CI and Workers Builds succeeded. All 19 pages matched and the public game suite and Chromium viewport / sound checks passed.

Third release. Strict types and the corporate site suite passed. Both browser engines checked all 13 games across seven layouts, 182 combinations. Six restart cycles per game without a network connection, including context loss recovery with WebGL and blur for 2D. A seeded legacy record was lost on reload because the outgoing browse view was writing stale state. Restricted that write to game pause. Verified the old 256 record, filter, recent games and nickname in Chromium and WebKit. The cache upgrade test opened two tabs, blocked an early switch, closed the other tab, activated the new worker and reopened golf offline with the favorite retained. All 18 simulation suites ran. Guidance on the northern edge of Island Survivor was corrected and the route checks rerun.

Optional diagnostics on preview builds accept ?seed=47&stats&collisions on Highway. Confirmed green physics outlines, measured callback panel and cleanup on exit. The production build excludes the QA and invitation hooks.
