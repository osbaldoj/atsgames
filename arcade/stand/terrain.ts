import { Model } from "../kit/scene";
const biomes = [
  [0x24565b, 0x2b6560, 0x3b7966, 0x175552, 0x00b08a, 0xa1ffc3],
  [0x47618b, 0x5679a2, 0x6c8db0, 0x395b8f, 0x88dcee, 0xc0f1ff],
  [0x533447, 0x644055, 0x794655, 0x43283f, 0xf08330, 0xfed458],
];
export function terrain(map: number, index: number) {
  const m = new Model(),
    p = biomes[map];
  let seed = index + 7;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  m.box(p[0], 0, -0.35, 0, 8, 0.65, 8);
  for (let j = 0; j < 10; j++) {
    const r = rand() * 1.5 + 0.65,
      x = rand() * 8 - 4,
      z = rand() * 8 - 4;
    m.cylinder(p[j % 3], x, -0.068 + j * 0.001, z, r, r, 0.094, 7);
  }
  for (let j = 0; j < 14; j++) {
    const x = rand() * 7.6 - 3.8,
      z = rand() * 7.6 - 3.8;
    m.rock(p[3], x, 0.025, z, 0.25, 0.075, 0.17);
    m.rock(p[2], x + 0.18, 0.013, z, 0.13, 0.085, 0.15);
    if (j < 6)
      for (const s of [-1, 1]) {
        m.cylinder(
          p[j % 2 ? 2 : 4],
          x,
          z * 0.02 + 0.16,
          z + s * 0.09,
          0.015,
          0.094,
          0.37,
          5,
          s * 0.44,
        );
      }
  }
  const x = index % 2 ? 1.55 : -2.86,
    z = index < 2 ? 2.1 : -1.5;
  m.cylinder(p[3], x - 0.19, -0.01, z, 0.93, 0.95, 0.034, 9);
  for (let i = 0; i < 4; i++) {
    const dx = x + Math.cos(i * 2.3) * 0.5,
      dz = z + Math.sin(i * 2.3) * 0.55;
    if (!map) {
      m.cylinder(0xe8b777, dx, 0.21, dz, 0.068, 0.12, 0.44);
      m.cylinder(
        i === 2 ? 0xff924b : 0x17bc9c,
        dx,
        0.51,
        dz,
        0.075,
        0.36,
        0.24,
      );
      m.rock(0xffebba, dx + 0.06, 0.59, dz + 0.086, 0.069, 0.04, 0.074);
    } else if (map === 1) {
      m.cylinder(p[4], dx, 0.39, dz, 0.15, 0.28, 0.82, 5);
      m.cylinder(p[5], dx, 0.89, dz, 0.005, 0.15, 0.24, 5);
    } else {
      m.rock(p[3], dx, 0.12, dz, 0.42, 0.26, 0.36);
      m.cylinder(p[4], dx, 0.3, dz, 0.16, 0.32, 0.11, 6);
      m.cylinder(p[5], dx, 0.38, dz, 0.125, 0.16, 0.075, 6);
    }
  }
  // Flat waymarks distinguish otherwise repeated groves. Keep paths clear.
  if (index === 3 || index === 5) {
    const a = index === 3 ? Math.PI / 4 : -Math.PI / 4;
    for (let j = -4; j <= 4; j++) {
      const size = j % 2 === 0 ? 0.85 : 0.65;
      const px = Math.sin(a) * j * 1.1;
      const pz = Math.cos(a) * j * 1.1;
      m.box(p[3], px, 0.012, pz, size, 0.042, 0.59, 0, a);
      m.box(p[2], px, 0.04, pz, size - 0.07, 0.03, 0.52, 0, a);
      if (j % 3 === 0) m.box(p[4], px, 0.06, pz, 0.23, 0.018, 0.2, 0, a);
    }
  }
  if (index === 0) {
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      m.box(
        p[2],
        Math.sin(a) * 2,
        0.007,
        Math.cos(a) * 2,
        0.94,
        0.042,
        0.31,
        0,
        a,
      );
      m.box(
        p[4],
        Math.sin(a) * 2,
        0.04,
        Math.cos(a) * 2,
        0.14,
        0.018,
        0.15,
        0,
        a,
      );
    }
  }
  return m.mesh();
}
