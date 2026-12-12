import { Model } from "../kit/scene";
import { districts } from "./sim";
export function podium() {
  const m = new Model();
  m.box(0x435474, 0, -0.7, 0, 6, 1.37, 5);
  m.box(0x9ce091, 0, -1.56, 0, 10, 0.76, 6);
  m.box(0x937173, 0, -3.7, 0, 9.8, 4, 5.8);
  m.box(0x35456d, 0, -6.2, 0, 94, 2, 15);
  m.box(0x2674a8, 0, -12.5, 0, 96, 15, 12);
  for (let i = -14; i <= 14; i++)
    m.box(0xffebcf, i * 1.6, -5.18, 5, 0.95, 0.03, 0.15);
  for (let j = -5; j <= 5; j++) {
    m.box(0x776072, j * 0.75, -3.86, 3.03, 0.6, 2.56, 0.15);
    m.box(0x394258, j * 0.75, -3.69, 3.06, 0.52, 1.81, 0.15);
    m.box(0xffbf60, j * 0.75, -2.65, 3.1, 0.47, 0.13, 0.15);
  }
  for (let side of [-1, 1]) {
    m.box(0xe5cb91, side * 4.7, -3.48, 0, 0.54, 4, 6);
    for (let i of [-2, 0, 2]) {
      m.box(0x845135, side * 4, -0.87, i, 0.24, 0.68, 0.24);
      m.rock(0x179f7c, side * 4, -0.22, i, 0.68, 0.66, 0.64);
      m.rock(0x8bcc3f, side * 4, 0.18, i, 0.46, 0.58, 0.48);
    }
  }
  for (let i = -4; i <= 4; i++)
    m.box(0xffb433, i * 0.63, -0.6, 2.54, 0.29, 0.66, 0.08, 0, 0, -0.4);
  return m.mesh();
}
export function skyline(district: number) {
  const d = districts[district],
    m = new Model();
  const ice = [0xfffdf4, 0xffc799, 0x7a7fb4][district];
  for (let j = -13; j <= 13; j++) {
    const h = 4 + 6 * Math.abs(Math.sin(j * 7.18)),
      x = j * 2.8;
    m.box(d.far, x, -10, -8, 2.55, 20 + h * 1.3 - 17, 2);
    const top = (20 + h * 1.3 - 17) / 2 - 10;
    m.box(d.far, x, top, -8, 1.55, 1.47, 1.4);
    if (j % 3 === 1) {
      m.box(d.far, x, top + 1.3, -8, 0.14, 1.6, 0.12);
      m.box(0xf78643, x, top + 2.12, -8, 0.24, 0.32, 0.22);
    }
    for (let k = 1; k < h + 3; k++)
      for (let side of [-1, 0, 1]) {
        m.box(
          k % 4 === side && j % 3 !== 0 ? ice : d.glass,
          x + 0.66 * side,
          top - k + 0.47,
          -6.97,
          0.41,
          0.38,
          0.1,
        );
      }
    const tower = 10 + Math.sin(j * 31.37) * 5;
    m.box(d.far, x + 1, tower / 2 - 17, -15, 3.6, tower, 4);
  }
  for (let j = -4; j <= 4; j++) {
    const x = j * 7.7 - 4.1,
      y = 2 + Math.sin(j * 11) * 4;
    m.box(ice, x, y, -10, 5, 0.35, 1.2);
    m.box(ice, x - 0.43, y + 0.38, -10, 3.1, 0.5, 1.2);
    m.box(ice, x - 0.9, y + 0.84, -10, 1.2, 0.42, 1.2);
  }
  if (district === 2)
    for (let i = 0; i < 140; i++)
      m.box(
        0xffffff,
        Math.sin(i * 2.75) * 19,
        Math.cos(i * 21.33) * 9,
        -13,
        0.08,
        0.08,
        0.08,
      );
  m.cylinder(
    district === 2 ? 0xffe5ca : 0xffca65,
    5,
    3.35,
    -9,
    1.6,
    1.6,
    0.34,
    16,
    0,
    -1.34,
  );
  return m.mesh();
}
export function balloon() {
  const m = new Model();
  m.box(0x864547, 0, -1.3, 0, 0.45, 0.42, 0.53);
  for (let side of [-1, 1])
    m.box(0x6b4a56, 0.18 * side, -0.84, 0, 0.045, 0.6, 0.05);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    m.rock(
      i % 2 ? 0xf15644 : 0xffe6a3,
      0.46 * Math.sin(a),
      0,
      0.46 * Math.cos(a),
      0.39,
      0.95,
      0.39,
    );
  }
  return m.mesh();
}
