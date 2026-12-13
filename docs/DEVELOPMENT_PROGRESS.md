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
