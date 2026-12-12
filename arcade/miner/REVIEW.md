# Space Miner

Order is core, feel, controls, visuals, art, levels, environment, animation, effects, sound, music, interface, replay, progression, mobile, performance, stability. Scores are development opinions. Performance and audio still need a physical review.

1. Piloted the first ship in Chromium, cut, sold six units for 48 cr, improved hold and restarted. Cut distance allowed overlap. Initial station was a simple cylinder. 7 6 7 5 5 5 4 5 3 5 6 6 5 6 7 8 8
2. Compared brake constants 4, 6, 10 and 14. Coast fell from about 1.4 to 0.4 units in open flight. Chose 10 plus yaw damping, camera lead and hull clearance. Rechecked pointer release and purchase. The automated path now stops against rock, so it measures contact too. 7 8 8 5 5 5 5 7 4 5 6 6 6 7 8 8 8
3. Staggered deposits to clear overlapping paths. Introduced three belts with drifting hazards and timed faster cutting. A pilot cleared 32 seeds per sector, 1,267 units in 731 simulated seconds. The second belt shifts the safety radius, the third rewards boost timing. 8 8 8 6 6 8 6 7 4 5 6 7 7 8 8 8 8
4. Compared routesphone with artphone. Added solar arrays, cockpit profiles, distinct spiked storms, nebula and faceted crystal surfaces. Reviewed mobile takeoff and wide cut. Hard to see the beam. 8 8 8 8 8 8 8 7 6 5 6 7 7 8 8 8 8
5. Added a 96-instance particle pool, cyan wake, collision jolt respecting reduced motion, stereo crack and docking arpeggio. Chromium polishcut shows the pulsing beam. 28 calls after docking. Opening prompt persisted too long. 8 8 8 8 8 8 8 8 8 7 7 7 7 8 8 8 8
6. Fixed long prompt, missing return bearing, unclear cargo value, unlabeled upgrade tiers, incorrect keyboard copy and missing controller cycling. Added hidden relays with one-time rewards and tests over 39 seeds. Cached HUD text. Repeated the 96 flights and test purchase, reload, pause and restart in Chromium, 27 calls after docking. Inspected finalcut and the posed cover. Additional sector variety and independent music instrumentation would improve long play. 8 8 8 8 8 8 8 8 8 8 7 8 8 8 8 8 9

Run npx tsx arcade/miner/test.ts. With the miner lab on 8813 run node arcade/miner/review.mjs final for screenshots and a video under arcade-results/miner. Recreate the composed in-engine cover with node arcade/miner/poster.mjs.

## Additional review

7. The first route still depended on understanding an unlabeled stick and the rocks looked interchangeable. Added directional chevrons, a drag-up instruction, gold nuggets, varied cyan crystal clusters and suspended ringed rare deposits. Compared corephone, polishcut, clarityphone and claritycut in Chromium. The starter cut and deposit worked again, with 26 draw calls at the dock. The jump from the first sale to an upgrade remained hard to judge. 8 8 8 8 8 8 8 8 8 8 7 8 8 8 9 8 9
8. Show expected sale value and shortfall, mark the dock action, show progress and describe the upgrade effect. Added keyboard-specific guidance. A fresh six-unit load paid 48 credits, leaving seven to the upgrade. Verified another trip, purchase and persistence after reload. Reran 96 sector flights and 39 relay saves. Compared finalcut and finalshot3 with the earlier run, 25 calls on return. The repeated return trip still needs a longer human playtest. 8 8 9 8 8 8 8 8 8 8 7 9 8 8 9 8 9
