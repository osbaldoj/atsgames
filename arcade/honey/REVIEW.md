# Honey Dash

Arcade portrait flight. Hand-painted geometric canvas layers, 60 Hz flight simulation, 8 motifs with capped vertical joins, 5 environments. Tap for a small burst. Hold for sustained lift. Fly through a blossom for a comet bonus. Honey is banked on death. Unlocks at 12 and 42.

## Six tested passes

Subjective grades in order — core, feel, controls, visuals, art, level design, environment, animation, effects, sound, music, UI, replay, progression, mobile, performance, stability. Dashes indicate unassessed categories. These are design judgments, not user research.

1. Core loop, three lives, moving gates and drops. Chromium touch, keyboard, pause, restart, resize. The opening tap lifted only 4.07 units and the silhouettes lacked clarity. 7/5/5/3/3/6/2/4/2/4/–/4/5/4/6/–/7
2. Tested three steering configurations. Added a minimum pulse. Compared 285 and 210 lift, favoring a shorter 33-unit hop for more precise low gates. Chromium repeated the loop. 7/8/8/3/3/6/2/4/2/4/–/4/6/4/7/–/7
3. Extended segments, area-specific pacing and secret splits. Simulated transitions including pulses. The slower 21-frame pilot misses more gates than the 8-frame pilot. Browser replay verified. 8/8/8/3/3/8/3/4/3/4/–/4/7/6/7/–/8
4. Replaced plain bars with berry thorns and a wobbling bee. Reviewed 390 × 844 and 1366 × 768 captures. Upper hive was still empty. 8/8/8/8/9/8/7/8/5/4/–/7/8/7/8/–/8
5. Added moving honey drips, pollen trail, splashes and pitch-matched plucks layered over filtered noise. Chromium screenshots show trail following the actual tap. Audio executed without errors, listening unverified. 8/8/8/9/9/8/8/9/8/7/–/7/8/7/8/–/8
6. Added outfit selection, saved wallet, secret cue, labeled nectar meter, fixed the missing obstacle between alternate corridors and perspective of the split. Chromium loss and restart plus WebKit interaction; inspected five environments and a composed poster. Pilot cleared 2,448 gates across 24 seeds with no damage; sampled coverage does not prove every seed. 8/8/9/9/9/8/8/9/8/7/–/8/8/8/8/–/9

Run npx tsx arcade/honey/test.ts and node arcade/qa/lab.mjs honey 8812, then END=1 node arcade/honey/qa.mjs and WK=1 node arcade/honey/qa.mjs. Poster and real gameplay captures use node arcade/honey/poster.mjs. Pending physical touch, sustained FPS, hardware controller and subjective audio review. Repeated motif variety and a larger wardrobe are further opportunities.
