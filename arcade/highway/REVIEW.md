# Highway Outlaws · Rush expansion

Use node arcade/qa/lab.mjs highway 8811, then node arcade/highway/verify.mjs highway 6 and node arcade/highway/tour.mjs after. Seed 1701. Captures, clips and before/after captures under test-results stay out of the distribution.

Assessment order throughout the driving reviews follows the brief (core, feel, controls, visuals, art, design, detail, animation, VFX, SFX, music, UX, replay, progression, mobile, performance, stability). Subjective internal scores. Audio reflects implemented cues, hardware mix still unverified.

1. Added garage, three cars, five paints, distance unlocks, overtakes and speed bonus. Chromium touch, keyboard, nitro, pause, restart, menu passed and 120 Rapier contacts passed. Cosmetics originally changed without handling differences. 8 7 8 7 8 6 6 7 6 6 7 7 7 7 8 8 8
2. Vehicle-specific spring tuning, brake and boost buffering. Compared 0.58 and 1.70 grip at 0.467 and 0.350 seconds to 95% lane. Selected 0.92–1.1 for 0.383–0.400 seconds and lower peak lateral speeds. WebKit passed the drive. 8 8 8 7 8 6 6 7 6 6 7 7 8 7 8 8 8
3. Five sectors with different traffic density, works rate and moving coin trails. Canyon opens with works, marina offers refilling, city demands tighter navigation, summit mixes cones with the tunnel, midnight raises visibility contrast. Mean 2,598 m versus 567 m idle over 30 seeds, zero stuck recoveries. Recorded 1,031 m scripted tour across the five zones. 8 8 8 8 8 8 7 7 6 6 7 7 8 7 8 8 8
4. Reviewed all districts. Floating skyline, tunnel over sea, indistinct night, large bare windows and empty verge identified. Lowered skyline, moved tunnel, added stars, lamps, antennae, planted footpaths, detailed bridge and towers. Compared before-0 through before-4 and after-0 through after-4 in test-results. 8 8 8 8 9 8 8 7 6 6 7 7 8 7 8 8 8
5. Tire smoke and instanced skid marks, night beams, red brake glow, noise under engine, pickups and nitro. Chromium and WebKit input tests passed. The headlight pool was too obvious during the day. 8 8 8 8 9 8 8 8 8 8 7 7 8 7 8 8 8
6. Dimmed day beams, separated barrier fragments, disabled unavailable car cycling, hid hints behind garage, protected repeated coin saves and added periodic checkpoints. Chromium and WebKit passed seven viewport checks and 42-frame desktop samples at 60 FPS. Long 600 s simulation and 120 contacts repeated. Worst recovery 0.433 s. No device claims. 8 8 8 8 9 8 8 8 8 8 7 8 8 8 8 8 9

Pending physical device, gamepad and sound mix checks. Reinforce new district-specific maneuvers in future. Score is below aspirational 8.5 threshold.

### Pass 7 · Garage progression

Found that the initial garage lineup remained frozen until restarting. Reaching a vehicle threshold now saves and unlocks it during the same drive. The garage shows the next model, record, remaining meters, and a progress meter. The driving icon lights up when a car becomes available, and the finish summary lists new cars.

Chromium and WebKit passed the input, pause and restart regression. With the Highway lab on port 8811, node arcade/highway/unlocks.mjs drove seed 1701 across 360 and 1,000 meters, selected Corsa and Bison in the same race and confirmed Bison after reloading. Portrait and landscape frames in test-results show both stages and the fully unlocked state. Assessment 8 8 8 8 9 8 8 8 8 8 7 9 8 9 8 8 9.
