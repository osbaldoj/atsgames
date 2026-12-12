# Game design contracts

Each game owns a fixed 60 Hz simulation and draw routine. Shared UI provides pause, fullscreen, scoring, audio mixer, input device switches and local records. The optional relative stick supports one captured thumb while action buttons use other pointers. Keep play accessible before profile creation. A location change or restart must dispose resources.

The new releases use independent skill loops. Driving rewards narrow passes. Golf rewards precision. Honey rewards route planning. Drift rewards slip angle. Last Stand combines upgrades. Tower tests timing. Mining balances cargo risk with the journey home. Island Survivor rewards exploration. Kingdom rewards tactical timing. Skating rewards landings. Factory rewards balancing throughput. Kart rewards line choice and boosts.

## Content and progression

Highway Rush and Mini Golf Adventure are design briefs applied to Highway Outlaws and Voxel Golf. Preserving IDs keeps prior links and player records. Island Tycoon is the existing settlement builder. Island Survivor starts a separate expedition. See each arcade/<folder>/REVIEW.md for iteration evidence and tradeoffs.

The level curve, challenge periods, reward limits and migration live in kit/profile.ts. Gameplay simulation owns game-specific progress. The local guest profile stores cross-game activity. Challenge periods roll over in UTC. The featured order is independent from the release list. Sound patterns in kit/arrangements.ts share the master, music and effects controls. Production includes no analytics exporter. Development diagnostics can inspect events locally.
