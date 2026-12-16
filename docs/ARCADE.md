# ATS Arcade · Web catalog

Consulta [Tableros, IA, práctica, salas y validación](BOARD_ARCADE.md) para los doce juegos competitivos.

Fast guest play, original games and local progress. No ads, accounts or payments. Daily first-party totals depend on the regional policy. Detailed measurement requires affirmative adult opt-in. See the bilingual notice in Settings. The existing corporate generator, video handler and Cloudflare deployment remain authoritative.

## Catalog and game pages

The bilingual home groups titles once per page. Continue uses actual checkpoints, History shows past visits to games and Explore opens the ungrouped catalog. The editorial list, grouped genres, icon names, label windows and update dates are in `arcade/catalog/options.json`. Maintain `edits` when releasing game improvements. New titles use the dates in `arcade/editions.json`. Only public qualifying activity from the ratings endpoint can populate Trending. Search includes matches outside active filters in a separate section.

Keep controller mappings in `arcade/catalog/actions.json` aligned with each game's real controls. Other titles show their existing control notes. The support link opens an email draft without transmitting game data automatically. Inter is bundled for the catalog and game pages. Games retain their rendering fonts.

Run `BASE=http://localhost:8918 node arcade/qa/experience.mjs` against a local Worker with the metrics schema initialized. It verifies layout, search, previews, gamepad changes, saved games and the report link. The HTTPS path skips the local ratings fixture. Use the separate local QA build to record gameplay with `ATS_QA=1 npm run preview:build` followed by `BASE=http://127.0.0.1:8927 FFMPEG=/path/to/ffmpeg node arcade/qa/record-scenes.mjs` with the preview served on that port. Supply game IDs to refresh existing scenes. Check the output before publishing. Some short scenes use reduced playback speed.

## Development and release

- Install with `npm ci` and `npx playwright install chromium webkit`. Use `npm run validate`, then `npx wrangler dev --port 8792` and run `npm run test:e2e` separately. Set BASE to target another origin. Check both CSP variants, links, real mobile layouts, controls, screenshots, storage and cold offline reload before releasing. Keep local artifacts in ignored arcade-results. Capture a real run and verify the high score with `npm run capture:gameplay`.
- Run `ATS_QA=1 npm run preview:build` for a seeded preview with window.atsSnapshot and local console events. Production compiles out these hooks. Never deploy preview output. Add games only through reviewed source and ship the generated dist directory.
- Main pushes trigger Workers Builds. Check both GitHub jobs, run scripts/verify_public.py with --output and target production with Playwright. Revert the release commit and push normally for rollback. No custom domain or account changes.
- Corporate pages never run JS. The Worker permits local modules and WASM under /games/ only. The scoped service worker installs the lightweight catalog, loads versioned modules on demand and stores games on request. Updates wait for tabs to close. Keep saves separate from Cache Storage. Offline copies may need downloading again after releases.
- Guest state v2 migrates the legacy ats.arcade.v1 key in place. It stores locale, scores, recent and favorite IDs, graphics and sound locally. New versions must migrate earlier values. Never upload player data. Test on a real iPhone, Safari standalone, Android and hardware controllers before making device claims.

## Collections

The root /games/ and the collections in arcade/collections.json, including /games/classics/ and /games/numbers/, are discovery screens. Link directly to /games/<slug>/ for the game detail and Play action. Select lobby picks through arcade/featured.json. Keep these separate from the Classics catalog, which supplies its own bilingual names, rules, shared table controls, capture workflow and move replay. See [Classics](CLASSICS.md) before adding a board or changing a saved move format.

## Author a game

The first three games are registered in arcade/catalog.json. For another game create arcade/<folder>/listing.json and enable the folder in arcade/releases.json after testing. Configure highlighted games separately in arcade/featured.json. Supply a record with a stable slug, folder, EN and ES copy, supported inputs and original artwork. Use a wide 2.4:1 cover with the subject on the right, then three 16:9 real captures. Charcoal #0b0c10, orange #ff733e, Space Grotesk UI, Barlow Condensed display, 44px minimum controls, safe-area margins, no placeholder listings. Use status live only after QA. The builder generates the route, manifest and dependency graph with raw JS size. Keep games under 15 MB initial, aim for 60 FPS and under 5 s to play.

Export async create(ctx) in the game's game.ts. Use kit/core.ts for lifecycle and persistence, kit/input.ts for held and edge inputs, kit/sound.ts for gesture-unlocked audio, kit/scene.ts for pooled geometry. The host owns one fixed 60 Hz loop, automatic pause and overlays. Release every GPU resource and listener in destroy. Add targeted deterministic simulation tests and extend browser coverage.

## Highway Outlaws

Three lanes, one tap or swipe per change, hold to repeat. A/D or arrows, W acceleration, S brake, Space boost, Escape pause. Standard gamepad stick or D-pad, RT/LT, A, Menu. Skim traffic and collect coins to recharge. Avoid the lane announced by patrol. Three heavy hits end a run. Shared points use distance and chain bonuses. Tune sim.ts and test with npm run test:physics.

