import * as T from "three";
import { Model } from "../kit/scene";
import { Circuit } from "./circuit";
export class Ribbon {
  model = new Model();
  constructor(public track: Circuit) {}
  span(
    s: number,
    e: number,
    left: number,
    right: number,
    y: number,
    tint: number,
  ) {
    const m = this.model,
      c = new T.Color(tint);
    const a = this.track.at(s, left),
      b = this.track.at(s, right),
      d = this.track.at(e, left),
      f = this.track.at(e, right);
    for (const v of [a, b, d, d, b, f]) {
      m.coords.push(v.x, y, v.z);
      m.colors.push(c.r, c.g, c.b);
    }
  }
  box(
    c: number,
    s: number,
    l: number,
    y: number,
    w: number,
    h: number,
    d: number,
    rotation = 0,
  ) {
    const p = this.track.at(s, l);
    this.model.box(c, p.x, y, p.z, w, h, d, 0, p.yaw + rotation);
  }
  create(highlight: (s: number) => boolean) {
    const { profile: p, length: n } = this.track,
      w = p.width;
    const m = this.model;
    m.box(p.verge, 0, -1.2, 0, 520, 1.2, 520);
    for (let s = 0; s < n; s += 2) {
      const e = Math.min(n, s + 2);
      this.span(s, e, -w, w, 0, p.surface);
      const zone = highlight(s);
      for (const side of [-1, 1]) {
        this.span(
          s,
          e,
          side * (w - 0.74),
          side * w,
          0.016,
          zone ? (s % 4 ? 0xffb01d : 0xff6634) : s % 4 ? 0xf65342 : 0xffeac5,
        );
        this.span(s, e, side * (w - 1), side * (w - 0.92), 0.019, 0xffecdf);
        if (s % 8 === 0)
          this.span(
            s,
            e,
            side * w * 0.46,
            side * (w * 0.46 + 0.1),
            0.021,
            0x938699,
          );
        this.box(
          s % 6 ? 0x343248 : 0xfbddc9,
          s,
          side * (w + 0.37),
          0.43,
          0.52,
          0.96,
          2.94,
        );
        if (s % 20 === 0)
          this.box(0xffffe8, s, side * (w + 0.37), 1, 0.31, 0.27, 0.33);
      }
    }
    for (let j = 0; j < 24; j++)
      for (let i = 0; i < 2; i++)
        this.span(
          i * 0.7,
          i * 0.7 + 0.7,
          ((j - 12) * w) / 12,
          ((j - 11) * w) / 12,
          0.028,
          (j + i) % 2 ? 0xfff3d7 : 0x1c1626,
        );
  }
}
