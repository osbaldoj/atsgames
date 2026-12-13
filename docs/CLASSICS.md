# ATS Arcade • Classics release register

## Scope and evidence

Each row is a local, independent implementation of a traditional ruleset. The links identify rules consulted, without incorporating the linked implementations, art, prose, puzzles or music. The starting policy review included the [US Copyright Office games note](https://www.copyright.gov/register/tx-games.html) and [Tetris Holding v. Xio](https://www.govinfo.gov/app/details/USCOURTS-njd-3_09-cv-06115/USCOURTS-njd-3_09-cv-06115-0). Review gameplay presentation separately from rules. No licensed commercial identity, betting, payments or remote game service.

This is an initial indexed web search of names in English and Spanish for game software and entertainment, with US, UK, EU, Spain and Mexico queries. It is not legal clearance, an exhaustive register or trade dress search, a status determination, or a check of every market. Generic and descriptive labels are used under ATS Arcade, without brand logos. See the [USPTO search guidance](https://www.uspto.gov/trademarks/search/federal-trademark-searching). Recheck exact marks, similar sounds and related goods in launch territories with counsel before store distribution or standalone branding.

All releases use original TypeScript, hand-authored CSS shapes and SVG paths, standard text glyphs, seeded deals or constructed positions, native browser buttons and existing ATS audio synthesis. Existing Space Grotesk and Barlow Condensed license files ship with the catalog. No new font, library, artwork pack or audio recordings. Each cover is a staged capture of the actual game with chrome hidden in an isolated preview. The gallery consists of three game frames. Capture scripts never weaken the deployed CSP.

## Release 1 • 13 December 2026

| Public route | Rule provenance | Local variant |
|---|---|---|
| chess | [FIDE articles 3–5 and 9](https://handbook.fide.com/chapter/e012023) | Local pass and play, four promotion choices, automatic threefold and fifty-move draws. Detects common insufficient material cases. No clocks, arbiters or complete dead-position search. |
| solitaire | [Klondike](https://www.politaire.com/help/klondike) | Draw one, unlimited recycling, one standard deck, seven columns |
| draughts | [English rules](https://wcdf.net/rules/rules_of_checkers_english.pdf) | Ivory starts, mandatory jumps, crown ends turn, 80 quiet king plies draw |
| fifteen | [15 puzzle](https://mathworld.wolfram.com/15Puzzle.html) | Reverse legal slides, no puzzle files |
| three-in-row | [Three in a row](https://mathworld.wolfram.com/Tic-Tac-Toe.html) | Two local players |
| hanoi | [Towers of Hanoi](https://mathworld.wolfram.com/TowerofHanoi.html) | Four rings, move to right post |

Name screen covered chess / ajedrez, English draughts / damas, classic solitaire / solitario, Klondike, sliding fifteen, tic tac toe / tres en raya and towers of Hanoi. Indexed hits include [Tic Tac Toe](https://trademarks.justia.com/764/83/tic-tac-toe-76483846.html), [Klondike](https://trademarks.justia.com/860/48/klondike-86048865.html) and [A&A Chess](https://www.trademarkelite.com/uk/trademark/trademark-detail/UK00004294611/A-A-CHESS). Avoid those branded forms. Spanish-language group searches were inconclusive. Use descriptive game and rule names only.

## Operation

The root and /games/classics/ render collections. Detail routes alone offer Play and a per-game offline download. Catalog rows in arcade/classics/catalog.json specify slug, category, bilingual names and descriptions, local player count and optional engine. The build emits one entry per route with deduplicated shared dependencies. UI and help are generated locally. A versioned move log per game replays committed moves from the initial seed. Restart clears that game's run. Undo retains up to 80 actions in memory. Local browser storage limits apply. The existing guest profile still owns best scores, recent games and settings.

Run ATS_QA=1 ATS_CAPTURE=1 npm run preview:build on a local preview, then node arcade/classics/capture.mjs followed by the selected IDs. Only the preview build may skip missing captures. Use npm run validate, npm run test:simulations, npm run test:games, npm run test:mobile, npm run test:catalog, npm run test:upgrade and node arcade/classics/browser.mjs against the normal Worker on 8792. Pass BASE for the public browser checks. Save the public receipt with scripts/verify_public.py. Keep dist unchanged during offline tests. No iPhone hardware or assistive technology certification.

### Release 1 test notes

The previous baseline was 28534cb. The new landing opens three different games from the first view and keeps the full Highway route. Local tests covered opening and returning, search and categories, a seeded legacy favorite and score, two-tab PWA upgrade, play/reload/undo/restart, and seven viewports per engine. A blocked castling test setup initially left a pawn shielding the target square. The corrected position rejects castling through an attack. Opening enumeration yielded 197,281 leaf nodes at depth four. Also checked mate, stalemate, en passant, underpromotion, repetition, forced chained jumps, line and draw, optimal Hanoi, 100 reversible slides and shuffles, Klondike recycling and foundations. Fixed a clipped card toolbar on 768px-high screens. WebKit screenshot injection itself emitted a CSP error on an idle catalog. Run WebKit without screenshot injection and use Chromium for visual evidence. Keep CSP unchanged.
