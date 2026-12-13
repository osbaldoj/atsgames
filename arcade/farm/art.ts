import { Model } from "../kit/scene";
import { crops, grid } from "./sim";

const timber = 0x8d4c31,
  oak = 0xcb7841,
  straw = 0xffbc32,
  cream = 0xfff0c8,
  red = 0xda3833,
  shadow = 0x599a35;
export const plot = (i: number) => ({
  x: ((i % grid.columns) - 1) * 2.6,
  z: Math.floor(i / grid.columns) * 2.35 - 1.3,
});
function fence(m: Model, x: number, z: number, n: number, across = true) {
  for (let i = 0; i <= n; i++) {
    const px = x + (across ? i : 0),
      pz = z + (across ? 0 : i);
    m.box(oak, px, 0.4, pz, 0.16, 0.8, 0.16);
    m.box(cream, px, 0.79, pz, 0.18, 0.1, 0.18);
    if (i < n)
      for (const h of [0.27, 0.57])
        m.box(
          0xffd391,
          px + (across ? 0.5 : 0),
          h,
          pz + (across ? 0 : 0.5),
          across ? 1 : 0.08,
          0.12,
          across ? 0.08 : 1,
        );
  }
}
function fruitTree(
  m: Model,
  x: number,
  z: number,
  height: number,
  shade: number,
  fruit = false,
) {
  m.cylinder(shadow, x, 0.012, z, height * 0.53, height * 0.55, 0.036);
  m.cylinder(
    timber,
    x,
    height * 0.33,
    z,
    height * 0.05,
    height * 0.09,
    height * 0.68,
    6,
  );
  for (let j = 0; j < 4; j++) {
    const a = j * 2.05,
      r = j === 3 ? 0 : height * 0.24;
    m.rock(
      j === 3 ? 0xb4d73e : shade,
      x + Math.cos(a) * r,
      height * (j === 3 ? 0.89 : 0.59),
      z + Math.sin(a) * r,
      height * 0.32,
      height * (j === 3 ? 0.39 : 0.35),
      height * 0.32,
    );
  }
  if (fruit)
    for (let i = 0; i < 7; i++)
      m.rock(
        i % 2 ? 0xfa452e : 0xff833b,
        x + Math.sin(i * 2.4) * height * 0.43,
        height * (0.53 + 0.14 * Math.cos(i * 1.2)),
        z + Math.cos(i * 2.4) * height * 0.43,
        0.13,
        0.14,
        0.13,
      );
}
function cottage(
  m: Model,
  x: number,
  z: number,
  s: number,
  side: number,
  roof: number,
) {
  const b = (
    c: number,
    dx: number,
    y: number,
    dz: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
  ) => m.box(c, x + dx * s, y * s, z + dz * s, w * s, h * s, d * s, 0, 0, rz);
  b(side, 0, 1.05, 0, 3.4, 2.1, 2.5);
  b(0x8f3a28, 0, 0.13, 0, 3.5, 0.26, 2.6);
  b(side, 0, 2.1, 0, 2.41, 2.41, 2.5, Math.PI / 4);
  for (let i = -7; i <= 7; i++)
    b(0xb63528, i * 0.216, 1.05, 1.26, 0.023, 1.91, 0.035);
  for (const sign of [-1, 1]) {
    b(cream, 1.68 * sign, 1, 1.245, 0.13, 2.04, 0.12);
    b(cream, 1.68 * sign, 1, -1.22, 0.11, 2, 0.15);
    b(roof, 0.9 * sign, 3.01, 0, 2.72, 0.23, 3.14, -sign * 0.785);
    b(cream, 0.9 * sign, 3.01, 1.59, 2.78, 0.15, 0.12, -sign * 0.785);
    for (let i = 0; i < 8; i++)
      b(
        0x405875,
        0.93 * sign,
        3.11,
        i * 0.405 - 1.42,
        2.75,
        0.065,
        0.06,
        -sign * 0.785,
      );
    b(cream, 1.712 * sign, 1.33, 0.1, 0.08, 0.78, 1.12);
    b(0x285270, 1.769 * sign, 1.33, 0.1, 0.046, 0.59, 0.94);
    b(cream, 1.793 * sign, 1.33, 0.1, 0.05, 0.69, 0.065);
  }
  b(cream, 0, 1.03, 1.32, 1.54, 2.02, 0.13);
  b(0xa12822, 0, 0.91, 1.41, 1.28, 1.79, 0.1);
  for (const sign of [-1, 1])
    b(cream, 0, 0.91, 1.49, 0.097, 2.04, 0.08, sign * 0.62);
  b(cream, 0, 2.13, 1.3, 3.5, 0.12, 0.15);
  b(cream, 0, 2.73, 1.32, 0.82, 0.77, 0.12);
  b(0xffb739, 0, 2.71, 1.4, 0.67, 0.56, 0.07);
  b(0x824130, 0, 2.71, 1.46, 0.061, 0.56, 0.06);
  b(0x824130, 0, 2.71, 1.46, 0.67, 0.055, 0.06);
  b(roof, 0, 3.94, 0, 0.27, 0.27, 3.18);
  b(0xae5940, -1, 3.55, -0.75, 0.44, 1.55, 0.45);
  b(cream, -1, 4.29, -0.75, 0.51, 0.14, 0.53);
}
export function landscape() {
  const ground = new Model(),
    items = new Model();
  let seed = 175;
  const rng = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  // The farm sits between the upper meadow and two banks of a narrow river.
  for (const [x, z, w, d] of [
    [-12, -9, 39, 30],
    [22, 0, 23, 59],
    [0, 18, 55, 19],
  ]) {
    ground.box(0xba743a, x, -0.61, z, w, 1, d);
    ground.box(0x92c443, x, -0.102, z, w, 0.2, d);
  }
  for (let i = -28; i < 28; i++) {
    const d = rng() * 1.5;
    ground.box(0x7bb338, i, -0.1, 5.5, 1.01, 0.212, d);
    ground.box(0xa8d242, i, -0.1, 9, 1.01, 0.215, 1.2 + rng());
    if (i % 3 === 0)
      items.rock(0xaaa494, i - 0.6, -0.17, 6.2 + d * 0.2, 0.39, 0.28, 0.37);
    if (i < 5) {
      ground.box(0xa6ce46, 7.2, -0.1, i, 0.62 + rng(), 0.213, 1.01);
      ground.box(0x80bb3b, 10.8, -0.1, i, 1.46 + rng(), 0.214, 1.01);
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = rng() * 40 - 20,
      z = rng() * 29 - 16;
    if (
      (x > -7 && x < 10 && z > -7 && z < 9) ||
      (x > 7 && x < 11) ||
      (z > 5.9 && z < 8.7)
    )
      continue;
    if (i % 3 === 0)
      fruitTree(
        items,
        x,
        z,
        1.65 + rng() * 2.4,
        [0x257d48, 0x3e963d, 0x629c36][(i % 7) % 3],
      );
    else
      ground.cylinder(
        i % 2 ? 0xa2cf44 : 0x8cbb38,
        x,
        0.008,
        z,
        0.5 + rng(),
        0.68,
        0.016,
      );
  }
  ground.box(0xe7b364, -0.1, 0.006, 1.04, 8.14, 0.03, 7.6);
  for (let i = 0; i < 200; i++) {
    const x = rng() * 16 - 9,
      z = rng() * 12 - 6;
    if (Math.abs(x) < 4.2 && z > -2.8 && z < 4.9) continue;
    ground.box(
      i % 4 === 0 ? 0xe3ea64 : 0x78ac34,
      x,
      0.043,
      z,
      0.13 + rng() * 0.21,
      0.026,
      0.13,
      0,
      i,
      0,
    );
    if (i % 4 === 1) {
      ground.cylinder(0x699237, x, 0.14, z, 0.027, 0.04, 0.21, 4);
      ground.rock(i % 3 === 1 ? cream : 0xffbc34, x, 0.26, z, 0.12, 0.09, 0.12);
    }
  }
  for (let i = 0; i < 15; i++)
    items.box(
      i % 2 ? oak : 0xe8ae6c,
      -4.8,
      0.093,
      5.42 + i * 0.27,
      1.85,
      0.21,
      0.24,
    );
  for (const x of [-5.66, -3.96]) fence(items, x, 5.44, 4, false);
  for (const sign of [-1, 1]) {
    fence(items, 4.19 * sign, -0.44, 4, false);
    fence(items, sign < 0 ? -3.6 : 1.62, 4.89, 2);
  }
  for (let j = 0; j < 3; j++)
    fence(items, -5.88, -6.22 + j * 0.11, j === 0 ? 12 : 0);
  cottage(items, -2.46, -4.38, 1, red, 0x26415b);
  items.cylinder(0xffecc4, 0.34, 1.26, -5.1, 0.78, 0.84, 2.58, 12);
  for (const y of [0.35, 1.23, 2.32])
    items.cylinder(0xe46e3b, 0.34, y, -5.1, 0.87, 0.87, 0.13, 12);
  items.cylinder(red, 0.34, 2.92, -5.1, 0.08, 0.98, 0.9, 12);
  // Old mill
  items.cylinder(cream, 2.7, 1.46, -4.76, 0.55, 0.93, 3.06, 9);
  items.cylinder(0x725445, 2.7, 0.35, -4.76, 0.91, 0.95, 0.62, 9);
  items.cylinder(0xe84e29, 2.7, 3.25, -4.76, 0.09, 0.88, 0.81, 9);
  items.box(0x488586, 2.7, 0.86, -3.99, 0.52, 1.2, 0.15);
  for (const x of [-5.7, 5.87])
    fruitTree(items, x, -4.3, x < 0 ? 3.72 : 3.4, 0x559e30, true);
  fruitTree(items, -6.6, -1.4, 2.61, 0x50ab3f, true);
  fruitTree(items, -6.34, 3.75, 2.48, 0x3f9a46);
  fruitTree(items, 6.15, 4.13, 2.71, 0x58a334, true);
  for (let i = 0; i < 4; i++)
    items.box(
      straw,
      -4.9 + (i % 2) * 0.77,
      0.35 + Math.floor(i / 2) * 0.67,
      -2.35,
      0.72,
      0.64,
      0.81,
    );
  for (let j = 0; j < 3; j++) {
    items.box(timber, 4.59 + j * 0.53, 0.31, -2.13, 0.52, 0.59, 0.7);
    items.box(0x843622, 4.59 + j * 0.53, 0.64, -2.13, 0.41, 0.065, 0.68);
    for (let k = 0; k < 4; k++)
      items.rock(
        j === 1 ? straw : 0xff3526,
        4.59 + j * 0.53 + (k % 2) * 0.22 - 0.11,
        0.72,
        -2.25 + Math.floor(k / 2) * 0.23,
        0.13,
        0.13,
        0.13,
      );
  }
  for (const x of [4.28, 5.91])
    items.cylinder(timber, x, 1, -2.52, 0.061, 0.061, 2);
  for (let i = 0; i < 7; i++)
    items.box(
      i % 2 ? cream : red,
      4.23 + i * 0.29,
      1.93,
      -2.31,
      0.29,
      0.14,
      1.38,
      0.27,
    );
  return [ground.mesh(), items.mesh()];
}
export function rotor() {
  const m = new Model();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    m.box(
      timber,
      0.95 * Math.sin(a),
      0.95 * Math.cos(a),
      0,
      0.12,
      2.01,
      0.12,
      0,
      0,
      -a,
    );
    m.box(
      cream,
      1.34 * Math.sin(a),
      1.34 * Math.cos(a),
      0.03,
      0.46,
      1.08,
      0.09,
      0,
      0,
      -a,
    );
    m.box(
      red,
      1.71 * Math.sin(a),
      1.71 * Math.cos(a),
      0.1,
      0.48,
      0.21,
      0.07,
      0,
      0,
      -a,
    );
  }
  m.rock(0xdb8837, 0, 0, 0.1, 0.24, 0.24, 0.21);
  return m.mesh();
}
export function seedling(type: number) {
  const m = new Model();
  for (let j = 0; j < 9; j++) {
    const x = ((j % 3) - 1) * 0.68,
      z = (Math.floor(j / 3) - 1) * 0.59;
    const h = 1 + Math.sin(j * 2.1) * 0.085;
    if (type === 0) {
      for (const d of [-1, 0, 1]) {
        const x0 = x + d * 0.15;
        m.cylinder(
          0xe19a1e,
          x0,
          0.42 * h,
          z,
          0.042,
          0.048,
          0.88 * h,
          4,
          d * 0.12,
        );
        m.rock(
          j % 2 ? 0xffdd41 : 0xffb720,
          x0,
          0.8 * h + d * 0.087,
          z,
          0.096,
          0.28,
          0.09,
        );
        m.rock(0xffe884, x0, 0.94 * h + d * 0.087, z, 0.073, 0.156, 0.075);
      }
    }
    if (type === 1)
      m.cylinder(crops[type].paint, x, 0.17, z, 0.22, 0.082, 0.44, 7);
    if (type === 2)
      for (let k = 0; k < 6; k++)
        m.rock(
          k % 2 ? 0xf37b17 : crops[type].paint,
          x + Math.cos((k * Math.PI) / 3) * 0.13,
          0.22,
          z + Math.sin((k * Math.PI) / 3) * 0.13,
          0.19,
          0.27,
          0.18,
        );
    if (type === 3) {
      m.rock(0x45872c, x, 0.19, z, 0.31, 0.21, 0.31);
      for (const d of [-1, 1])
        m.rock(
          crops[type].paint,
          x + d * 0.15,
          0.29,
          z + 0.15,
          0.128,
          0.17,
          0.15,
        );
    }
    if (type !== 0)
      for (const s of [-1, 1])
        m.rock(
          type === 1 ? 0x69b125 : 0x439638,
          x + s * 0.1,
          0.46 + (type === 1 ? 0.074 : 0),
          z,
          0.094,
          type === 1 ? 0.27 : 0.16,
          0.12,
        );
  }
  return m.mesh();
}
export function bed(wet: boolean, locked = false) {
  const m = new Model();
  m.box(locked ? 0x719e32 : 0x794226, 0, 0.07, 0, 2.43, 0.16, 2.16);
  m.box(
    locked ? 0x9ac947 : wet ? 0x51291e : 0x97502b,
    0,
    0.151,
    0,
    2.38,
    0.044,
    2.1,
  );
  for (let j = 0; j < 4; j++)
    m.box(
      locked ? 0x8fbd35 : wet ? 0x80361f : 0xb86935,
      (j - 1.5) * 0.56,
      0.2,
      0,
      0.36,
      0.076,
      1.93,
    );
  if (locked) {
    for (const d of [-1, 1])
      for (const v of [-1, 1])
        m.cylinder(oak, d * 1.11, 0.29, v * 0.96, 0.07, 0.083, 0.33, 5);
    for (let i = 0; i < 6; i++)
      m.rock(
        i % 2 ? 0xeeefe1 : straw,
        0.65 * Math.cos(i * 3),
        0.29,
        0.69 * Math.sin(i * 4),
        0.106,
        0.086,
        0.12,
      );
  }
  return m.mesh();
}
export function hen() {
  const m = new Model();
  m.box(cream, 0, 0.43, 0, 0.47, 0.47, 0.58);
  m.box(0xfff9e3, 0, 0.67, 0.23, 0.42, 0.42, 0.43);
  m.box(0xe53719, 0, 0.93, 0.23, 0.11, 0.16, 0.31);
  for (const s of [-1, 1]) {
    m.box(0xf7d9bf, 0.24 * s, 0.43, 0, 0.1, 0.26, 0.41);
    m.box(straw, s * 0.14, 0.17, 0.07, 0.073, 0.28, 0.07);
    m.box(0x331824, s * 0.137, 0.72, 0.45, 0.048, 0.068, 0.039);
  }
  m.box(straw, 0, 0.62, 0.51, 0.15, 0.1, 0.22);
  return m.mesh();
}
export function basket(color: number) {
  const m = new Model();
  for (let i = 0; i < 2; i++) {
    const x = i ? -2.6 : 2.6;
    m.box(timber, x, 0.31, 5.18, 1.9, 0.48, 0.56);
    for (let j = -2; j <= 2; j++) {
      m.cylinder(0x338235, x + j * 0.36, 0.55, 5.17, 0.06, 0.065, 0.54);
      m.rock(
        color,
        x + j * 0.36,
        0.86 + Math.sin(j) * 0.087,
        5.17,
        0.23,
        0.24,
        0.22,
      );
    }
  }
  return m.mesh();
}
