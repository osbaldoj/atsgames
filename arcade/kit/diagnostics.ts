import type { Game } from "./core";
export function monitor() {
  let elapsed = 0,
    frames = 0;
  const panel = document.createElement("output"),
    samples: number[] = [];
  panel.id = "instrument";
  document.body.append(panel);
  return (game: Game, dt: number, dpr: number) => {
    if (!panel.isConnected) return;
    samples.push(1000 * dt);
    elapsed += dt;
    if (++frames < 30) return;
    const snap = game.snapshot() as
      | { calls?: number; geometries?: number }
      | undefined;
    samples.sort((a, b) => a - b);
    panel.textContent = [
      (frames / elapsed).toFixed(1) + " fps",
      "p95 " + samples[Math.floor(frames * 0.95)].toFixed(1) + " ms",
      dpr.toFixed(2) + "×",
      snap?.calls != null ? snap.calls + " draws" : "",
      snap?.geometries != null ? snap.geometries + " geometries" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    frames = elapsed = samples.length = 0;
  };
}
