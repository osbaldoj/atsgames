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

## Release 3 • 13 December 2026

The contrast fix 3f5ca47 matched 42/42 deployed pages. Five affected boards and the legacy browser flows passed public checks. This release adds eight two-player boards, with shared intersection and line drawing logic. The isolated development server routes to its single fixture, leaving the production lobby independent.

| Public route | Rule provenance | Local variant |
|---|---|---|
| go | [Argentine Go Association](https://www.go.org.ar/pagina?name=reglas) and [British Go Association](https://www.britgo.org/files/rules/rulesummary.pdf) | 9×9, no suicide or positional repeats, area scoring with 5.5 for Ivory. Play out captures before two passes. No dead group adjudication. |
| backgammon | [Backgammon Galore](https://www.bkgm.com/rules.html) | Numbered 24-point layout. Bar entry, maximum dice use, higher die priority, bearing off. Single round without doubling or wagers. |
| mill | [Nine Men's Morris](https://www.mastersofgames.com/rules/morris-rules.htm) | Flight at three, draw after 100 quiet slides |
| oware | [Abapa](https://oware.org/abapa.asp) | Feed an empty side, skip captures that would take all opposing seeds, divide remaining seeds by side on a cycle |
| halma | [Halma](https://kawu.com/halma/rules) | Compact 8×8 adaptation, six pieces, chained hops, anti-blocking finish |
| alquerque | [Rules survey](https://omerkel.github.io/Alquerque/doc/rules.html) | 5×5 graph, mandatory chained jumps, draw after 60 quiet turns |
| tafl | [Brandubh](https://afrochess.co.za/hnefatafl/brandubh/rules/) | 7×7 tafl, corner escape, weak king captured on two sides |
| fanorona | [ICGA](https://icga.org/icga/games/Fanorona/) | 9×5, mandatory capture, approach or withdrawal, optional continuation with direction and revisit restrictions, draw after 60 quiet turns |

Preliminary name review used the scope above. Queries grouped Go, Backgammon and Morris, Mancala, Oware and Halma, then Fanorona, Alquerque, Hnefatafl, Brandubh and the descriptive escape title, including Spanish equivalents. Indexed results included [M Mancala Games](https://trademarks.justia.com/884/58/m-mancala-88458622.html), [Mancala FS5](https://trademarks.justia.com/779/16/mancala-fs5-77916741.html), [Halma](https://trademarks.justia.com/999/12/halma-99912004.html) and [Chess Halma Extreme](https://trademarks.justia.com/793/10/chess-halma-79310004.html). Use Oware, the qualified traditional rules description Compact Halma and a descriptive tafl title. Results remain inconclusive for similar marks and other uses. The same original asset policy applies, including refreshed peg captures. No additional third-party material or dependencies.

The local simulation suite covered positional repeats, suicide, area, mill capture, jump chains, king escape, both Fanorona directions, 12 complete dice rounds including 183 doubles, and 16 complete Oware rounds. Tested moves, local replay after reload, undo and restart for each classic in English desktop Chromium and Spanish portrait WebKit. All 38 games exercised across seven sizes in both engines. Browser automation does not establish physical iPhone performance.

Local preflight passed the production build and site validation, 20 simulation suites, both browser matrices, guest migration, offline upgrade, 38 offline starts and six restarts per title. The root showed three picks and returned correctly after selection at 320, 375, 390 and 430 CSS pixels in both engines. In the local touch matrix, median tap to ready selector across the 25 classics was 89 ms in Chromium and 67 ms in WebKit. Network and device performance will vary.

## Numbers • 13 December 2026

The previous release d6fb538 verified 50/50 public pages. Numbers adds a separate collection, four games and an upgrade to the existing 9×9 grid. The 15 puzzle and the magic square now also appear under Numbers. All seven still appear under Classics. Entries in arcade/collections.json drive titles, descriptions, route generation, featured picks, the library, the sitemap and offline caching.

| Route | Rules consulted | ATS implementation |
|---|---|---|
| number-grid | [Number placement](https://mathworld.wolfram.com/Sudoku.html) | Existing 9×9 medium seed sequence preserved. Three clue densities, candidate notes, keyboard entry, undo and hints |
| mini-grid | [World Puzzle Federation, 6×6 boxes](https://worldpuzzle.org/wp-content/uploads/2026/09/2025ASC_U10U12U15U18_IBv3.pdf#page=17) | Six digits, regions two high and three wide |
| inequalities | [Inequality puzzle rules](https://www.sudoku-royale.com/resources/futoshiki-rules) | 5×5 Latin square with twelve adjacent comparisons and no box constraint |
| binary-grid | [Binary puzzle rules](https://www.binarypuzzle.com/rules.php) | 6×6, balanced lines, no triples or duplicate parallel lines. Tap to cycle, dots identify givens |
| sum-lines | [Target totals](https://kawu.com/sum-grid/rules) | 5×5 with reversible crossing, running subtotals, ten simultaneous targets |

The three digit grids are generated by seeded row, column and symbol permutations. A constrained search checks uniqueness during clue removal. Levels control how many entries are hidden and do not rate human solving techniques. Hints can repair an existing error or fill a cell. Binary and sums share a row-pattern search that checks column prefixes. The sum generator rejects ambiguous totals and has a bounded constructive fallback. All boards, graphics, code, labels, clues and text are original. The numbered covers and gallery shots come from local games. No new asset, music or code licenses.

The preliminary indexed search covered US, UK and EU game and software names, plus Spanish terms for Spain and Mexico. It included Number Grid, Greater or Smaller, Zeros and Ones, Row and Column Sums and their Spanish labels. Reviewed results included [EU filing 004332771](https://www.trademarkelite.com/europe/trademark/trademark-detail/004332771/SUDOKU) and [EU filing 018424506](https://www.trademarkelite.com/europe/trademark/trademark-detail/018424506/SUDOKU). Use descriptive titles with dimensions. The term sudoku is used as a rules description and search keyword. Results were inconclusive for other rights and territories. The release register's legal limitations still apply.

Local QA included 200 seeds for each combination of puzzle and level (2,200 boards), uniqueness and completion checks, and a saved 9×9 reference from before the refactor. The first undo could revert the difficulty. Setup now defines the initial replay checkpoint, so undo and reload both preserve it. Run node --import tsx arcade/classics/numbers-browser.mjs to test this, the legacy recovery, keyboard notes and hint reversal, five small-to-desktop layouts, the winning move of each puzzle from a replayed position, and restart. Use BASE to select the host. Browser checks use Chromium and WebKit emulation.

For a full 9×9 session run node --import tsx arcade/classics/offline-grid.mjs. In an isolated Chromium mobile profile this downloads the game, goes offline, opens Numbers, selects Hard and enters the solution through the digit buttons. A midgame reload must preserve the move count and level. The victory must clear the saved run and allow a new board. The local candidate passed with 53 entries. The 42-title offline test passed in three equal groups with six restarts per game.

## Catalog, Sudoku modes and card controls • 13 December 2026

Previous production revision ac3d071. The public catalog has 41 titles including 28 Classics and six Numbers. Both Sudoku sizes use the number-grid listing. The last optional field in a classic row holds search aliases, localized subtitles and mode metadata. Child modes keep their game modules, score, move histories, event IDs and original links. The build merges downloads and excludes child routes from the sitemap. The mini-grid page points to the parent canonical and selects ?mode=6x6 without adding a navigation entry. Either prior download qualifies for an upgrade. Favorites, recent games and new challenge credit treat both as one title.

Names reflect the variants in the tables above. [Timbiriche](https://es.wiktionary.org/wiki/timbiriche) retains Puntos y cajas and Cuadritos for search. Hnefatafl is the compact 7×7 escape variant. [Nikoli](https://www.nikoli.co.jp/en/puzzles/sudoku/) reports a Japanese trademark for Sudoku. Japan requests and Japanese language requests use Number Place in generated HTML, metadata and listings. Other Spanish and English pages use Sudoku. The country check uses only Cloudflare's request context. No analytics or identifier is added. A saved offline copy can retain the naming of its last installation region until the next update. The search and legal limitations above still apply.

Card assists supply candidate taps to a bounded search on isolated board copies. Every proposed step must pass the original rules and end in a win. The Finish button never draws or recycles stock. Spider joins whole runs, Pyramid clears exposed cards, Golf follows adjacent ranks, and the other four move cards directly to foundations. Search stops after 240 candidate attempts and can omit complex wins. Actual moves still follow normal commit, replay, undo and victory handling. Pausing stops automatic play. Reduced motion skips card flights.

Run npm run test:simulations for seven card endings and blocked positions. With BASE pointing to the server, run node arcade/classics/cards-browser.mjs for the legal Klondike replay, pause and victory, and node arcade/classics/names-browser.mjs for both languages, old URLs, mode switching and saves. The optional CUT_ORIGIN flag is only for a local test server with a test-offline endpoint that cuts the origin. The remote offline check uses Chromium. Set GALLERY_ONLY=1 for gallery recapture without replacing covers.