Rapier simulates planar footprints, mass, impulses and yaw at 60 Hz. A damped lane spring and angular controller recover steering. The renderer animates suspension, steering, wheel travel and collision effects separately. All geometry is original. Unity is reference only. Test 24 cases per actor type, including oblique, rear and lateral impacts, speed changes, steering and a ten-minute stress run. Recovery requires under .04 radians error, .3 rad/s yaw speed, .26 m lateral error and over 10 m/s. Physical feel and thermal behavior require device testing.

## Release and design references

See [release history](DEVELOPMENT_PROGRESS.md), [roadmap](ARCADE_ROADMAP.md), [design](GAME_DESIGN.md), [QA](QA_REPORT.md), [performance](PERFORMANCE_REPORT.md), [editorial review](VISUAL_REVIEW.md), [limitations](KNOWN_ISSUES.md) and [private matches](ROOMS.md). The public build uses the standard Worker without room bindings. Production checks include BASE=https://atsgames.com npm run test:games and BASE=https://atsgames.com node arcade/qa/matrix.mjs after verifying the deployed HTML.

## Highway 1.1

First release de58016 verified on production through WebKit and Chromium. Nine viewports, simulated touch, pause and replay, offline reload in Chromium, no physical gamepad or iPhone verification. Version 1.1 delays a patrol when no escape lane is available, adds boost jets, acceleration pitch, analog braking, held-button suppression and offline cache migration. Run npm run test:balance to compare 30 idle runs and 30 with a simple avoidance policy. Local sample after tuning — 612 m versus 2,266 m, 113 patrols for 122 warnings in the avoidance runs. This measures automated behavior only.

## Voxel Golf

Solo or two players taking turns per hole on one device. Drag away from the target, release to shoot. Alternately aim with the arrows or stick, then press Space or A. Use Add player before the opening stroke. Eighteen holes with themed courses. One to three stars for sinking in up to nine strokes, based on par. Local per-hole records track the minimum strokes. Overall high score counts stars.

The preview and shot use the same 180 Hz substeps, slopes, circle to oriented rectangle contacts, moving walls and hole capture speed. Water returns the ball to its last lie. Use npm run test:golf to search for paths within par from the tee and npm run test:greens to verify the opening two-player handoff, mouse drag, keyboard, replay and exit in Chromium and WebKit. The solver covers all holes independently of rendering. The browser tests cover the opening holes.

## Island Tycoon 1.0

Tap the island or press Space or A for logs, use left and right to choose projects and Enter or X to buy. Crew collects timber, sawmills turn it into boards, ports export it for shells. Gardens improve yields. Expansion unlocks the lighthouse. This is a persistent settlement. Restart reloads the saved town. Change costs and dependencies in tycoon/sim.ts. Offline production is capped at four hours, using the same tick function as live production. Use npm run test:economy for production equivalence, caps, duplicate reload and progression. npm run test:port exercises purchases, reload, simulated time away and the beacon through the UI.

## Release checks and limitations

Highway 1.1 (48fd81a) and Voxel Golf (3ae2bb3) passed their public checks. Use npm run test:games against the running Worker to include every browser suite, with BASE set for non-default hosts. The sessions suite uses Chromium offline reload, repeated starts, a short requestAnimationFrame sample, simulated context loss and resume. These numbers describe browser callbacks on the test Mac. They do not establish on-device GPU speed, memory safety, installability on physical devices or controller compatibility. Validate real phone thermals, audio interruptions, controller pairing and PWA updates across releases. Local save data is browser-specific and subject to eviction. No cloud sync. No original Unity project or third-party asset pack is part of the web distribution.

## Quick games

The December 14 collection uses the existing quick-games hub, search, guest saves and daily score system. Each game owns its listing, artwork, rules and renderer in its release directory. Set family to `quick` to share the layout. The build still produces an independent entry point for each game.

- Extend `Round` in `arcade/quick/model.ts`. Drive rules from the host's 60 Hz step and the seeded random generator. Keep art and effects separate from random decisions. The shared adapter in `runtime.ts` maps screen coordinates to a 360 × 408 field, releases listeners on exit and hands the final score to Arcade. The two block games share the shape library and line resolver.
- Set the score goal in `arcade/daily.json`. Keep a published day's task in the same rotation slot when adding entries. Snake uses Classic for daily and friend challenges. Free play remembers the mode for an immediate restart. All five variants share one local best.
- Run `npm run test:quick` for rules, starting positions and seeded replays. It also runs in `npm run validate`. With a built Worker running, set BASE to its origin and run `npm run test:quick:browser` for touch viewports, restart, local best and Chromium offline launch. The browser suite uses clean temporary profiles.
- Recreate the original covers with `node arcade/quick/posters.mjs`. To capture live play, build with `ATS_QA=1 ATS_CAPTURE=1 npm run preview:build`, serve dist-preview locally and run `BASE=http://127.0.0.1:8927 node arcade/quick/capture.mjs` with optional game IDs. Inspect all three frames per title. The capture build omits artwork and must stay local.

