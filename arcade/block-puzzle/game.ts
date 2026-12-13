import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import { Round, dirs, dx, dy, clamp, type Touch } from "../quick/model";
import { box, colors, type Pen } from "../quick/art";
export async function create(ctx: GameContext) {
  return mount(ctx, new Play(ctx.seed, ctx.t, colors[1]));
}
export class Play extends Round {
  grid = new Grid(8, 8);
  rack = [2, 1, 3];
  slot = 0;
  x = 3;
  y = 3;
  drag = false;
  fromRack = false;
  chain = 0;
  lines = 0;
  controls: [string, string][] = [
    ["secondary", this.t("Next", "Otra")],
    ["boost", this.t("Place", "Colocar")],
  ];
  hint = this.t(
    "Drag a piece or select one and tap the grid. Fill rows or columns.",
    "Arrastra o elige una pieza y toca el tablero. Llena filas o columnas.",
  );
  status = this.t("Lines ", "Líneas ") + "0";
  get shape() {
    return shapes[this.rack[this.slot]];
  }
  choose(i: number) {
    if (this.rack[i] >= 0) {
      this.slot = i;
      this.x = clamp(this.x, 0, 8 - span(this.shape));
      this.y = clamp(this.y, 0, 8 - span(this.shape, 1));
    }
  }
  place() {
    if (!this.grid.fits(this.shape, this.x, this.y)) return;
    this.active = true;
    this.grid.stamp(this.shape, this.x, this.y, 1 + (this.rack[this.slot] % 7));
    const n = this.grid.clear(false);
    this.lines += n;
    this.chain = n ? this.chain + 1 : 0;
    this.hit(
      this.shape.length * 5 + n * n * 80 * this.chain,
      54 + 36 * this.x,
      32 + 36 * this.y,
    );
    this.rack[this.slot] = -1;
    if (this.rack.every((i) => i < 0))
      this.rack = this.rack.map(() => this.pick(shapes.length));
    this.choose(this.rack.findIndex((i) => i >= 0));
    this.status =
      this.t("Lines ", "Líneas ") +
      this.lines +
      (this.chain ? " · ×" + this.chain : "");
    if (
      !this.rack.some(
        (k) =>
          k >= 0 &&
          this.grid.cells.some(
            (v, i) => !v && this.grid.fits(shapes[k], i % 8, Math.floor(i / 8)),
          ),
      )
    )
      this.end();
  }
  key(a: string) {
    const d = dirs.indexOf(a);
    if (d >= 0) {
      this.x = clamp(this.x + dx[d], 0, 8 - span(this.shape));
      this.y = clamp(this.y + dy[d], 0, 8 - span(this.shape, 1));
    }
    if (a === "secondary") {
      for (let n = 1; n <= 3; n++) {
        const i = (this.slot + n) % 3;
        if (this.rack[i] >= 0) {
          this.choose(i);
          break;
        }
      }
    }
    if (a === "boost" || a === "ok") this.place();
  }
  pointer(type: Touch, x: number, y: number) {
    if (type === "cancel") {
      this.drag = false;
      return;
    }
    if (type === "start") {
      this.fromRack = y > 307;
      if (this.fromRack) {
        const i = clamp(Math.floor(x / 120), 0, 2);
        if (this.rack[i] < 0) return;
        this.choose(i);
      }
      this.drag = true;
    }
    if (!this.drag && type !== "hover") return;
    if (y < 307) {
      this.x = clamp(
        Math.floor((x - 36) / 36) -
          (this.fromRack && this.drag ? Math.floor(span(this.shape) / 2) : 0),
        0,
        8 - span(this.shape),
      );
      this.y = clamp(
        Math.floor((y - 14) / 36) -
          (this.fromRack && this.drag
            ? Math.floor(span(this.shape, 1) / 2)
            : 0),
        0,
        8 - span(this.shape, 1),
      );
    }
    if (type === "end") {
      if (x >= 36 && x <= 324 && y >= 14 && y < 302) this.place();
      this.drag = false;
    }
  }
  paint(c: Pen) {
    this.grid.draw(c, 36, 14, 36);
    c.globalAlpha = 0.62;
    piece(
      c,
      this.shape,
      36 + this.x * 36,
      14 + this.y * 36,
      36,
      this.grid.fits(this.shape, this.x, this.y)
        ? colors[this.rack[this.slot] % 7]
        : "#fc335a",
    );
    c.globalAlpha = 1;
    this.rack.forEach((k, i) => {
      if (k < 0) return;
      const p = shapes[k];
      box(
        c,
        7 + 120 * i,
        318,
        106,
        82,
        12,
        this.slot === i ? "#48576e" : "#1e283a",
      );
      piece(
        c,
        p,
        60 + 120 * i - span(p) * 11,
        359 - span(p, 1) * 11,
        22,
        colors[k % 7],
      );
    });
  }
  snapshot() {
    return { rack: this.rack, cells: this.grid.cells, lines: this.lines };
  }
}
import { Grid, piece, shapes, span } from "../quick/shapes";
