import { Flight, center, opening, dropY } from "./sim";
import { FlightFeedback, cues, effects, impact, warningEdge } from "./feedback";
import { lanterns } from "./routes";
import { worlds, worldFor, type World } from "./worlds";
import { landscape } from "./media";
import { beeFrame, berry, sprig, icons, type Sprite } from "./sprites";

const plants = new Map(
  worlds.map((w) => [w, { stalk: sprig(w), thorn: berry(w) }]),
);
const tau = Math.PI * 2;
export class Apiary {
  readonly feedback = new FlightFeedback();
  motes = Array.from({ length: 44 }, () => ({
    x: 0,
    y: 0,
    life: 0,
    vx: 0,
    vy: 0,
    color: "",
  }));
  trail = new Float32Array(20);
  index = 0;
  reset() {
    this.feedback.reset();
    this.trail.fill(0);
    for (const m of this.motes) m.life = 0;
  }
  burst(y: number, color: string) {
    for (let k = 0; k < 12; k++) {
      const a = this.motes[this.index++ % this.motes.length],
        r = (k * tau) / 12;
      a.x = 0;
      a.y = y;
      a.life = 0.65;
      a.vx = 165 * Math.cos(r);
      a.vy = 165 * Math.sin(r) - 60;
      a.color = color;
    }
  }
  animate(dt: number, y: number) {
    this.trail.copyWithin(1, 0);
    this.trail[0] = y;
    for (const a of this.motes)
      if (a.life > 0) {
        a.life -= dt;
        a.vy += 380 * dt;
        a.x += (a.vx - 75) * dt;
        a.y += a.vy * dt;
      }
  }
  constructor(
    public c: CanvasRenderingContext2D,
    private reduced = false,
  ) {}

  private world: World = worlds[0];

