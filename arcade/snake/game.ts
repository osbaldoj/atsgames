import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import { Round, dirs, dx, dy, buttons } from "../quick/model";
import {
  box,
  line,
  dot,
  colors,
  tile,
  jewel,
  halo,
  ring,
  type Pen,
} from "../quick/art";
export async function create(ctx: GameContext) {
  const run = new Play(ctx.seed, ctx.t, colors[0]);
  run.locked = !!ctx.variant;
  if (run.locked) run.controls = buttons;
  else {
    if (ctx.restart && run.modes[ctx.saved.mode]) run.mode = ctx.saved.mode;
    run.remember = (mode) => ctx.save({ mode });
  }
  run.describe();
  const game = mount(ctx, run);
  game.canChallenge = () => run.mode === 0;
  return game;
}
export class Play extends Round {
  locked = false;
  remember = (mode: number) => {};
  swipe = true;
  controls = buttons;
  hint = this.t(
    "Swipe or use arrows to turn. Eat the glowing fruit.",
    "Desliza o usa las flechas. Come la fruta brillante.",
  );
  body = [143, 142, 141, 140, 139];
  food = 148;
  dir = 0;
  queue: number[] = [];
  timer = 0;
  mode = 0;
  portal = [52, 236];
  modes = [
    this.t("Classic", "Clásico"),
    this.t("Wrap", "Infinito"),
    this.t("Maze", "Laberinto"),
    "Blitz",
    this.t("Cosmic", "Cósmico"),
  ];
  walls() {
    return this.mode === 2 ? maze : empty;
  }
  constructor(seed: number, t: GameContext["t"], color: string) {
    super(seed, t, color);
    this.controls = [...buttons, ["secondary", "↻"]];
    this.describe();
  }
  describe() {
    this.status =
      this.modes[this.mode] +
      " · " +
      (this.mode === 3
        ? Math.ceil(60 - this.time) + " s"
        : this.body.length + " ◆");
  }
  key(a: string) {
    if (!this.locked && !this.active && a === "secondary") {
      this.mode = (this.mode + 1) % this.modes.length;
      this.describe();
      this.sound(450);
      return;
    }
    const d = dirs.indexOf(a),
      prev = this.queue.at(-1) ?? this.dir;
    if ((d < 0 && a !== "boost" && a !== "ok") || d === (prev + 2) % 4) return;
    if (!this.active) this.remember(this.mode);
    this.controls = buttons;
    this.active = true;
    if (d >= 0 && d !== prev && this.queue.length < 2) this.queue.push(d);
  }
  step(dt: number) {
    if (!this.active) {
      this.hint = this.locked
        ? this.t(
            "Swipe or use arrows to start",
            "Desliza o usa las flechas para empezar",
          )
        : this.t(
            "↻ Mode · Swipe or use arrows to start",
            "↻ Modo · Desliza o usa las flechas para empezar",
          );
      return;
    }
    this.hint =
      this.mode === 4
        ? this.t(
            "Dive through the violet portals.",
            "Atraviesa los portales violetas.",
          )
        : this.t(
            "Collect fruit. Avoid your tail.",
            "Come fruta. Evita tu cola.",
          );
    this.describe();
    if (this.mode === 3 && this.time >= 60) {
      this.end(true);
      return;
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer += Math.max(
      0.081,
      (this.mode === 3 ? 0.146 : 0.207) - this.score * 0.00028,
    );
    this.dir = this.queue.shift() ?? this.dir;
    const h = this.body[0],
      x = (h % 17) + dx[this.dir],
      y = Math.floor(h / 17) + dy[this.dir];
    if (this.mode !== 1 && (x < 0 || x >= 17 || y < 0 || y >= 17)) {
      this.end();
      return;
    }
    let p = ((x + 17) % 17) + 17 * ((y + 17) % 17);
    if (this.mode === 4 && this.portal.includes(p))
      p = this.portal[1 - this.portal.indexOf(p)];
    if (p !== this.food) this.body.pop();
    if (this.body.includes(p) || this.walls().has(p)) {
      this.end();
      return;
    }
    this.body.unshift(p);
    if (p === this.food) {
      this.hit(10, 20 + 20 * (p % 17), 44 + 20 * Math.floor(p / 17));
      const free = Array.from({ length: 289 }, (_, i) => i).filter(
        (i) =>
          !this.body.includes(i) &&
          !this.walls().has(i) &&
          !(this.mode === 4 && this.portal.includes(i)),
      );
      if (!free.length) {
        this.end(true);
        return;
      }
      this.food = free[this.pick(free.length)];
    }
  }
  paint(c: Pen) {
    box(c, 8, 32, 344, 344, 9, this.over ? "#ee567b" : this.accent + "66");
    for (let i = 0; i < 289; i++) {
      const x = 20 + (i % 17) * 20,
        y = 44 + 20 * Math.floor(i / 17);
      box(c, x - 10, y - 10, 20, 20, 0, i % 2 ? "#101f2a" : "#132532");
      if (this.walls().has(i)) tile(c, x - 9, y - 9, 18, 18, colors[2]);
      if (this.mode === 4 && this.portal.includes(i)) {
        halo(c, x, y, 20, colors[4]);
        ring(c, x, y, 8, "#fff", 2);
      }
      if (this.food === i) {
        halo(c, x, y, 24, "#ff654e90");
        jewel(c, x, y, 9, colors[1]);
        line(c, x + 1, y - 7, x + 6, y - 11, this.accent, 3);
      }
    }
    this.body.forEach((p, i) => {
      const x = 20 + (p % 17) * 20,
        y = 44 + 20 * Math.floor(p / 17);
      box(c, x - 9, y - 9, 18, 18, i ? 5 : 8, i ? this.accent : "#beffce");
      if (!i)
        for (const s of [-1, 1])
          dot(
            c,
            x + dx[this.dir] * 4 + s * dy[this.dir] * 4,
            y + dy[this.dir] * 4 + s * dx[this.dir] * 4,
            2.2,
            "#101e26",
          );
    });
  }
  snapshot() {
    return { body: this.body, food: this.food, mode: this.mode };
  }
}
const empty = new Set<number>(),
  maze = new Set([
    72, 73, 74, 75, 79, 80, 81, 82, 206, 207, 208, 209, 213, 214, 215, 216,
  ]);
