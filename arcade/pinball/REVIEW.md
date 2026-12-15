# Pinball 2.1 · Supernova and Eclipse

Supernova keeps three starting balls and the A/B/C multiplier. Complete the bank to light both side diamonds. Hitting either adds a second live ball. Return one with a rising flipper to arm the gold target. Collecting it changes sides and requires another return. The first jackpot per game adds one life.

Eclipse starts its clock on release. The star rotates between bumpers to award bonus points. When the final unprotected ball drains, play resumes automatically with a time penalty. Both tables share their collision geometry and jackpot route. Only Supernova grants an extra ball and supports seeded duels.

## System

- `menu.ts` owns table selection, instructions and confirmation. `storage.ts` validates a separate checkpoint per table. Restore a fresh Play instance so the contact callback stays bound to the correct state. A friend challenge runs without touching either checkpoint.

- `table.ts` defines board geometry, launch range, timing and awards. `physics.ts` advances moving flippers, rails, kickers, gates and ball pairs in substeps.
- `rules.ts` owns progress, charged shots, seeded variation, combos, save windows and drains. One early rescue is available per life. Losing the first of two live balls ends multiball without consuming a life.
- `view.ts` caches painted scenery through the host and draws dynamic inserts, chrome balls and trails separately. `game.ts` binds the arcade shell, independent touch pointers, keyboard and controller triggers, preserving the existing best score and game ID.
- On desktop, hold Space to charge or tap for a quick launch. During play, Space nudges. Use left/right or A/D for the bats. Hold to catch, release to let the ball roll and flip again to shoot. Controller triggers also hold the bats.

## Checks

- `node --import tsx arcade/pinball/test.ts` runs the launch sweep, cradle tests and a two-return multiball replay. `npm run validate` includes the shared Quick Play deterministic replays.
- On the local production build with the worker and local metrics tables, set BASE to its origin. Run `node arcade/pinball/browser.mjs`, `node arcade/quick/browser.mjs pinball`, `OFFLINE=1 node arcade/quick/browser.mjs pinball` and `ONLY=pinball npm run test:mobile`.
- To refresh the screenshots, run `ATS_QA=1 npm run preview:build`, serve dist-preview on loopback and set BASE to that origin for `node arcade/pinball/capture.mjs`. The capture uses a seeded run and the browser clock. MOVIE=1 produces Spanish frames at 20 fps. Do not upload the preview site.
