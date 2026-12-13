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

## Release 2 • 13 December 2026

Release 1 shipped at 5167191. Its 31 public pages matched. Both browser clients tested each game, including controls, resume, undo, restart, the independent home, tabs, return and two complete games. Both legacy racing runs passed. The same WebKit test that failed with screenshot injection passed after removing screenshot collection from that engine.

| Public route | Rule provenance | Local variant |
|---|---|---|
| spider | [Spider](https://www.politaire.com/help/spider) | One suit, two decks, ten columns |
| cells | [FreeCell](https://politaire.com/help/freecell) | Four reserves, capacity-limited group moves |
| pyramid | [Pyramid](https://solitaire.me/guides/pyramid-rules/) | Single pass, exposed pairs totaling 13, lone kings |
| card-run | [Golf](https://www.politaire.com/help/golf) | Seven columns, adjacent ranks, Q–K allowed, no wrap |
| yukon | [Yukon](https://politaire.com/help/yukon) | Unordered tails, kings in gaps |
| forty | [Forty Thieves](https://www.politaire.com/help/fortythieves) | One pass, same suit, single card moves |
| number-grid | [Number placement](https://mathworld.wolfram.com/Sudoku.html) | Seeded row and column permutations, remove only when the solution stays unique |
| pegs | [Peg solitaire](https://mathworld.wolfram.com/PegSolitaire.html) | English cross, any last hole |
| dots | [Dots and boxes](https://mathworld.wolfram.com/DotsandBoxes.html) | Nine squares, extra turns |
| pairs | [Concentration](https://nordiccardgames.com/game/concentration) | Eight shape pairs, seeded layout |
| magic-square | [Magic square](https://mathworld.wolfram.com/MagicSquare.html) | 1 to 9 with row, column and diagonal totals |

Indexed searches covered the conventional card names, descriptive substitute labels, puzzles and pair games in US/UK/EU and Spanish-language results for Spain and Mexico. Hits for [FreeCell Solitaire](https://trademarks.justia.com/871/32/freecell-87132268.html), [Memory](https://trademarks.justia.com/722/44/memory-72244660.html) and [Sudoku](https://www.trademarkelite.com/europe/trademark/trademark-detail/004332771/SUDOKU) informed the descriptive labels. [Magic Square 76645026](https://trademarks.justia.com/766/45/magic-square-76645026.html) concerns lottery products and is listed as abandoned. The puzzle uses the mathematical term. Group searches are inconclusive for other rights. All games follow the original-art and rules-only policy above. Shuffled patience deals can be unwinnable. The number and sliding puzzles have solution checks.

Local tests included 40 seeded single-solution boards solved to completion, 40 pair layouts and square permutations, a search yielding 31 legal peg jumps, nine claimed boxes and card-specific dealing, capture, reserve, goal and sequence rules. The four-cell board originally inherited grid styling from its slug. Scoped that selector to numbered grids and rechecked the full interface. All eleven additions passed desktop and emulated mobile move, reload, undo and restart checks in the 30-game build. Automated WebKit and Chromium viewport and sound passes cover seven sizes each.

### Visual correction

526ba5a passed the public page (42/42), game interaction and legacy smoke checks. The new grid selector inadvertently raised specificity, obscuring number tiles in the 15 puzzle and overriding backgrounds elsewhere. Scoped with :where instead. Added computed-style assertions for numbered tiles, marks and reserve layout. Rechecked captures, undo/restart and reload on five games, legacy navigation and the two-tab update. No changes to titles, rules or asset provenance.
