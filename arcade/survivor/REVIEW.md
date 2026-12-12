# Island Survivor

Three explorable islands with two bridges, 8 milestones, two tool upgrades, a fishing timing game and 3 optional supply caches. Catch within the narrow perfect window for double fish. On a second expedition the outer bite window shrinks. Stamina falls faster by night, costs apply to harvesting, and rest, catches and discoveries recharge it. Fatigue slows movement without blocking recovery. All milestones, inventory, resource cooldowns, location and expedition number persist.

## Tested passes

Subjective design grades in order — core, feel, controls, visuals, art, level design, environment, animation, effects, sound, music, UI, replay, progression, mobile, performance, stability. Dashes indicate unassessed categories.

1. Chromium 390 × 844 and 1366 × 768. Direct movement, gathering, pause, persistence and restart. An opening tap sometimes missed the rock and the next island was off-screen. 7/5/5/3/3/6/3/3/2/3/–/5/5/7/5/–/7
2. Tested three speed and reach settings, a tap-to-walk quest route and stick override. Found a route stopping beside a rock when pointing at a palm during step seven. Reduced stopping distance to 0.62. Three configuration runs reached the boat in 49–71 seconds. 8/8/8/3/3/7/3/4/2/3/–/6/5/7/7/–/8
3. Introduced stamina, night cost, perfect catches, repeat voyage timing and cache bonuses. Reduced fishing cooldown. Tested a further 288 quest starts, cache discovery and early vs perfect catches. 8/8/8/4/3/8/4/4/2/3/–/6/7/8/7/–/8
4. Replaced geometric markers with original explorer, palms, benches, jade veins, fish, sailboat, tent, plank bridges and detailed terrain. Screenshots showed the explorer readable on mobile and shoreline too uniform. 8/8/8/8/8/8/8/6/4/3/–/6/7/8/7/–/8
5. Added animated shores, dusk lighting, firelight, gulls, harvesting bursts, building growth, footsteps, wave ambience and reward sounds. Browser captures exposed a repeating grid of wave highlights and construction occluding the player. 8/8/8/8/8/8/8/8/8/7/–/7/7/8/7/–/8
6. Replaced the ocean shader with coast-relative color, improved night readability and nearby structure occlusion. Added quest hint, island names, step counter, bite feedback, larger action target and compact landscape style. Chromium and WebKit restarted from saved stone, gathered wood, lit a fire and exited. Final touch-up also fades the campfire when next to the player. 8/8/9/8/8/8/8/8/8/7/–/8/7/8/8/–/9
7. An expanded grid test found a navigation stall on the north shore of the first island. The old test accepted reaching the nearest tree even if the guide was still trying to cross the water. Separated departure islands before selecting bridge anchors, then required arrival at the actual selected target and an inactive guide. Passed 4,086 paths across the eight milestones with empty and full backpacks. 8/8/9/8/8/8/8/8/8/7/–/8/7/8/8/–/9

8. Replaced the mixed touch and X prompt with input-specific hints and named the palm, stone, jade and cache actions. Chromium and WebKit confirmed touch startup has no X, the gather button names stone and palm in context, and the saved-resource campfire path still completes. 8/8/9/8/8/8/8/8/8/7/–/9/7/8/9/–/9

Run npx tsx arcade/survivor/test.ts and node arcade/qa/lab.mjs survivor 8816, then node arcade/survivor/qa.mjs eight and WK=1 node arcade/survivor/qa.mjs eight. Automated completion took 57.3 seconds at default speed with 34 action presses, 47.1–67.2 seconds across settings. Run node arcade/survivor/poster.mjs for posed cover and three gameplay shots at milestones 3, 5 and 7 (24–26 draw calls). Outstanding hardware controls, sustained FPS and listening tests. The eight-step expedition is short and repeat voyages would benefit from more island layouts.
