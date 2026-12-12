# Skate Rush

Four original courses, each built from an authored order of nine reusable obstacle and ramp sequences. Three goals per course with saved personal bests. Tap or hold Jump for different heights, tap Flip while airborne and hold Grind coming down on a rail. A late Grind press before landing gives a clean bonus. Drag sideways, use the left stick or left and right keys to adjust momentum. Three tour goals earn a gold deck, six a crown, and completing all twelve changes the jewel.

## Tested passes

Subjective design grades in order — core, feel, controls, visuals, art, level design, environment, animation, effects, sound, music, UI, replay, progression, mobile, performance, stability. Dashes indicate unassessed categories.

1. Chromium character choice, jump, trick, pause, resize and restart. Replaced an inline outfit style blocked by the content security policy. The first rider silhouette was tiny and the course brief. 7/6/6/3/3/5/2/3/2/3/–/5/6/4/6/–/7
2. Tested three combinations of gravity, jump, speed and landing tolerance. The floatiest missed all high-line stars. Selected gravity 18.8, jump 7.4 and speed 8.65. Added analog and drag speed adjustment, edge-timed clean landings and camera compensation. 8/8/8/3/3/6/2/4/3/3/–/5/6/4/7/–/8
3. Added linked rails, double jumps over separate obstacles, ramp-to-box combinations, 12 course goals and persistent records. Scripted runs increased from 20–25 to 35–48 seconds. The pilot holding Grind missed clean landing goals. 8/8/8/3/3/8/2/4/3/3/–/6/8/8/7/–/8
4. Replaced the placeholder with a jointed skater, articulated deck, layered sunset park, metro trains, sea and rooftop silhouettes. Inspected 390 × 844 and 1366 × 768 frames. Palms were too angular and the sky empty. 8/8/8/8/9/8/8/8/4/3/–/6/8/8/8/–/8
5. Added birds, curved palms, directional signs, checkered finish, spark pool, speed trails and roll, scrape, landing and crash layers. Captured four in-engine runs. The first poster placed the helmet too close to the top. 8/8/8/9/9/8/9/8/8/7/–/6/8/8/8/–/8
6. Improved cover framing, input prompts, progress, speed, remaining distance, 844 × 390 HUD, and directional selection. Chromium and WebKit entered a trick, scored, restarted, retained clothing and switched routes. Tested 36 timing-offset runs, all finished. A second pilot hit all 12 goals. A late flip lost one heart. 8/8/9/9/9/8/9/8/8/7/–/8/8/8/8/–/9
7. Replaced duplicate pre-run location with tour progress and earned deck and helmet details. Added combo strip, landing cue, damage blink, reduced-motion fallback and stick-down grinding. Repeated the full simulation and browser regression. 8/8/9/9/9/8/9/8/9/7/–/8/8/8/8/–/9

8. Flagship timing pass. Cones and crates get a warning chevron tied to approach time. The rider bends before the takeoff window and the matching button lights up. The predicted contact point takes gravity and upcoming ramps or rails into account. Green marks the clean input window, red warns of an unfinished spin. Four cue-following pilots retained all hearts and earned 22, 24, 27 and 34 clean contacts. The isolated Spanish render test captured the jump prompt, landing target and +85 result at 844 × 390 using node arcade/skate/timing.mjs. Repeated Chromium and WebKit checks. The forecast recalculates on each descent frame and assumes constant forward speed between updates. 9/9/9/9/9/8/9/9/9/7/–/9/8/8/9/–/9

Run npx tsx arcade/skate/test.ts and node arcade/qa/lab.mjs skate 8817, then node arcade/skate/qa.mjs eight and WK=1 node arcade/skate/qa.mjs eight. Use node arcade/skate/poster.mjs for HUD-free in-engine captures. Physical devices, hardware controller, long frame-time sampling and subjective audio mix are pending. More variety in obstacle art and additional trick inputs would improve repeated tours.
