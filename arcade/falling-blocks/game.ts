import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import { Round, type Touch } from "../quick/model";
import { label, colors, type Pen } from "../quick/art";
export async function create(ctx: GameContext) {
  return mount(ctx, new Play(ctx.seed, ctx.t, colors[4]));
}
export class Play extends Round {
  grid = new Grid(9, 15);
  piece = shapes[2];
  x = 3;
  y = 0;
  color = 1;
  next = this.pick(8);
  lines = 0;
  wait = 0;
  repeat = 0;
  controls: [string, string][] = [
    ["left", "←"],
    ["up", "↻"],
    ["right", "→"],
    ["down", "↓"],
    ["boost", "⇊"],
  ];
  hint = this.t(
    "Rotate with ↑ or tap. Space drops. Clear whole rows.",
    "Gira con ↑ o toca. Espacio para soltar. Completa filas.",
  );
  status = this.t("Rows ", "Filas ") + "0";
  land() {
    this.grid.stamp(this.piece, this.x, this.y, this.color);
    const n = this.grid.clear(true);
    this.lines += n;
    this.status = this.t("Rows ", "Filas ") + this.lines;
    this.hit(5 + n * n * 100, 40 + 24 * this.x, 40 + 24 * this.y);
    this.piece = shapes[this.next];
    this.color = 1 + (this.next % 7);
    this.next = this.pick(8);
    this.y = 0;
    this.x = Math.floor((9 - span(this.piece)) / 2);
    if (!this.grid.fits(this.piece, this.x, 0)) this.end();
  }
  move(d: number) {
    if (this.grid.fits(this.piece, this.x + d, this.y)) this.x += d;
  }
  fall() {
    if (this.grid.fits(this.piece, this.x, this.y + 1)) this.y++;
    else this.land();
    this.wait = 0;
  }
  key(a: string) {
    this.active = true;
    if (a === "up" || a === "secondary") {
      const next = rotate(this.piece);
      for (const offset of [0, 1, -1, 2, -2])
        if (this.grid.fits(next, this.x + offset, this.y)) {
          this.piece = next;
          this.x += offset;
          this.sound(330);
          break;
        }
    }
    if (a === "left" || a === "right") {
      this.move(a === "left" ? -1 : 1);
      this.repeat = 0.19;
    }
    if (a === "down") this.fall();
    if (a === "boost" || a === "ok") {
      this.y = this.bottom();
      this.land();
      this.wait = 0;
    }
  }
  bottom() {
    let y = this.y;
    while (this.grid.fits(this.piece, this.x, y + 1)) y++;
    return y;
  }
  pointer(type: Touch) {
    if (type === "start") this.key("up");
  }
  step(dt: number, h: number, v: number) {
    if (!this.active) return;
    if (h && (this.repeat -= dt) <= 0) {
      this.move(h);
      this.repeat = 0.095;
    }
    if (
      (this.wait += dt) >
      (v > 0 ? 0.055 : Math.max(0.15, 0.84 - this.lines * 0.026))
    )
      this.fall();
  }
  paint(c: Pen) {
    this.grid.draw(c, 24, 24, 24);
    c.globalAlpha = 0.35;
    piece(
      c,
      this.piece,
      24 + 24 * this.x,
      24 + 24 * this.bottom(),
      24,
      "#c6d5ff",
    );
    c.globalAlpha = 1;
    piece(
      c,
      this.piece,
      24 + 24 * this.x,
      24 + 24 * this.y,
      24,
      colors[this.color - 1],
    );
    label(c, 299, 45, this.t("NEXT", "SIGUE"), 13, this.accent);
    const p = shapes[this.next];
    piece(c, p, 299 - span(p) * 10, 70, 20, colors[this.next % 7]);
    label(c, 298, 315, "×" + (1 + Math.floor(this.lines / 4)), 25);
    label(c, 298, 342, this.t("LEVEL", "NIVEL"), 12, this.accent);
  }
  snapshot() {
    return { x: this.x, y: this.y, lines: this.lines, cells: this.grid.cells };
  }
}
import { Grid, piece, shapes, rotate, span } from "../quick/shapes";
