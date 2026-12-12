import * as T from "three";
export const clamp = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(max, x));
export const wrap = (x: number, length: number) =>
  ((x % length) + length) % length;
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export type Profile = {
  name: string;
  points: number[][];
  width: number;
  sky: number;
  surface: number;
  verge: number;
  theme: string;
  speed: number;
};
// The centerline is sampled by arc length once. Both visuals and physics use this frame.
export class Circuit {
  length: number;
  line: { x: number; z: number; yaw: number }[] = [];
  svg: string;
  constructor(public profile: Profile) {
    const curve = new T.CatmullRomCurve3(
      profile.points.map(([x, z]) => new T.Vector3(x, 0, z)),
      true,
    );
    curve.arcLengthDivisions = 1200;
    // Smooth tight spline cusps until the inside barrier has positive radius.
    let knots = curve.getSpacedPoints(150).slice(0, -1);
    for (let j = 0; j < 64; j++) {
      const unsafe = knots.some((k, i) => {
        const a = k.clone().sub(knots[wrap(i - 1, knots.length)]),
          b = knots[(i + 1) % knots.length].clone().sub(k);
        return (
          a.angleTo(b) * (profile.width + 4) > Math.min(a.length(), b.length())
        );
      });
      if (!unsafe) break;
      knots = knots.map((k, i) =>
        k
          .clone()
          .multiplyScalar(0.5)
          .addScaledVector(knots[wrap(i - 1, knots.length)], 0.25)
          .addScaledVector(knots[(i + 1) % knots.length], 0.25),
      );
      if (j % 5 === 4) {
        curve.points = knots;
        curve.updateArcLengths();
        knots = curve.getSpacedPoints(150).slice(0, -1);
      }
    }
    curve.points = knots;
    curve.updateArcLengths();
    this.length = Math.round(curve.getLength());
    for (let i = 0; i < this.length; i++) {
      const p = curve.getPointAt(i / this.length),
        d = curve.getTangentAt(i / this.length);
      this.line.push({ x: p.x, z: p.z, yaw: Math.atan2(-d.x, -d.z) });
    }
    this.svg = this.line
      .filter((_, i) => !(i % 4))
      .map(({ x, z }) => x.toFixed(1) + "," + z.toFixed(1))
      .join(" ");
  }
  at(s: number, lateral = 0) {
    const h = wrap(s, this.length),
      i = Math.floor(h),
      f = h - i,
      a = this.line[i],
      b = this.line[(i + 1) % this.length];
    const yaw = a.yaw + angle(b.yaw - a.yaw) * f;
    return {
      x: a.x + f * (b.x - a.x) + lateral * Math.cos(yaw),
      z: a.z + f * (b.z - a.z) - lateral * Math.sin(yaw),
      yaw,
    };
  }
  turn(s: number, ahead: number) {
    return angle(this.at(s + ahead).yaw - this.at(s).yaw);
  }
  map() {
    return `<svg viewBox="-118 -108 236 216" aria-hidden="true"><polygon points="${this.svg}" fill="none" stroke="#131625" stroke-width="19"/><polygon points="${this.svg}" fill="none" stroke="#fffbe0" stroke-width="7"/><circle r="12" fill="#ff6d2e" stroke="#231736" stroke-width="4"/></svg>`;
  }
}
