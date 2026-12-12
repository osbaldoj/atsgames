import { Model } from "../kit/scene";
const stripe = 0xffb139;
function crate(m: Model, x: number, y: number, z: number) {
  m.box(0xb36645, x, y + 0.66, z, 1.3, 1.3, 1.3);
  for (let side of [-1, 1]) {
    m.box(0xffbc76, x + 0.43 * side, y + 0.66, z, 0.11, 1.34, 1.34);
    m.box(0xffbc76, x, y + 0.66, z + side * 0.43, 1.34, 1.34, 0.1);
  }
}
export function yard() {
  const m = new Model();
  m.box(0x263c56, 0, -1.45, 0, 140, 0.4, 140);
  for (let i = -10; i <= 10; i++) {
    m.box(0x304b66, 4 * i, -1.24, 0, 0.04, 0.04, 87);
    m.box(0x304b66, 0, -1.24, 4 * i, 87, 0.04, 0.04);
  }
  for (let side of [-1, 1]) {
    m.box(stripe, 0, -1.19, 9.4 * side, 74, 0.04, 0.13);
    m.box(0x7794ab, 0, -1.19, 13 * side, 74, 0.04, 0.11);
    m.box(0xf9ac47, 11 * side, -1.19, 0, 0.13, 0.07, 17.8);
    for (let i = -11; i <= 11; i++)
      m.box(0x7a98ad, 3 * i, -1.19, 11.24 * side, 1.4, 0.04, 0.13);
    for (let i = -6; i <= 6; i++)
      m.box(0x4e6d87, side * 13.5, -1.19, i * 2, 0.11, 0.04, 1.1);
    for (let i = -8; i <= 8; i++) {
      if (i % 3 === 0) continue;
      for (let n = 0; n < 1 + ((i * i) % 3); n++)
        crate(m, i * 1.55, n * 1.34 - 1.19, 14.36 * side);
    }
    for (let z of [-7, 0, 7]) {
      m.box(0x1d2d40, side * 15, -0.2, z, 1.18, 2, 1.18);
      m.box(0x7892a8, side * 15, 1.7, z, 0.41, 3.6, 0.41);
      m.box(stripe, side * 15, 3.24, z, 1.41, 0.48, 0.46);
      m.box(0xfff5aa, side * 15, 3.53, z, 1.3, 0.28, 0.42);
      crate(m, side * 15.1, -1.19, z + 1.49);
    }
  }
  return m.mesh();
}
export function apron(m: Model, paint: number) {
  for (let side of [-1, 1]) {
    for (let i = -8; i <= 8; i++) {
      m.box(0x4d5a73, i, 0.025, side * 2.33, 1, 0.04, 0.43);
      m.box(stripe, i, 0.063, side * 2.33, 0.42, 0.04, 0.52, 0, -0.48);
    }
    for (let x of [-8.8, 8.8]) {
      m.box(0x55637b, x, 0.34, side * 2.27, 0.19, 0.8, 0.19);
      m.box(0x84ffe2, x, 0.82, side * 2.27, 0.19, 0.21, 0.19);
    }
    for (let x of [-7.1, -1.75, 3.46])
      m.box(0x607b94, x, 0.13, side * 1.5, 2.9, 0.25, 0.32);
  }
  // The terminal is a miniature lorry and loading dock.
  m.box(0x283143, 8, 0.41, 0, 2, 0.44, 2.19);
  m.box(0xb9d3da, 7.55, 0.87, 0, 1.28, 0.54, 2.08);
  m.box(paint, 8.62, 1.22, 0, 1.08, 1.78, 2.04);
  m.box(0x193859, 8.75, 1.57, 0, 0.92, 0.59, 2.13);
  for (let side of [-1, 1]) {
    m.box(0xffda6c, 9.17, 0.85, 0.67 * side, 0.14, 0.24, 0.32);
    for (let x of [7.3, 8.66]) {
      m.cylinder(
        0x14223b,
        x,
        0.43,
        side * 1.05,
        0.43,
        0.43,
        0.42,
        10,
        0,
        Math.PI / 2,
      );
      m.cylinder(
        0xc9d3df,
        x,
        0.43,
        side * 1.28,
        0.21,
        0.21,
        0.08,
        10,
        0,
        Math.PI / 2,
      );
    }
  }
  crate(m, -8.33, 0.02, -1.23);
}
export function trim(m: Model, kind: number, paint: number) {
  m.box(0x7f899a, -0.22, 0.031, 0.19, 2.86, 0.054, 2.91);
  for (let side of [-1, 1]) {
    if (kind === 1) {
      m.box(0x192d42, 0, 1.47, 1.13 * side, 1.91, 1.29, 0.12);
      m.box(0xfc5828, 0, 1.41, 1.23 * side, 1.58, 0.91, 0.11);
      m.box(0xffe057, 0, 1.21, 1.29 * side, 1.17, 0.48, 0.07);
      for (let k = -2; k <= 2; k++)
        m.box(0x702b2a, k * 0.28, 1.48, 1.34 * side, 0.055, 0.94, 0.08);
    } else {
      m.box(0x203958, 0, 2.69, side * 1.2, 1.75, 0.22, 0.09);
      for (let i = 0; i < 3; i++)
        m.box(0x89ffb1, -0.41 + i * 0.41, 2.68, side * 1.27, 0.21, 0.13, 0.06);
    }
    for (let k = 0; k < 4; k++)
      m.box(0x354865, side * 1.21, 0.66, 0.74 - k * 0.49, 0.08, 0.22, 0.21);
  }
  if (kind === 1) {
    m.cylinder(paint, -0.44, 3.31, -0.4, 0.43, 0.46, 0.33);
    m.cylinder(0x192938, -0.44, 3.63, -0.4, 0.46, 0.46, 0.12);
    for (let x = 0; x < 4; x++)
      m.box(0xc9e1e4, 0.17 + x * 0.24, 2.37, 0, 0.12, 0.19, 1.65);
  } else {
    for (let i = 0; i < 6; i++)
      m.box(0x263b51, -0.92 + i * 0.36, 2.91, -0.56, 0.18, 0.18, 0.69);
    m.box(0xf9cf7d, 0, 2.89, 0.58, 1.89, 0.15, 0.29);
  }
}
