# Working checklist

- [x] Confirm origin/main and 49fed27. Inspect Worker, kit, catalog, QA and distribution.
- [x] Isolated QA harness for concurrent game development.
- [x] Integrate SDK and profile migration. Exercise legacy storage, settings, audio and navigation.
- [x] First public update. Validate and check deployed HTML, JS and artwork.
- [ ] Waves 2–4. Use a game folder REVIEW.md for six evidence-backed passes. Keep simulation tests separate from browser results.
- [ ] Independent review, rankings, extra iterations and live verification.

Resume with git status, docs/ARCADE.md and the game reviews. Use node arcade/qa/lab.mjs <folder> <port> for isolated development and npm run validate for a public release.
- [x] Wave 2 implementation and local Chromium regression. Check hosted output after push.
- [x] Verified second public release e39bba3, 19 of 19 matched.
- [x] Third wave integrated, reviewed five games, automated viewport / cache / lifecycle suite. Earlier migration regression fixed and verified.
- [x] Tested staging rooms with local Workers runtime. No live multiplayer binding. Reconfirm the account's cost limits before enabling network play on production.
