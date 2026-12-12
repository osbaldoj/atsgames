import { Ride, type Prop } from "./sim";
import { Pen, ink, cream } from "./pen";
import { skater } from "./skater";
import { scenery } from "./scenery";
export class Street extends Pen {
  w = 0;
  h = 0;
  burst = Array.from({ length: 36 }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    t: -30,
    color: "",
  }));
  next = 0;
  event(g: Ride, i: number) {
    const n = i === 6 ? 22 : i === 0 ? 3 : i === 4 || i === 5 ? 9 : 13;
    for (let j = 0; j < n; j++) {
      const dot = this.burst[this.next++ % this.burst.length];
      dot.x = g.x;
      dot.y = g.y;
      dot.t = g.time;
      dot.color = i === 6 ? "#ff6543" : j % 3 ? "#ffdb3f" : cream;
      dot.vx = -3 + Math.cos(j * 2.623) * 6;
      dot.vy = 6 * Math.abs(Math.cos(j * 1.22));
    }
  }
  feedback(g: Ride, s: number, px: number, base: number) {
    const t = g.time;
    for (const d of this.burst) {
      const a = t - d.t;
      if (a < 0 || a > 0.46) continue;
      const x = px + s * (d.x - g.x + d.vx * a),
        y = base - s * (d.y + d.vy * a - 11 * a * a);
      this.stroke(
        d.color,
        (0.068 - 0.11 * a) * s,
        x,
        y,
        x + 0.19 * s,
        y + 0.068 * s,
      );
    }
    if (g.grind)
      for (let i = 0; i < 8; i++) {
        const a = (i * 0.125 + t * 5) % 1;
        this.stroke(
          i % 2 ? cream : "#ffbe28",
          0.044 * s,
          px - s * (a * 2 + 0.21),
          base - s * (g.y + Math.sin(i * 4) * a * 0.36),
          px - s * (a * 1.6 + 0.04),
          base - s * (g.y + Math.sin(i * 4) * a * 0.24),
        );
      }
    if (g.streak >= 3 || !g.on)
      for (let i = 0; i < 4; i++) {
        const a = (i * 0.25 + t * 3) % 1,
          y = base - (g.y + 0.29 + 0.39 * i) * s;
        this.stroke(
          "#fffde494",
          0.037 * s,
          px - s * (1.23 + a),
          y,
          px - s * (0.76 + a),
          y,
        );
      }
  }
  constructor(public canvas: HTMLCanvasElement) {
    super(canvas.getContext("2d")!);
  }
  resize(dpr: number) {
    const a = this.canvas;
    this.w = a.clientWidth;
    this.h = a.clientHeight;
    a.width = this.w * dpr;
    a.height = this.h * dpr;
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  prop(o: Prop, x: number, s: number, base: number, t: number) {
    const w = o.w * s,
      y = base - o.h * s,
      c = this.c;
    if (o.kind === "ramp") {
      this.poly("#e85846", x, base, x + w, y, x + w, base);
      for (let i = 0; i < 4; i++)
        this.poly(
          "#ffbc37",
          x + w * (0.38 + i * 0.17),
          base,
          x + w * (0.49 + i * 0.17),
          base,
          x + w * (0.6 + i * 0.12),
          base - (base - y) * 0.45,
        );
      this.stroke(ink, 0.09 * s, x, base, x + w, y, x + w, base);
      this.stroke(cream, 0.05 * s, x, base - 0.045 * s, x + w, y - 0.045 * s);
    } else if (o.kind === "high" || o.kind === "rail") {
      for (let i = 0; i < 5; i++)
        this.rect(ink, x + w * (0.05 + i * 0.22), y, s * 0.09, base - y);
      this.stroke(ink, s * 0.18, x, y + 0.09 * s, x + w, y + 0.09 * s);
      this.stroke(
        o.kind === "high" ? "#51ffec" : "#ffe04b",
        s * 0.09,
        x,
        y + 0.046 * s,
        x + w,
        y + 0.046 * s,
      );
    } else if (o.kind === "cone") {
      this.poly(
        ink,
        x - 0.08 * s,
        base,
        x + w * 0.5,
        y - 0.1 * s,
        x + w + 0.08 * s,
        base,
      );
      this.poly("#ff443e", x, base, x + w * 0.5, y, x + w, base);
      this.rect(cream, x + w * 0.25, y + s * 0.34, w * 0.5, s * 0.11);
      this.rect(ink, x - 0.12 * s, base - 0.095 * s, w + 0.24 * s, 0.1 * s);
    } else if (o.kind === "box") {
      this.rect(ink, x, y, w, base - y);
      this.rect(
        "#ea5c40",
        x + 0.05 * s,
        y + 0.05 * s,
        w - 0.1 * s,
        base - y - 0.11 * s,
      );
      this.rect(cream, x, y + s * 0.1, w, 0.086 * s);
      for (let i = 0; i < 3; i++)
        this.poly(
          ink,
          x + (0.29 + i * 0.4) * s,
          y + 0.3 * s,
          x + (0.5 + i * 0.4) * s,
          y + 0.3 * s,
          x + (0.34 + i * 0.4) * s,
          y + 0.68 * s,
          x + (0.14 + i * 0.4) * s,
          y + 0.68 * s,
        );
    } else {
      c.save();
      c.translate(x, y + 0.068 * s * Math.sin(8 * t));
      c.rotate(0.16 * Math.sin(t * 4));
      this.dot(ink, 0, 0, 0.396 * s);
      const a = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.17 * s : 0.33 * s;
        a.push(r * Math.sin(i * 0.628), -r * Math.cos(i * 0.628));
      }
      this.poly("#ffdc39", ...a);
      c.restore();
    }
  }
  draw(g: Ride, zoom = 1, reduce = false) {
    const c = this.c,
      w = this.w,
      h = this.h,
      s = Math.min(w / 10.75, h / 8.42) * zoom,
      base =
        h * (zoom > 1 ? 0.746 : 0.686) + Math.max(0, g.y - 1.75) * s * 0.73;
    const x = (u: number) => w * (zoom > 1 ? 0.6 : 0.249) + (u - g.x) * s;
    scenery(this, g, w, h, s, base);
    for (const o of g.track.items)
      if (x(o.x + o.w) > -s && x(o.x) < w + s && !g.used.has(o))
        this.prop(o, x(o.x), s, base, g.time);
    if (x(g.track.length) < w + s) {
      const finish = x(g.track.length);
      this.rect(ink, finish, base - 4.7 * s, s * 0.081, 4.7 * s);
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 4; j++)
          this.rect(
            (i + j) % 2 ? ink : cream,
            finish + i * 0.24 * s,
            base - (4.7 - j * 0.24) * s,
            0.244 * s,
            0.244 * s,
          );
    }
    if (!reduce) this.feedback(g, s, x(g.x), base);
    this.dot("#161128a0", x(g.x), base + 0.03 * s, 0.69 * s, 0.075 * s);
    if (g.streak >= 2 && g.chain > 0) {
      const left = x(g.x) - 0.66 * s,
        bottom = base + 0.34 * s;
      this.stroke(ink, 0.092 * s, left, bottom, left + 1.32 * s, bottom);
      this.stroke(
        "#ffcf49",
        0.067 * s,
        left,
        bottom,
        left + (1.32 * s * g.chain) / 2.2,
        bottom,
      );
    }
    if (zoom === 1 && g.time > 0) {
      const warning = g.approaching;
      if (warning) {
        const px = x(warning.o.x + warning.o.w * 0.5);
        const y = base - (warning.o.h + 0.62) * s;
        const col = warning.ready ? "#88ffdb" : "#ffcb42";
        this.dot(ink, px, y, 0.355 * s);
        this.stroke(
          col,
          0.079 * s,
          px - 0.18 * s,
          y + 0.058 * s,
          px,
          y - 0.121 * s,
          px + 0.18 * s,
          y + 0.058 * s,
        );
        this.stroke(col, 0.06 * s, px, y - 0.09 * s, px, y + 0.145 * s);
      }
      const mark = g.forecast;
      if (mark) {
        const px = x(mark.x),
          py = base - mark.height * s;
        const col = !mark.safe
          ? "#ff6b72"
          : mark.ready
            ? "#82ffcb"
            : mark.rail
              ? "#ffde74"
              : cream;
        this.dot(ink, px, py, 0.63 * s, 0.115 * s);
        this.dot(col, px, py, 0.56 * s, 0.062 * s);
        for (const sign of [-1, 1]) {
          const xx = px + sign * s * (0.27 + mark.seconds);
          this.stroke(
            ink,
            0.143 * s,
            xx - sign * s * 0.1,
            py - s * 0.37,
            xx,
            py - s * 0.28,
            xx + sign * s * 0.1,
            py - s * 0.37,
          );
          this.stroke(
            col,
            0.071 * s,
            xx - sign * s * 0.1,
            py - s * 0.37,
            xx,
            py - s * 0.28,
            xx + sign * s * 0.1,
            py - s * 0.37,
          );
        }
      }
    }
    c.save();
    c.translate(x(g.x), base - g.y * s);
    if (g.recover > 0 && !reduce && Math.floor(g.recover * 12) % 2 === 1)
      c.globalAlpha = 0.49;
    skater(this, g, s);
    c.restore();
  }
}
