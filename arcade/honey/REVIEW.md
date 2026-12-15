# Honey Dash

## 2.3 · Thorn feedback

- The flight model remains authoritative. A comet can pass through a stem without spending a shield. The next collision spends the shield before any hearts. The browser replay tests this exact sequence with sound muted.
- The warning points to the nearer opening and uses the bee's radius and the alternate passage rules. It describes current alignment, not a prediction of player input. It disappears on a safe line, during invulnerability, or once the gate passes.
- Feedback in `feedback.ts` prioritizes impacts over pickups on the flight clock. The canvas keeps the burst at the point of contact and the badge beside the bee. Reduced motion retains the static symbols and outcome. Returning to the menu discards transient effects.
- Verify with `npx tsx arcade/honey/test.ts` and the browser command below. The additional captures cover warning, comet, shield, impact, last heart and defeat.

## 2.2 · Strawberry Skies

- The campaign chapters in `worlds.ts` are independent of difficulty zones and save slots. Endless play changes scenery every eight gates without changing its seed. All chapters share the strawberry interface.
- `sprites.ts` draws a native pixel grid once per frame variant. The wardrobe reuses the flight sprites. `media.ts` loads three local landscapes and Jersey 10 by the Soft Type Project Authors (SIL OFL 1.1, license bundled in media.ts). Importing files keeps them in the offline dependency graph.
- Generate art and the optional video with `FFMPEG=/path/to/ffmpeg node arcade/honey/poster.mjs`. Test the built campaign with `BASE=http://localhost:8944 node --import tsx arcade/honey/browser.mjs`.

## 2.1 · Firefly nights

- Routes with an independent starting point use `entry`. Night flights start at 11. Fireflies track the centre of moving gates. A chain awards a single shield. The shared Aurora outfit uses the total star count.
- `storage.ts` keeps one bounded simulation snapshot per route and one each for endless, daily and friend play. Challenges require matching seeds. The original seed is kept separately from the current generator state. Save on gate crossing, pause and page hide. A completed flight banks its honey once. A restart clears only the selected slot.
- `panel.ts` links the Arcade pause and result screens to the flight menu. Choose a route or an outfit before resuming. Fly with Space, touch, mouse or gamepad A. Y opens the route grid and X cycles outfits.
- Test restoration across all routes with `npx tsx arcade/honey/test.ts`. The browser suite also checks the full campaign in Chromium and WebKit and the first touch after a cached stylesheet.

## 2.0 · Hive routes

One-button flight in portrait and landscape. The launch screen opens on the selected route. Hold to climb, release to fall and tap for a short lift. Change routes with the arrows and cycle available outfits with X before takeoff. The wardrobe and route map also support pointer selection. Daily runs and friend invitations use the seeded endless course.

- `routes.ts` contains the ordered route definitions, geometry, bilingual objectives, scoring parameters, cosmetics and unlock checks. Keep identifiers stable when adding routes. The costs are thresholds, never deductions.
- `sim.ts` advances at 60 Hz. Sway shifts the entire opening, pulse varies its size. At forks a blue shield absorbs one impact and a pink flower activates the comet. Protection does not stack beyond one saved shield. A full trio is awarded at the gate crossing. After the last gate the bee glides to the hive automatically.
- `game.ts` owns input, sound and results. `hud.ts` presents the goal, progress, cues and controls. `art.ts` draws the course and uses the simulation's geometry.
- The selected route is the checkpoint. A retry starts at that route’s first gate. Finishing unlocks the next route. The best single attempt earns up to three stars for arrival, the objective and all hearts. Scores are separate per route. The existing best, honey, skin and petals keys remain in use for the endless record and shared wardrobe.
- Run `npx tsx arcade/honey/test.ts` for simulation checks. Run `BASE=http://127.0.0.1:8944 node --import tsx arcade/honey/browser.mjs` against a local Worker for both languages and both browser engines. The pilot uses lift and release inputs. Local ratings require the existing 001 and 002 metrics schemas.
- Run `node arcade/honey/poster.mjs` to regenerate the cover and gameplay gallery. Set FFMPEG to the local executable to include the silent catalogue preview.

## 1.0 · Original design

Arcade portrait flight. Hand-painted geometric canvas layers, 60 Hz flight simulation, 8 motifs with capped vertical joins, 5 environments. Tap for a small burst. Hold for sustained lift. Fly through a blossom for a comet bonus. Honey is banked on death. Unlocks at 12 and 42.

## 1.0 · Six tested passes

Subjective grades in order — core, feel, controls, visuals, art, level design, environment, animation, effects, sound, music, UI, replay, progression, mobile, performance, stability. Dashes indicate unassessed categories. These are design judgments, not user research.

1. Core loop, three lives, moving gates and drops. Chromium touch, keyboard, pause, restart, resize. The opening tap lifted only 4.07 units and the silhouettes lacked clarity. 7/5/5/3/3/6/2/4/2/4/–/4/5/4/6/–/7
2. Tested three steering configurations. Added a minimum pulse. Compared 285 and 210 lift, favoring a shorter 33-unit hop for more precise low gates. Chromium repeated the loop. 7/8/8/3/3/6/2/4/2/4/–/4/6/4/7/–/7
3. Extended segments, area-specific pacing and secret splits. Simulated transitions including pulses. The slower 21-frame pilot misses more gates than the 8-frame pilot. Browser replay verified. 8/8/8/3/3/8/3/4/3/4/–/4/7/6/7/–/8
4. Replaced plain bars with berry thorns and a wobbling bee. Reviewed 390 × 844 and 1366 × 768 captures. Upper hive was still empty. 8/8/8/8/9/8/7/8/5/4/–/7/8/7/8/–/8
5. Added moving honey drips, pollen trail, splashes and pitch-matched plucks layered over filtered noise. Chromium screenshots show trail following the actual tap. Audio executed without errors, listening unverified. 8/8/8/9/9/8/8/9/8/7/–/7/8/7/8/–/8
6. Added outfit selection, saved wallet, secret cue, labeled nectar meter, fixed the missing obstacle between alternate corridors and perspective of the split. Chromium loss and restart plus WebKit interaction; inspected five environments and a composed poster. Pilot cleared 2,448 gates across 24 seeds with no damage; sampled coverage does not prove every seed. 8/8/9/9/9/8/8/9/8/7/–/8/8/8/8/–/9

Run npx tsx arcade/honey/test.ts and node arcade/qa/lab.mjs honey 8812, then END=1 node arcade/honey/qa.mjs and WK=1 node arcade/honey/qa.mjs. Poster and real gameplay captures use node arcade/honey/poster.mjs. Pending physical touch, sustained FPS, hardware controller and subjective audio review. Repeated motif variety and a larger wardrobe are further opportunities.
