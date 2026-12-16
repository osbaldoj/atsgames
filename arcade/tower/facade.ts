import { Model } from "../kit/scene";
import { zones } from "./plans";
export function floor(district: number, kind: number, variant = 0) {
  const d = zones[district],
    m = new Model(),
    dark = 0x1d2b48;
  const trim = kind === 1 ? 0x148b82 : kind === 2 ? 0xffc346 : d.roof;
  const frost = district === 2 || district === 5 ? 0xf88e63 : 0x5bc6ee;
  const plaster = variant === 1 ? 0xffedce : d.paint;
  m.box(plaster, 0, 0.62, 0, 4, 1.16, 3.35);
  m.box(dark, 0, 0.075, 0, 4.17, 0.15, 3.52);
  m.box(trim, 0, 1.16, 0, 4.2, 0.19, 3.56);
  m.box(0xffe8b4, 0, 1.05, 0, 4.11, 0.054, 3.48);
  m.box(0xffda89, 0, 1.26, 0, 4, 0.04, 3.37);
  m.box(trim, 0, 1.273, 0, 3.83, 0.014, 3.22);
  for (const side of [-1, 1]) {
    m.box(plaster, side * 1.93, 0.6, 1.7, 0.14, 0.86, 0.16);
    m.box(0xffc15b, side * 1.95, 0.91, 1.81, 0.09, 0.18, 0.1);
  }
  const bays = variant === 2 ? 3 : 4;
  for (let i = 0; i < bays; i++) {
    const span = 3.6 / bays,
      x = (i - (bays - 1) / 2) * span;
    m.box(dark, x, 0.613, 1.692, span - 0.087, 0.76, 0.096);
    m.box(d.glass, x, 0.61, 1.757, span - 0.174, 0.66, 0.04);
    m.box(frost, x - span * 0.13, 0.758, 1.787, span * 0.39, 0.26, 0.023);
    m.box(0xfff0cb, x, 0.61, 1.82, 0.034, 0.7, 0.046);
    m.box(plaster, x, 0.24, 1.81, span - 0.03, 0.082, 0.21);
    if (kind === 1) m.box(dark, x, 0.56, 1.85, span - 0.03, 0.065, 0.064);
    else if (i === 0 || i === bays - 1) {
      m.box(dark, x, 0.265, 1.94, span - 0.12, 0.08, 0.35);
      m.box(trim, x, 0.49, 2.04, span - 0.13, 0.054, 0.062);
      for (const dx of [-0.34, 0, 0.34])
        m.box(dark, x + dx * span, 0.36, 2.04, 0.029, 0.25, 0.03);
      if ((i + variant) % 2 === 0) {
        m.box(0xb6573f, x, 0.37, 1.997, 0.42, 0.15, 0.18);
        m.rock(0x63ae52, x - 0.12, 0.53, 1.98, 0.18, 0.16, 0.115);
        m.rock(0x95d244, x + 0.095, 0.52, 1.98, 0.19, 0.12, 0.14);
      }
    } else if (variant === 1 || kind === 2) {
      for (let k = -2; k <= 2; k++)
        m.box(
          k % 2 ? 0xfff1cc : trim,
          x + k * 0.166,
          0.943,
          1.89,
          0.167,
          0.092,
          0.36,
          0.29,
        );
    }
  }
  for (const side of [-1, 1])
    for (const z of [-1, 0, 1]) {
      m.box(dark, 2 * side, 0.6, z, 0.09, 0.76, 0.79);
      m.box(d.glass, 2.053 * side, 0.62, z, 0.038, 0.62, 0.64);
      m.box(plaster, 2.08 * side, 0.23, z, 0.19, 0.086, 0.81);
    }
  return m.mesh();
}
