import { type Touch, clamp } from "../quick/model";
import { colors, box, dot, line, label, jewel, type Pen } from "../quick/art";
import {
  ball,
  move,
  bounce,
  action,
  control,
  field,
  Stage,
  entry,
} from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  p = ball(180, 360);
  pins = this.rack();
  spin = 0;
  aimX = 180;
  clock = 0;
  get lineX() {
    return this.aimX + 32 * Math.sin(this.clock * 2.7);
  }
  moving = false;
  rollTime = 0;
  marks: number[][] = [[]];
  status = "1 / 10";
  controls = control(
    ["up", "↺"],
    ["boost", this.t("Roll", "Lanzar")],
    ["down", "↻"],
  );
  rack() {
    return Array.from({ length: 4 }, (_, j) =>
      Array.from({ length: j + 1 }, (_, i) => ({
        ...ball(180 + (i - j / 2) * 25, 124 - j * 24),
        fallen: false,
      })),
    ).flat();
  }
  key(a: string) {
    if (this.moving) return;
    if (a === "left" || a === "right")
      this.aimX = clamp(this.aimX + (a === "left" ? -7 : 7), 70, 290);
    if (a === "up" || a === "down")
      this.spin = clamp(this.spin + (a === "up" ? -25 : 25), -125, 125);
    if (action(a)) {
      this.play();
      this.moving = true;
      this.rollTime = 0;
      this.p = ball(180, 360, (this.lineX - 180) / 0.63, -376);
      this.sound(152);
    }
  }
  pointer(k: Touch, x: number) {
    if (this.moving || k === "cancel") return;
    this.aimX = clamp(x, 70, 290);
    if (k === "end") this.key("boost");
  }
  completeRoll() {
    const frame = this.marks.at(-1)!,
      knocked = this.pins.filter((p) => p.fallen).length;
    frame.push(knocked);
    this.score = total(this.marks);
    this.sound(knocked === 10 ? 805 : 335);
    const strike = frame[0] === 10,
      spare = frame[0] + frame[1] === 10;
    if (
      this.marks.length === 10 &&
      (frame.length === 3 || (frame.length === 2 && !strike && !spare))
    ) {
      this.end(true);
      return;
    }
    this.pins = this.pins.filter((p) => !p.fallen);
    if (this.marks.length < 10 && (strike || frame.length === 2)) {
      this.marks.push([]);
      this.pins = this.rack();
    } else if (!this.pins.length) this.pins = this.rack();
    this.moving = false;
    this.p = ball(180, 360);
    this.status =
      this.marks.length +
      " / 10 · " +
      (knocked === 10 ? "X" : spare ? "/" : knocked);
  }
  step(dt: number) {
    if (!this.moving) {
      this.clock += dt;
      return;
    }
    this.rollTime += dt;
    for (let sub = 0; sub < 4; sub++) {
      const d = dt / 4,
        p = this.p;
      p.vx += this.spin * d;
      move(p, d);
      if (p.x < 81 || p.x > 279) {
        p.x = p.x < 81 ? 63 : 297;
        p.vx = 0;
      }
      for (const pin of this.pins) {
        if (bounce(pin, p.x, p.y, 26, 0.5, p.vx, p.vy)) {
          pin.fallen = true;
          this.sound(206);
          p.vy *= 0.92;
          p.vx -= pin.vx * 0.09;
        }
        if (!pin.fallen) continue;
        move(pin, d);
        pin.vx *= 0.98;
        pin.vy *= 0.98;
        for (const target of this.pins)
          if (
            !target.fallen &&
            bounce(target, pin.x, pin.y, 23, 0.52, pin.vx, pin.vy)
          ) {
            target.fallen = true;
            pin.vx *= 0.58;
            pin.vy *= 0.58;
          }
      }
    }
    if (this.rollTime > 1.45) this.completeRoll();
  }
  paint(c: Pen) {
    field(c, "#323257", "#131c33");
    for (let i = 0; i < 10; i++)
      box(c, 80 + i * 20, 31, 20, 377, 1, i % 2 ? "#cb925a" : "#dfaa70");
    for (const x of [61, 299]) box(c, x - 12, 31, 24, 377, 9, "#101124");
    for (let j = 0; j < 10; j++) {
      const f = this.marks[j] ?? [];
      box(
        c,
        2 + 36 * j,
        3,
        33,
        24,
        4,
        j === this.marks.length - 1 ? "#946524" : "#263853",
      );
      label(
        c,
        18 + 36 * j,
        15,
        f
          .map((v, k) =>
            v === 10 ? "X" : k && v + f[k - 1] === 10 ? "/" : String(v),
          )
          .join(" ") || "·",
        10,
      );
    }
    for (const p of this.pins) {
      if (p.fallen) continue;
      box(c, p.x - 5, p.y - 18, 10, 20, 4, "white");
      jewel(c, p.x, p.y, 10, "white");
      line(c, p.x - 5, p.y - 9, p.x + 5, p.y - 9, colors[5], 4);
    }
    if (!this.moving) {
      for (let i = 0; i < 15; i++) {
        const u = i / 15;
        dot(
          c,
          180 + (this.lineX - 180) * u + 0.2 * this.spin * u * u,
          360 - u * 237,
          2,
          "#3c2936",
        );
      }
      label(c, 180, 269, (this.spin > 0 ? "+" : "") + this.spin, 16, "#2d223b");
    }
    jewel(c, this.p.x, this.p.y, 17, colors[4]);
    for (let i = 0; i < 3; i++)
      dot(c, this.p.x - 4 + 4 * i, this.p.y - 6 + (i % 2) * 4, 2, "#150d33");
  }
}
export function total(frames: number[][]) {
  const flat = frames.flat();
  let sum = 0,
    i = 0;
  for (const [k, f] of frames.entries()) {
    const count =
      k === 9 ? f.length : f[0] === 10 || f[0] + f[1] === 10 ? 3 : f.length;
    sum += flat.slice(i, i + count).reduce((a, b) => a + b, 0);
    i += f.length;
  }
  return sum;
}
export const create = entry(Play, 3, listing.controls);
