# Cozy Farm

An ongoing riverside smallholding with a short first harvest. The progression goal is the flower cart. Orders and production continue after it opens.

## Iterations

1. **First harvest.** Three plots begin with ripe wheat. Free seeds and a guaranteed first delivery avoid a debt or purchase gate.
2. **Economy.** A single action tends every eligible plot. Watering gives an immediate growth boost and doubles the remaining growth rate. Surplus sales reserve current order items.
3. **Production.** Hens use grain, and bread requires eggs and wheat. Jobs take ingredients at the start and complete once, including while the game is closed. A water wheel handles irrigation later on.
4. **Readability.** A warm orthographic scene puts fenced beds in front of the barn, with moving river highlights and shaded crops. Portrait and short landscape get different camera offsets and action placements. Framing was adjusted after inspecting the barn roof.
5. **Feedback.** Seed changes, delivery and harvest use distinct chord patterns. Pooled particles show planting, watering and harvest. Market flowers rotate every three orders until the player chooses the palette. The sky and barn light shift over a 220-second cycle.
6. **Persistence.** An expansion could replace an active order. The order tier now stays fixed until delivery and survives reload. Timers reject backwards clock changes and cap elapsed time at four hours. Returning players skip the initial wheat tutorial.

## Verification

- Run `node --import tsx arcade/farm/test.ts`. The simulation buys all six upgrades using harvested goods, checks order protection, egg and bread completion, offline growth, malformed data and backwards time.
- The local production bundle passed `arcade/qa/matrix.mjs` with `ONLY=cozy-farm` under a same-origin CSP, ten viewport sizes per engine. Chromium measured 60 FPS and 18.5 ms p95 frame time. WebKit measured 60 FPS and 19 ms. Audio was present and suspended on pause. No clipped controls or console errors. These are short desktop browser runs with emulated touch.
- A separate 390 × 844 touch replay in Chromium and WebKit harvested a single plot, grouped the remainder, delivered, changed seeds, watered, reloaded, sold surplus before the second delivery and bought the first expansion with 22 coins remaining.
- Physical phones, controller hardware and long-term retention remain unverified. The seasonal treatment currently changes flowers, with no weather simulation.

## Media

Run `node arcade/qa/lab.mjs farm 8839` and then `node arcade/farm/capture.mjs` from the repository root with ffmpeg available on PATH or via FFMPEG. The isolated browser loads representative mid- and late-game saves. The cover hides controls. The screenshots and muted clip use live gameplay. The 9 × 12 contact sheet in `arcade-results/farm/demo.jpg` shows every frame of the clip.
