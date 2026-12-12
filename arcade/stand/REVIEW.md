# Last Stand

Arcade survival with 5 mages, 6 spells, 20 upgrade types, 3 stages and 3 guardians. First three mages start unlocked, Halo and Aster require 25 and 90 cumulative shards. Time pauses during upgrade selection.

## Tested passes

Subjective design grades in order — core, feel, controls, visuals, art, level design, environment, animation, effects, sound, music, UI, replay, progression, mobile, performance, stability. Dashes indicate unassessed categories.

1. Chromium start, hero selection, movement, pause, resize, exit. Five pilots died between 77 and 113 seconds. Contact damage and enemy pressure needed work. 7/6/6/5/5/4/4/5/3/4/–/5/7/6/6/–/7
2. Tested 3 speed, friction and invulnerability combinations. 7.5 speed let fast pilots outrun the bosses indefinitely. Kept 6.35 and friction 16 for the grove. Reduced contact damage and repeated the browser loop. 7/8/8/5/5/5/4/5/3/4/–/5/7/6/7/–/7
3. Improved guardian pursuit, map modifiers, split enemies, hazard pacing, XP curve and gem attraction. Early trials triggered 36–54 interruptions in 180 seconds. Raised XP targets and retested. All five circular pilots won. 8/8/8/5/5/8/6/6/5/5/–/5/8/8/7/–/8
4. Replaced checker tiles with instanced mushroom patches and crystals. Inspected 390 × 844 and 1366 × 768. Enlarged eyes and added gold crown silhouettes for bosses. 8/8/8/8/8/8/8/7/6/5/–/6/8/8/7/–/8
5. Added orbiting wisps, ring telegraphs, particles and layered audio. Limited the pickup cue rate. Reviewed three live simulation captures. Terrain looked good but opening scene lacked action. 8/8/8/8/8/8/8/8/8/7/–/6/8/8/7/–/8
6. Added introductory swarm, player ring, XP meter, clock and objective tracker. Added a brief lock against accidental selection and keyboard feedback. Chromium and WebKit verified touch menu, movement, pause, restart, exit. 8/8/8/8/8/8/8/8/8/7/–/8/8/8/8/–/9

7. Added a thumb demonstration and live radial feedback, keyboard and pad hints, a closer view on short landscape screens and bright wing silhouettes over hexagonal elite markers. Checked actual drag, visible thumb, displacement and release, then 844 × 390, Chromium and WebKit. 8/8/9/8/8/8/8/8/8/7/–/9/8/8/9/–/9
8. Automatic spell ranks on alternate levels after the opening choices. Nine short-lived green runes reward breaking the circular route with healing, shields and points. Guardian countdowns start eight seconds before each encounter. Five circular pilots won with 13–14 drafts, down from 23–25. Five rune pilots won with all nine pickups, 15–16 drafts, 1,440 warning frames each. Three Spanish 844 × 390 gameplay captures checked at 13.2, 43.1 and 50.2 seconds with node arcade/stand/beacon.mjs. 9/8/9/8/8/9/8/8/8/7/–/9/9/9/9/–/9

Run npx tsx arcade/stand/test.ts. Before pass 8, five moving pilots defeated all guardians in 184–185 seconds, with 24–26 levels and peaks of 31–39 foes. Five idle pilots died after 30–49 seconds. This is a scripted trajectory, not a human difficulty study. Run node arcade/qa/lab.mjs stand 8815, then node arcade/stand/qa.mjs eight and WK=1 node arcade/stand/qa.mjs eight. Run node arcade/stand/poster.mjs to re-render the posed cast cover and three in-engine gameplay captures (20–24 draw calls at capture). Outstanding physical device, hardware gamepad, FPS soak and listening tests. Additional terrain variety would help extend repeated runs.
