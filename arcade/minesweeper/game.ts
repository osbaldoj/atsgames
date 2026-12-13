import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import { Round, dirs, dx, dy, clamp, type Touch } from "../quick/model";
import { box, label, colors, tile, jewel, type Pen } from "../quick/art";
export async function create(ctx: GameContext) {
  return mount(ctx, new Play(ctx.seed, ctx.t, colors[2]));
}
export class Play extends Round {
  size = 9;
  count = 10;
  cursor = 40;
  flag = false;
  grid: number[] = Array(81).fill(0);
  open = new Set<number>();
  flags = new Set<number>();
  pressed = -1;
  hold = 0;
  controls: [string, string][] = [
    ["boost", this.t("Dig", "Abrir")],
    ["secondary", this.t("Flag", "Bandera")],
  ];
  hint = this.t(
    "Tap to dig. Hold or right-click to flag.",
    "Toca para abrir. Mantén pulsado o usa clic derecho para marcar.",
  );
  status = "⚑ 10";
  near(p: number) {
    return [-10, -9, -8, -1, 1, 8, 9, 10]
      .map((i) => i + p)
      .filter((i) => i >= 0 && i < 81 && Math.abs((i % 9) - (p % 9)) <= 1);
  }
  plant(p: number) {
    const avoid = [p, ...this.near(p)],
      free = this.grid.flatMap((_, i) => (avoid.includes(i) ? [] : [i]));
    for (let n = 0; n < this.count; n++)
      this.grid[free.splice(this.pick(free.length), 1)[0]] = -1;
    this.grid = this.grid.map((v, i) =>
      v < 0 ? v : this.near(i).filter((j) => this.grid[j] < 0).length,
    );
    this.active = true;
  }
  mark(p: number) {
    if (this.open.has(p)) return;
    if (this.flags.has(p)) this.flags.delete(p);
    else if (this.flags.size < this.count) this.flags.add(p);
    this.sound(320);
  }
  dig(p: number) {
    if (this.flags.has(p)) return;
    if (!this.active) this.plant(p);
    const before = this.open.size,
      queue = [p];
    if (
      this.open.has(p) &&
      this.near(p).filter((i) => this.flags.has(i)).length === this.grid[p]
    )
      queue.push(...this.near(p));
    while (queue.length) {
      const i = queue.pop()!;
      if (this.open.has(i) || this.flags.has(i)) continue;
      if (this.grid[i] < 0) {
        this.end();
        this.status = this.t("Mine!", "¡Mina!");
        return;
      }
      this.open.add(i);
      if (!this.grid[i]) queue.push(...this.near(i));
    }
    const gain = (this.open.size - before) * 10;
    if (gain) this.hit(gain, 28 + (p % 9) * 38, 52 + 38 * Math.floor(p / 9));
    if (this.open.size === 81 - this.count) {
      this.score += Math.max(0, 500 - Math.floor(this.time) * 3);
      this.status = this.t("Cleared", "Despejado");
      this.end(true);
    }
  }
  key(a: string) {
    const d = dirs.indexOf(a);
    if (d >= 0)
      this.cursor =
        clamp((this.cursor % 9) + dx[d], 0, 8) +
        9 * clamp(Math.floor(this.cursor / 9) + dy[d], 0, 8);
    if (a === "secondary") {
      this.flag = !this.flag;
      this.controls[1][1] = (this.flag ? "✓ " : "") + this.t("Flag", "Bandera");
    }
    if (a === "boost" || a === "ok")
      this.flag ? this.mark(this.cursor) : this.dig(this.cursor);
  }
  pointer(type: Touch, x: number, y: number) {
    const i = Math.floor((x - 9) / 38) + Math.floor((y - 33) / 38) * 9;
    if (type === "cancel" || x < 9 || x >= 351 || y < 33 || y >= 375) {
      this.pressed = -1;
      return;
    }
    this.cursor = i;
    if (type === "alt") this.mark(i);
    if (type === "start") {
      this.pressed = i;
      this.hold = 0;
    }
    if (type === "end") {
      if (i === this.pressed) this.key("boost");
      this.pressed = -1;
    }
  }
  step(dt: number) {
    this.status =
      "⚑ " +
      (this.count - this.flags.size) +
      "   ·   " +
      Math.floor(this.time) +
      " s";
    if (this.pressed >= 0 && (this.hold += dt) > 0.44) {
      this.mark(this.pressed);
      this.pressed = -1;
    }
  }
  paint(c: Pen) {
    this.grid.forEach((v, i) => {
      const x = 28 + (i % 9) * 38,
        y = 52 + 38 * Math.floor(i / 9);
      if (this.open.has(i)) {
        box(c, x - 18, y - 18, 36, 36, 5, "#19273d");
        if (v) label(c, x, y, v, 21, colors[(v + 1) % 7]);
      } else if (this.over && v < 0) jewel(c, x, y, 12, colors[5]);
      else {
        tile(
          c,
          x - 17,
          y - 17,
          34,
          34,
          this.cursor === i ? "#acdfff" : "#52749b",
        );
        if (this.flags.has(i)) label(c, x, y, "⚑", 23, "#ffe460");
      }
    });
  }
  snapshot() {
    return {
      revealed: this.open.size,
      flags: this.flags.size,
      cursor: this.cursor,
    };
  }
}
