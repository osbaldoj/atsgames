import { Model } from "../kit/scene";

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
