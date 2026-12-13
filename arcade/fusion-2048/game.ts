import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import { Round, dirs, buttons } from "../quick/model";
import { box, label, colors, tile, type Pen } from "../quick/art";
export async function create(ctx: GameContext) {
  return mount(ctx, new Play(ctx.seed, ctx.t, colors[3]));
}
export class Play extends Round {
  controls = buttons;
  swipe = true;
  hint = this.t(
    "Swipe to merge. The central diamond doubles points.",
    "Desliza para fusionar. El rombo central duplica los puntos.",
  );
  grid = Array<number>(25).fill(0);
  pulse = 0;
  turns = 0;
  constructor(seed: number, t: GameContext["t"], color: string) {
    super(seed, t, color);
    this.spawn();
    this.spawn();
    this.spawn();
    this.describe();
  }
  spawn() {
    const free = this.grid.flatMap((v, i) => (v ? [] : [i]));
    if (free.length)
      this.grid[free[this.pick(free.length)]] = this.random() < 0.14 ? 4 : 2;
  }
  describe() {
    const top = Math.max(...this.grid);
    this.status = top >= 2048 ? "★ " + top : top + " / 2048";
  }
  key(a: string) {
    const d = dirs.indexOf(a);
    if (d < 0) return;
    const old = this.grid.slice();
    for (let lane = 0; lane < 5; lane++) {
      const ids = Array.from(
        { length: 5 },
        (_, i) =>
          [lane * 5 + 4 - i, (4 - i) * 5 + lane, lane * 5 + i, i * 5 + lane][d],
      );
      const values = ids.map((i) => old[i]).filter(Boolean);
      for (const i of ids) {
        let v = values.shift() || 0;
        if (v && v === values[0]) {
          v += values.shift()!;
          this.hit(
            v * (i === 12 ? 2 : 1),
            44 + (i % 5) * 68,
            68 + 68 * Math.floor(i / 5),
          );
        }
        this.grid[i] = v;
      }
    }
    if (old.every((v, i) => v === this.grid[i])) return;
    this.active = true;
    this.turns++;
    this.spawn();
    this.describe();
    this.pulse = 0.13;
    if (
      !this.grid.some(
        (v, i, g) => !v || (i % 5 !== 4 && g[i + 1] === v) || g[i + 5] === v,
      )
    )
      this.end(Math.max(...this.grid) >= 2048);
  }
  step(dt: number) {
    this.pulse = Math.max(0, this.pulse - dt);
  }
  paint(c: Pen) {
    this.grid.forEach((v, i) => {
      const x = 44 + (i % 5) * 68,
        y = 68 + 68 * Math.floor(i / 5),
        r = 31 - this.pulse * 16;
      if (v) {
        const hue = colors[(Math.log2(v) + 1) % colors.length];
        tile(c, x - r, y - r, 2 * r, 2 * r, hue, 10);
        label(c, x, y + 2, v, v < 100 ? 30 : v < 1000 ? 26 : 19, "#101729");
      } else box(c, x - 31, y - 31, 62, 62, 10, "#213048");
      if (i === 12) {
        c.strokeStyle = "#ffe384";
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(x - 33, y - 33, 66, 66, 12);
        c.stroke();
        label(
          c,
          x,
          y + (v ? -22 : 0),
          "◆",
          v ? 11 : 21,
          v ? "#111939" : this.accent,
        );
      }
    });
  }
  snapshot() {
    return { grid: this.grid, turns: this.turns };
  }
}
