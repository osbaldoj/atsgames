import { pine } from "../kit/island";
import { Model } from "../kit/scene";
const seasons = [
  { ground: 0x8ed644, trees: [0x156045, 0x069666, 0x96dd56], stone: 0xb17a56 },
  { ground: 0xffc551, trees: [0xbb3433, 0xeb5a35, 0xffad35], stone: 0x9a5b49 },
  { ground: 0xebfcff, trees: [0x22445a, 0x418ead, 0xd1fbff], stone: 0x677390 },
];
export function scenery(season: number) {
  const m = new Model();
  const p = seasons[season];
  for (let i = 0; i < 29; i++) {
    const a = 2.39996 * i,
      r = 15 + Math.sin(1.39 * i) * 2.25;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (i % 5 === 0) {
      m.cylinder(p.stone, x, -1.75, z, 1.13, 1.72, 1.35);
      m.cylinder(p.ground, x, -0.97, z, 1, 1.15, 0.35);
      pine(m, x, -0.9, z, 1.8, p.trees);
      pine(m, x + 0.52, -0.9, z + 0.53, 0.97, p.trees);
    } else {
      m.rock(0x9edbdc, x, -1.89, z, 1.3, 0.1, 1.16);
      m.rock(p.stone, x, -1.84, z, 0.96, 0.54, 0.78);
      m.rock(0x8b878b, x + 0.57, -1.83, z + 0.71, 0.46, 0.32, 0.41);
    }
  }
  return m.mesh();
}
export function island(kind: string, season: number) {
  const m = new Model(),
    p = seasons[season],
    hill = kind === "H";
  m.cylinder(0x7cefe4, 0, -1.87, 0, 2.15, 2.27, 0.17);
  m.cylinder(p.stone, 0, -1.12, 0, 1.63, 1.87, 1.98);
  m.cylinder(0xf7d17e, 0, -1.55, 0, 1.85, 1.89, 0.29);
  m.cylinder(hill ? 0xbcac99 : p.ground, 0, -0.17, 0, 1.7, 1.8, 0.38);
  m.cylinder(0x647351, 0, 0.03, -0.27, 1.15, 1.15, 0.08);
  for (let side of [-1, 1]) {
    const x = side * 1.1;
    if (kind === "F") {
      pine(m, x, 0, -0.67, 1.81, p.trees);
      pine(m, x + 0.22 * side, 0, 0.22, 0.93, p.trees);
    } else if (kind === "G") {
      m.rock(0x835344, x, 0.32, -0.5, 0.54, 0.65, 0.58);
      m.rock(0xffb208, x, 0.81, -0.52, 0.36, 0.71, 0.4);
      m.rock(0xffe25c, x + 0.21 * side, 0.43, 0.06, 0.25, 0.41, 0.3);
    } else if (hill) {
      m.cylinder(0x7f7483, x, 0.62, -0.32, 0.39, 0.48, 1.28);
      m.cylinder(0xb5aab4, x, 1.24, -0.32, 0.49, 0.47, 0.32);
      m.box(0x352546, x, 1, -0.02, 0.24, 0.32, 0.08);
    } else {
      m.rock(0x1c9571, x, 0.29, -0.42, 0.39, 0.51, 0.44);
      m.rock(0x9dcd3a, x, 0.64, -0.46, 0.32, 0.3, 0.32);
    }
    m.rock(0xe4b962, x, -1.52, 0.94, 0.56, 0.39, 0.41);
  }
  return m.mesh();
}