## Collections and five game releases

Use `arcade/collections.json` to manage both the catalog links and the shortcuts below the home spotlight. The browse flag includes a collection in the shortcut row. Each shortcut shows the number of distinct listings with that hub. Rules such as category and pace are intersected with optional curated members. A title may belong to several collections. The new-games collection uses the newest date in the ordered release history. The Singularity collection includes the existing Snake entry for Cosmic mode. There is no usage ranking or new data collection.

The five groups in `arcade/editions.json` are Arcade Classics, One Tap, Brain Games, Skill & Sports and Singularity Collection. Every new entry remains independently downloadable. The shared Stage and Board adapters live in `arcade/quick/series.ts`. The sorting, projectile and orbit modules contain reusable rules. New listings use the existing seeded challenge links. Daily missions continue to use the separate schedule in daily.json.

Run `npm run validate` for seeded simulations, maze and puzzle solutions, score checks and orbital trajectories. Use `BASE=http://127.0.0.1:8930 npm run test:quick:browser` with the normal local Worker. To limit the browser run to one group, pass its slugs to `node arcade/quick/browser.mjs`. Test collection links and search with `BASE=http://127.0.0.1:8930 node arcade/qa/discovery.mjs`.

Use the local capture preview described above with `BASE=http://127.0.0.1:8927 node arcade/quick/portfolio.mjs` and optional game slugs. Inputs are recorded in `arcade/quick/scenes.json` as keys, waits in milliseconds or field coordinates. The three gameplay frames and cover come from the running game. Check the frames visually before committing. Keep preview capture output separate from the public build.

## Arcade measurement

Settings and the inline notice work without interrupting play. The first-party daily counters are for improving the service only. Never use them to target ads or link them to other records. The Worker checks AUDIENCE_MARKETS at both policy lookup and intake. An empty list turns off automatic collection. Unknown locations, blocked storage, GPC, DNT and previous refusals cannot enable automatic collection. Review each market and provider terms before extending coverage.

Without a saved choice in an eligible market, the client sends only the catalog title, event type and active second deltas. The Worker infers a coarse device class and adds to a single row per UTC day, title and device. It stores no event log, country, browser code or run identifier for these totals. Time is reported about every 20 active seconds and on pause or close. The round stays in memory. Lost responses are never replayed. These counts can miss offline play or sudden closes. They cannot count unique people. Automatic and detailed reports are mutually exclusive per round.

### Detailed reports

The catalog generates the supported title IDs and versions. Only the production hosts accept play reports. Consent lasts 32 days, is optional and reversible under Settings. Automated browsers and QA builds do not report. A fresh random browser ID is unrelated to the save and transformed before storage. No player text, full URL, IP, score or user-agent is stored in the application tables. Cloudflare processes traffic independently to deliver the site. Keep the separate Web Analytics script off.

Each opted-in run has one row. Higher revisions replace earlier snapshots. A missing close stays unconfirmed. Only explicit exit or restart before the end counts as abandonment. Browser metrics cover consenting adults only. A refusal lasts until the preference is changed or cleared. A maximum of 100 unsent snapshots, one per run, can retry for up to 24 hours while the same consent is valid. Withdrawal discards pending reports. The first server receipt determines the UTC reporting date. Browser reports are self-reported and may be incomplete.

Settings → My play time or a game URL ending in `#activity` shows the local cumulative active time. It never uploads pre-consent history. Games with internal rounds can use GameContext.round to announce play, pause, end and reset without remounting the page. The public ranking releases game IDs only after ten distinct qualifying browsers over seven UTC dates. The private dashboard is maintained separately.

Apply worker/metrics/001.sql, 002.sql and 003.sql in order before binding a new database. To pause intake, set settings.value to 0 for the enabled key. The daily scheduled handler expires play rows and daily game totals after 35 UTC dates and aggregate traffic after 90. Provider recovery windows are separate. Verify with node tests/metrics.mjs and node arcade/qa/measurement.mjs after building. The latter intercepts the test origin and never writes to production.

### Search and referrals

The generator, browser and language worker share `arcade/metadata.mjs`. Collections can provide bilingual `searchNames` for page titles and set `footer` to expose a shortcut on the catalog. Keep the normal `names` short for mobile.

Run `npx wrangler d1 execute ats-arcade-live --remote --file worker/metrics/referrals.sql` for the last 30 UTC days of opted-in arrivals, first rolls and first starts by source. Each metric counts once per page load. Starts can happen without a roll. These are partial counts, not unique visitors or per-post attribution. Only the channels in `arcade/referrals.json` are accepted. A recognized `utm_source` takes priority over the referring host. Untagged visits from apps that omit the referrer cannot be attributed. No raw referrer, search string or URL is included in the discovery event.
