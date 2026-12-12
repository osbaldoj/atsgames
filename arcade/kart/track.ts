import { Ribbon } from "../drift/ribbon";
import { world } from "./sets";
import { Race } from "./sim";
const palettes: Record<string, [number, number]> = {
  island: [0xff7533, 0xfffcce],
  alpine: [0x2466cf, 0xf4fdff],
  city: [0xf943aa, 0x23efdb],
  lava: [0xff8915, 0x2d1c41],
  ruins: [0x3fa473, 0xffce44],
  sky: [0xff95da, 0xa5eeff],
};
export function trackArt(race: Race) {
  const r = new Ribbon(race.road),
    n = race.road.length,
    w = race.course.width,
    side = race.cutSide;
  const m = r.model,
    theme = race.course.theme,
    palette = palettes[theme];
  m.box(race.course.verge, 0, theme === "sky" ? -19 : -1.24, 0, 450, 1.1, 450);
  for (let s = 0; s < n; s++) {
    const cut = race.lane(s),
      shift = side * cut;
    r.span(s, s + 1, -w, w, 0, race.course.surface);
    if (cut > 0.001) {
      r.span(s, s + 1, 2.3 * side, side * (w + cut + 0.26), 0.026, 0x76d866);
      r.span(s, s + 1, 2.15 * side, 2.4 * side, 0.035, 0xfffc9e);
      if (cut > 1.25) {
        r.span(s, s + 1, 2.22 * side, 2.28 * side + shift, 0.036, 0x2a785a);
        r.box(
          s % 4 ? 0x226548 : 0xfff093,
          s,
          2.57 * side,
          0.35,
          0.36,
          0.79,
          1.53,
        );
      }
    }
    for (const d of [-1, 1]) {
      const x = d * w + (d === side ? shift : 0),
        tint = palette[Math.floor(s / 3) % 2];
      r.span(s, s + 1, x - d * 0.58, x, 0.038, tint);
      if (s % 2 === 0) {
        r.box(tint, s, x + d * 0.36, 0.21, 0.65, 0.83 + (s % 4) * 0.009, 2.37);
        if (s % 8 === 0)
          r.box(0xfffbe5, s, x + d * 0.36, 0.67, 0.69, 0.12, 0.3);
      }
    }
  }
  for (let j = 0; j < 20; j++)
    for (let h = 0; h < 2; h++)
      r.span(
        h * 0.65,
        h * 0.65 + 0.65,
        ((j - 10) * w) / 10,
        ((j - 9) * w) / 10,
        0.04,
        (j + h) % 2 ? 0xfffdf0 : 0x302033,
      );
  for (const k of race.drivers) {
    for (const sign of [-1, 1]) {
      const x = k.offset + sign * 1.36;
      r.span(k.pos - 0.99, k.pos + 1.23, x - 0.065, x + 0.065, 0.045, 0xfff6dc);
    }
    r.span(
      k.pos + 1.17,
      k.pos + 1.32,
      k.offset - 1.43,
      k.offset + 1.43,
      0.046,
      0xfff6dc,
    );
  }
  for (const g of race.gates) {
    if (g.type === "item") continue;
    const color = g.type === "pad" ? 0xff7914 : 0x13c7cd;
    for (let j = 0; j < 6; j++) {
      const s = g.pos - 4 + (j * 2) / 3,
        y = g.type === "pad" ? 0.042 : 0.08 * j + 0.04;
      r.span(
        s,
        s + 0.67,
        g.offset - g.width,
        g.offset + g.width,
        y,
        j % 2 ? color : 0xffeaba,
      );
      if (g.type === "jump")
        r.box(color, s, g.offset, y - 0.075, g.width * 2, 0.14, 0.78);
    }
  }
  world(r);
  return m.mesh();
}