  stamp(image: Sprite, x: number, y: number, scale: number) {
    const w = Math.round(image.width * scale),
      h = Math.round(image.height * scale);
    this.c.drawImage(image, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  }
  backdrop(run: Flight, w: number, h: number, time: number) {
    const c = this.c;
    c.imageSmoothingEnabled = false;
    this.world = worldFor(run.route?.id, run.passed);
    const img = landscape(this.world);
    if (img) {
      const width = Math.ceil((h * img.width) / img.height);
      const offset =
        ((Math.round((width - w) * 0.5 + run.x * 0.048) % (width * 2)) +
          width * 2) %
        (width * 2);
      for (let x = -offset, i = 0; x < w; x += width, i++) {
        if (x + width <= 0) continue;
        c.save();
        c.translate(x + (i % 2 ? width : 0), 0);
        if (i % 2) c.scale(-1, 1);
        c.drawImage(img, 0, 0, width, h);
        c.restore();
      }
    } else {
      c.fillStyle = this.world.id === "forest" ? "#244483" : "#ffc998";
      c.fillRect(0, 0, w, h);
    }
    const unit = Math.max(1, Math.round(h / 380));
    c.fillStyle = this.world.glint;
    for (let i = 0; i < 32; i++) {
      const x = Math.floor(
        ((i * 0.61803399 + 1 - (((run.x * ((i % 3) + 1) * 0.06) / w) % 1)) %
          1) *
          w,
      );
      const y = Math.floor(
        h * ((i * 0.3073 + 0.08) % 1) + Math.sin(time + i) * 8,
      );
      const flicker = Math.cos(2 * time + i * 7.4);
      c.globalAlpha = 0.56 + 0.39 * flicker;
      c.fillRect(x, y, unit, unit);
      if (flicker > 0.65) {
        c.fillRect(x - unit, y, unit * 3, unit);
        c.fillRect(x, y - 2 * unit, unit, unit * 5);
      }
    }
    c.globalAlpha = 1;
  }
  private thorn(
    x: number,
    y: number,
    dir: number,
    size: number,
    length: number,
  ) {
    const c = this.c,
      { stalk, thorn } = plants.get(this.world)!;
    const step = Math.ceil(84 * size);
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.scale(1, dir);
    for (let j = 0; j < length; j += step)
      c.drawImage(
        stalk,
        -Math.round(32 * size),
        j,
        2 * Math.round(32 * size),
        step + 1,
      );
    c.restore();
    this.stamp(thorn, x, y, 2.13 * size);
  }
  private halo(x: number, y: number, r: number, color: string, time: number) {
    const c = this.c;
    c.fillStyle = color;
    const n = Math.max(2, Math.round(r * 0.1));
    for (let i = 0; i < 18; i++) {
      const a = time * 0.55 + (i * tau) / 18;
      c.fillRect(
        Math.round(x + r * Math.cos(a) - n / 2),
        Math.round(y + r * Math.sin(a) - n / 2),
        n,
        n,
      );
    }
  }
  firefly(x: number, y: number, size: number, time: number) {
    this.halo(x, y, 32 * size, "#cdffca", time);
    this.stamp(icons.fly, x, y + Math.sin(time * 6) * 2 * size, 2 * size);
  }
  bee(
    x: number,
    y: number,
    time: number,
    size: number,
    skin: number,
    hurt = false,
  ) {
    const frame = Math.round(1 - Math.cos(time * 34));
    this.stamp(
      beeFrame(this.world, skin, frame, hurt),
      x,
      y - 8 * size,
      2.28 * size,
    );
  }
  draw(run: Flight, w: number, h: number, time: number, skin: number) {
    if (w < 1 || h < 120) return;
    const c = this.c,
      top = Math.max(0, (w < 760 ? (h > 510 ? 128 : 106) : 73) - h * 0.086),
      bottom = Math.max(0, (h > 510 ? (w < 760 ? 128 : 114) : 66) - h * 0.06),
      sy = Math.max(1, h - top - bottom) / 720,
      sx = w / 800,
      px = w * 0.26;
    const size = Math.min(1.42, sy, Math.max(0.82, w / 710));
    this.backdrop(run, w, h, time);
    c.save();
    c.translate(0, top);
    const home = px + (run.finishX - run.x) * sx;
    if (home < w + 140 * size)
      this.stamp(icons.hive, home, 360 * sy, 3.5 * size);
    for (const g of run.gates) {
      const gx = px + (g.x - run.x) * sx,
        y = center(g, run.time);
      if (gx < -80 || gx > w + 150) continue;
      for (const sign of [-1, 1]) {
        const half = opening(g, run.time);
        const edge = (y + sign * half) * sy;
        if (g.secret && Math.sign(g.secret - y) === sign) {
          const radius = g.shield ? half : 55;
          this.thorn(gx, (g.secret + sign * radius) * sy, sign, size, h);
          const a = (g.secret - sign * radius) * sy;
          c.fillStyle = "#542540";
          c.fillRect(
            gx - 16 * size,
            Math.min(a, edge),
            32 * size,
            Math.abs(a - edge),
          );

          const thorn = plants.get(this.world)!.thorn;
          this.stamp(thorn, gx, a, 1.5 * size);
          this.stamp(thorn, gx, edge, 1.5 * size);
          if (!g.passed) {
            const fy = g.secret * sy;
            this.halo(gx, fy, 29 * size, "#fff5ec", time);
            this.stamp(icons.bloom, gx, fy, 2.6 * size);
            if (g.shield)
              this.stamp(icons.shield, gx, g.shield * sy, 2.55 * size);
          }
        } else this.thorn(gx, edge, sign, size, h);
      }
      const danger = warningEdge(run, g);
      if (danger) {
        const alert = Math.max(1.25, size * 1.95);
        this.stamp(icons.hazard, gx, danger.edge * sy, alert);
      }
      if (g.pulse || g.sway) {
        for (const sign of [-1, 1]) {
          const edge = (y + sign * opening(g, run.time)) * sy;
          const dir = g.pulse ? -sign : sign;
          c.strokeStyle = "#ffe68e";
          c.lineWidth = 4 * size;
          for (const k of [0, 1]) {
            const v = edge + sign * (29 + k * 11) * size;
            c.beginPath();
            c.moveTo(gx - 9 * size, v);
            c.lineTo(gx, v + dir * 6 * size);
            c.lineTo(gx + 9 * size, v);
            c.stroke();
          }
        }
      }
      if (g.petal && !g.passed) {
        const py = (y + g.petal) * sy;
        const s = Math.min(size, sy);
        for (let i = 3; i > 0; i--) {
          c.fillStyle = "#fff5ff";
          c.fillRect(
            gx - i * 29 * sx,
            py - g.petal * sy * i * 0.16,
            4 * s,
            4 * s,
          );
        }
        this.stamp(icons.violet, gx, py, 2.3 * s);
      }
      for (const d of g.trail)
        if (!d.taken && !(g.passed && run.route)) {
          const x = px + (d.x - run.x) * sx,
            y = dropY(g, d, run.time) * sy + Math.sin(time * 3 + d.x) * 3;

          this.stamp(icons.coin, x, y, Math.min(2.18 * size, 3.45 * sx));
        }
    }
    for (const g of run.gates) {
      if (!g.light || g.passed) continue;
      const gx = px + (g.x - run.x) * sx;
      if (gx < w + 60)
        this.firefly(
          gx,
          (center(g, run.time) + g.light) * sy,
          size,
          time + g.index,
        );
    }
    const py = run.y * sy + (!run.active ? Math.sin(time * 3) * 7 : 0);

    for (let j = this.trail.length - 1; j > 0; j -= 3) {
      const r = Math.max(2, (20 - j) * size * (run.power ? 0.75 : 0.34));
      if (!this.trail[j]) continue;
      c.fillStyle = run.power ? "#fff581" : "#fffbd1";
      c.fillRect(
        Math.round(px - (37 + j * 5) * size),
        Math.round(this.trail[j] * sy + Math.sin(time * 6 + j) * 6),
        r,
        r,
      );
    }
    for (const a of this.motes)
      if (a.life > 0) {
        c.fillStyle = a.color;
        c.fillRect(px + a.x * size, a.y * sy, 12 * a.life, 12 * a.life);
      }
    const fx = this.feedback.active(run.time);
    const age = fx ? run.time - fx.time : 0;
    if (fx) {
      const hit = impact(fx.kind);
      const palette = effects[fx.kind];
      const life = age / (hit ? cues.impact : cues.pickup);
      const cx = px + (fx.x - run.x) * sx,
        cy = fx.y * sy;
      c.save();
      if (hit && age < cues.flash) {
        // The contact remains on the stem, even when the bee flies away.
        const t = this.reduced ? 0.4 : age / cues.flash;
        c.globalAlpha = this.reduced ? 0.75 : 1 - t * t;
        const rays = fx.kind === "hit" ? 12 : 8;
        for (let i = 0; i < rays; i++) {
          const a = ((i + 0.5) * tau) / rays;
          const radius = (27 + 28 * t + (i % 2) * 9) * size;
          const len = (1 - t) * 22 * size;
          c.save();
          c.translate(cx, cy);
          c.rotate(a);
          c.fillStyle = palette.rim;
          c.fillRect(radius, -6 * size, len + 10 * size, 12 * size);
          c.fillStyle = palette.color;
          c.fillRect(radius + 2 * size, -4 * size, len + 6 * size, 8 * size);
          c.fillStyle = "#fff9d8";
          c.fillRect(radius + 4 * size, -2 * size, len + 2 * size, 4 * size);
          c.restore();
        }
        c.globalAlpha = this.reduced ? 0.5 : 0.85 * (1 - t);
        c.lineWidth = 14 * size;
        c.strokeStyle = palette.color;
        c.strokeRect(0, -top, w, h);
      }
      if (!this.reduced) {
        c.globalAlpha = 1 - life;
        for (let i = 0; i < (hit ? 14 : 8); i++) {
          const a = (i * tau) / (hit ? 14 : 8);
          const r = (32 + ((i % 3) + 2) * 23 * life) * size;
          const x = cx + r * Math.cos(a),
            y = cy + r * Math.sin(a) + life * life * 45 * size;
          const side = Math.ceil((i % 2 ? 8 : 11) * size);
          c.fillStyle = palette.rim;
          c.fillRect(x - 2, y - 2, side + 4, side + 4);
          c.fillStyle = i % 3 ? palette.color : "#fffce0";
          c.fillRect(x, y, side, side);
        }
      }
      c.restore();
    }
    if (run.shield || run.power) {
      this.halo(
        px,
        py - 5 * size,
        53 * size,
        run.power ? "#d36b1b" : "#227bbf",
        time,
      );
      this.halo(
        px,
        py - 5 * size,
        50 * size,
        run.power ? "#fff997" : "#adffff",
        time,
      );
    }
    for (let i = 0; i < run.lights % lanterns.chain; i++) {
      const y =
        (this.trail[10 + i * 8] || run.y) * sy +
        Math.sin(time * 5 + i * 3) * 12 * size;
      this.stamp(icons.fly, px - (60 + 25 * i) * size, y, 0.86 * size);
    }
    const hurt = fx?.kind === "hit" && age < cues.hurt;
    this.bee(px, py, time, size, skin, hurt);
    if (fx && impact(fx.kind)) {
      // Keep the indicator on the safe side of the bee, away from controls.
      const progress = age / cues.impact;
      const scale = Math.max(1.55, 3 * size);
      const side = fx.y < 300 ? 1 : -1;
      const y =
        py + side * (62 * size + 9 + (this.reduced ? 0 : progress * 21 * size));
      c.globalAlpha = this.reduced ? 1 : Math.min(1, 4 * (1 - progress));
      const badge =
        fx.kind === "hit"
          ? icons.lost
          : fx.kind === "phase"
            ? icons.spark
            : icons.shield;
      const bx = Math.max(20 * scale, px - 18 * size);

      for (let i = 0; i < 2; i++) {
        const pad = (3 - i) * scale;
        const rx = badge.width * scale * 0.5 + pad,
          ry = badge.height * scale * 0.5 + pad;
        c.fillStyle = i
          ? fx.kind === "hit"
            ? "#8f112e"
            : fx.kind === "phase"
              ? "#fff8ba"
              : "#a6edff"
          : "#421f24";
        c.fillRect(bx - rx + pad, y - ry, 2 * (rx - pad), 2 * ry);
        c.fillRect(bx - rx, y - ry + pad, 2 * rx, 2 * (ry - pad));
      }
      this.stamp(badge, bx, y, scale);
    }
    c.restore();
  }
}
