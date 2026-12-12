import { Model, ink } from "../kit/scene";
import { isles, nodes } from "./sim";
import * as T from "three";
const sand = 0xffce79,
  drift = 0xa55532,
  wood = 0xdc8945,
  coral = 0xff5840;
const twopi = Math.PI * 2;
export function ground() {
  const m = new Model();
  isles.forEach(({ x, z, r }, k) => {
    const colors = [0x88ca3b, 0x63c49d, 0x90d553];
    m.cylinder(0xede4ab, x, -1.36, z, r - 0.04, r + 1.1, 1.07, 29);
    m.cylinder(sand, x, -0.49, z, r - 0.08, r + 0.18, 0.88, 26);
    m.cylinder(colors[k], x, -0.18, z, r - 0.77, r - 0.34, 0.36, 22);
    for (let i = 0; i < 155; i++) {
      const a = i * 3.7,
        b = (1 + Math.cos(i * 173 + k * 48)) / 2;
      const range = r - 0.78 - b * 1.65;
      const u = x + Math.cos(a) * range,
        v = z + Math.sin(a) * range;
      if (i % 6 === 0) {
        const c = [0x64ad35, 0x47a992, 0x6ebc43][k];
        m.cylinder(c, u, 0.002, v, 0.25 + b * 0.35, 0.29, 0.006, 7);
        if (i % 18 === 0) {
          m.rock(0x237e46, u, 0.11, v, 0.31, 0.19, 0.36);
          for (let j = -1; j < 2; j++)
            m.rock(
              [0xffdb3c, coral, 0xff8eca][k],
              u + j * 0.12,
              0.26,
              v + j * 0.08,
              0.08,
              0.082,
              0.08,
            );
        }
      } else if (i % 7 === 0) {
        const ux = x + Math.cos(a) * (r + b),
          uz = z + Math.sin(a) * (r + b);
        m.rock(
          k === 1 ? 0x687793 : 0xd29c67,
          ux,
          -1.55,
          uz,
          0.59,
          0.28 + 0.26 * b,
          0.42,
        );
        m.rock(0xffd88b, ux + 0.36, -1.62, uz - 0.2, 0.31, 0.32, 0.31);
      } else {
        m.box(
          i % 3 ? 0xafd854 : 0xe0ef86,
          u,
          0.014,
          v,
          0.085,
          0.03,
          0.03,
          0,
          a,
        );
        if (i % 4 === 0)
          m.rock(
            0xfff1bb,
            x + (r - 0.25) * Math.cos(a),
            -0.03,
            z + (r - 0.25) * Math.sin(a),
            0.14,
            0.084,
            0.09,
          );
      }
    }
  });
  return m.mesh();
}
export function explorer() {
  const m = new Model();
  for (const s of [-1, 1]) {
    m.rock(0x693930, s * 0.15, 0.12, 0.06, 0.137, 0.13, 0.21);
    m.cylinder(0x38497a, s * 0.144, 0.3, 0, 0.115, 0.095, 0.26);
    m.rock(0xffb076, 0.34 * s, 0.56, 0.02, 0.105, 0.19, 0.12);
  }
  m.cylinder(0x1b8c92, 0, 0.56, 0, 0.28, 0.31, 0.45);
  m.rock(drift, 0, 0.61, -0.22, 0.26, 0.31, 0.21);
  m.cylinder(coral, 0, 0.81, 0, 0.32, 0.33, 0.1);
  m.rock(0x853923, 0, 1.06, -0.04, 0.44, 0.4, 0.41);
  m.rock(0xffba7a, 0, 1.08, 0.11, 0.38, 0.362, 0.36);
  for (const s of [-1, 1]) {
    m.rock(ink, 0.14 * s, 1.09, 0.43, 0.048, 0.083, 0.046);
    m.rock(0xff836a, 0.24 * s, 1, 0.348, 0.075, 0.04, 0.047);
  }
  m.cylinder(0xffdc63, 0, 1.36, 0, 0.62, 0.66, 0.081, 16);
  m.cylinder(0xffb237, 0, 1.516, 0, 0.31, 0.414, 0.28, 14);
  m.cylinder(coral, 0, 1.45, 0, 0.406, 0.427, 0.076, 14);
  return m.mesh();
}
function frond(m: Model, a: number, h: number, color: number) {
  const geo = new T.BufferGeometry();
  const positions = [
    0, 0, 0, 0.32, 0.28, 0.6, 0, 0.39, 0.63, -0.32, 0.28, 0.6, 0, -0.15, 1.32,
  ];
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 4, 2, 3]);
  m.add(geo, color, 0.19, h, 0, 0, a);
}
export function thing(k: number, region: number) {
  const m = new Model();
  if (k === 0) {
    for (let i = 0; i < 6; i++)
      m.cylinder(
        i % 2 ? 0x994a2a : drift,
        0.04 * i,
        0.16 + i * 0.3,
        0,
        0.14,
        0.195,
        0.34,
        8,
        -0.12,
      );
    for (let i = 0; i < 8; i++)
      frond(
        m,
        (i * twopi) / 8,
        1.8 + (i % 2) * 0.14,
        [0x147745, 0x44b839, 0x8de337][i % 3],
      );
    for (let i = 0; i < 3; i++)
      m.rock(
        region === 2 ? coral : 0x904729,
        0.16 + i * 0.18,
        1.79 + 0.05 * i,
        0.22,
        0.18,
        0.19,
        0.16,
      );
  } else if (k === 1 || k === 2) {
    m.rock(k === 1 ? 0x626984 : 0x336578, 0, 0.27, 0, 0.72, 0.45, 0.54);
    m.rock(0x9599ab, 0.12, 0.4, -0.07, 0.47, 0.46, 0.44);
    m.rock(0x73778a, 0.5, 0.13, 0.23, 0.32, 0.215, 0.29);
    if (k === 2)
      for (const s of [-1, 0, 1])
        m.cylinder(
          s ? 0x31f0af : 0x68ffe9,
          0.2 * s,
          0.85,
          0.07,
          0.04,
          0.17,
          s ? 0.72 : 1.2,
          5,
          -0.45 * s,
        );
  } else if (k === 3) {
    m.rock(0x157891, 0, 0.11, 0, 0.59, 0.08, 0.5);
    m.rock(0xff9359, 0.04, 0.35, 0.02, 0.34, 0.19, 0.16);
    m.cylinder(coral, -0.32, 0.35, 0, 0.18, 0.04, 0.23, 3, 1.57);
    m.rock(ink, 0.22, 0.41, 0.15, 0.04, 0.048, 0.04);
  } else {
    m.cylinder(0xb19f53, 0, 0.016, 0, 0.44, 0.45, 0.03, 7);
    for (let j = 0; j < 5; j++)
      m.box(
        j % 2 ? sand : 0xfdbb66,
        0.06 * Math.sin(j),
        0.056,
        0.06 * Math.cos(j),
        0.38,
        0.07,
        0.11,
        0.14,
        j * 1.26,
      );
  }
  return m.mesh();
}
export function structure(i: number) {
  const m = new Model();
  if (i === 0) {
    for (let j = 0; j < 9; j++)
      m.rock(
        0x6e6977,
        Math.cos(0.7 * j) * 0.56,
        0.134,
        Math.sin(0.7 * j) * 0.56,
        0.19,
        0.14,
        0.16,
      );
    for (let j = 0; j < 4; j++)
      m.box(drift, 0, 0.18 + j * 0.06, 0, 0.87, 0.14, 0.176, 0, j * 1.63);
    m.rock(coral, 0, 0.46, 0, 0.46, 0.36, 0.48);
    m.cylinder(0xffc13e, 0, 0.74, 0, 0.04, 0.31, 0.91);
  } else if (i === 2 || i === 5) {
    const d = i === 2 ? 1 : -1;
    for (let j = 0; j <= 10; j++) {
      const u = d * j * 0.43;
      m.box(
        j % 2 ? wood : 0xebad5a,
        i === 2 ? u : 0,
        -0.1,
        i === 2 ? 0 : u,
        i === 2 ? 0.4 : 2.24,
        0.2,
        i === 2 ? 2.24 : 0.4,
      );
      if (j % 5 === 0)
        for (const s of [-1, 1])
          m.cylinder(
            drift,
            i === 2 ? u : s * 1.07,
            -0.5,
            i === 2 ? s * 1.07 : u,
            0.1,
            0.11,
            2.13,
          );
    }
  } else if (i === 7) {
    m.cylinder(drift, 0, 0.17, 0, 1.17, 0.61, 0.46, 8);
    m.cylinder(wood, 0, 0.43, 0, 1.21, 1.21, 0.13, 8);
    m.cylinder(drift, 0, 1.52, 0, 0.062, 0.12, 2.54);
    for (let j = 0; j < 5; j++)
      m.box(
        j % 2 ? coral : 0xfff6dd,
        (4 - j) * 0.12,
        1 + j * 0.33,
        0,
        1.03 - j * 0.19,
        0.35,
        0.091,
      );
  } else if (i === 6) {
    for (const s of [-1, 1]) {
      m.box(0xef673c, s * 0.57, 0.82, 0, 0.16, 2.24, 2.06, 0, 0, 0.601 * s);
      m.box(0xffb249, s * 0.57, 0.82, 1.03, 0.19, 2.24, 0.16, 0, 0, 0.601 * s);
    }
    m.cylinder(0x5d3630, 0, 0.8, 0, 0.055, 0.09, 1.69);
    m.box(wood, 0, 0.046, 0, 2.22, 0.12, 2.1);
  } else {
    m.box(wood, 0, 0.68, 0, 1.32, 0.21, 0.73);
    for (const s of [-1, 1]) m.box(drift, 0.44 * s, 0.31, 0, 0.22, 0.65, 0.41);
    m.rock(
      i === 1 ? 0x788692 : i === 3 ? 0x3ec287 : 0xffc63a,
      0.22,
      0.83,
      0.032,
      0.29,
      0.21,
      0.22,
    );
    m.cylinder(drift, -0.36, 0.93, 0.06, 0.066, 0.078, 1.22, 7, 0.35);
  }
  return m.mesh();
}
export function gull() {
  const m = new Model();
  m.rock(0xfff7da, 0, 0.03, 0, 0.16, 0.14, 0.33);
  m.rock(0xfff9ea, 0, 0.16, 0.17, 0.15, 0.16, 0.17);
  m.cylinder(0xffaf32, 0, 0.16, 0.34, 0.02, 0.08, 0.18, 5, 0, 1.56);
  for (const s of [-1, 1]) {
    m.rock(ink, 0.097 * s, 0.2, 0.28, 0.028, 0.034, 0.028);
    m.box(0xf1fff8, s * 0.3, 0.14, 0, 0.46, 0.068, 0.22, 0, 0, 0.36 * s);
    m.box(ink, 0.572 * s, 0.18, -0.028, 0.21, 0.046, 0.18, 0, 0, -0.45 * s);
  }
  return m.mesh();
}
