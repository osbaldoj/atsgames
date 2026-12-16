import * as T from "three";
import { Model } from "../kit/scene";
import { districts } from "./districts";

const pearl = 0xfff1d3,
  iron = 0x262341,
  coral = 0xe53b39,
  gold = 0xffb532;
type Site = {
  m: Model;
  side: number;
  index: number;
  rng: () => number;
  moving: T.Group;
};
type Builder = (site: Site) => void;
function rotor(
  site: Site,
  x: number,
  y: number,
  z: number,
  speed: number,
  part: Model,
) {
  const mesh = part.mesh();
  mesh.position.set(x, y, z);
  mesh.userData.spin = speed;
  site.moving.add(mesh);
}
function cactus(m: Model, x: number, z: number) {
  const leaf = 0x237465;
  m.cylinder(leaf, x, 1.75, z, 0.36, 0.44, 3.6, 7);
  m.rock(0x50945a, x, 3.55, z, 0.39, 0.35, 0.39);
  for (const s of [-1, 1]) {
    const y = 1.6 + s * 0.42;
    m.box(leaf, x + s * 0.58, y, z, 1.12, 0.48, 0.5);
    m.cylinder(0x368462, x + s * 1.05, y + 0.52, z, 0.24, 0.28, 1.47, 6);
    m.rock(coral, x + s * 1.05, y + 1.33, z, 0.24, 0.18, 0.21);
  }
}
function lighthouse(m: Model, x: number, z: number) {
  for (let i = 0; i < 5; i++)
    m.cylinder(
      i % 2 ? coral : pearl,
      x,
      1.5 + i * 3,
      z,
      2.34 - i * 0.26,
      2.6 - i * 0.26,
      3,
      10,
    );
  m.cylinder(iron, x, 15, z, 2, 2, 0.5, 10);
  m.cylinder(0xffdb68, x, 16.3, z, 1.18, 1.18, 2.16);
  for (const dx of [-1, 1]) m.box(iron, x + dx, 16.22, z + 0.7, 0.2, 2.25, 0.2);
  m.cylinder(coral, x, 18, z, 0.2, 2.12, 1.64);
  m.box(pearl, x, 19.4, z, 0.12, 1.58, 0.12);
}
const wind: Builder = (site) => {
  const { m, side: s, index, rng } = site;
  const x = s * (14 + rng() * 3),
    z = s * 13;
  const blades = new Model();
  m.cylinder(pearl, x, 8, z, 0.44, 0.93, 16, 9);
  m.cylinder(coral, x, 4, z, 0.82, 0.85, 1.15);
  for (let j = 0; j < 3; j++) {
    const angle = (j * Math.PI * 2) / 3 + index * 0.65;
    for (const [r, len, w, c] of [
      [4, 8, 0.68, pearl],
      [8.3, 0.74, 0.53, coral],
    ]) {
      blades.box(
        c,
        -Math.sin(angle) * r,
        Math.cos(angle) * r,
        0,
        w,
        len,
        0.27,
        0,
        0,
        angle,
      );
    }
  }
  blades.cylinder(iron, 0, 0, 0.1, 0.8, 0.86, 1, 10, 0, Math.PI / 2);
  blades.rock(coral, 0, 0, 0.6, 0.6, 0.6, 0.65);
  rotor(site, x, 16, z + 0.67, 0.62, blades);
  for (let i = 0; i < 4; i++) {
    const px = s * (10 + i * 2.7);
    for (let j = 0; j < 2; j++) {
      const pz = -s * 14 + j * 4;
      m.box(iron, px, 0.83, pz, 0.19, 1.67, 0.21);
      m.box(0x272e69, px, 1.77, pz, 2.57, 0.15, 3.84, 0.37);
      for (const offset of [-0.86, 0, 0.86])
        m.box(0x78beed, px + offset, 1.85, pz, 0.058, 0.03, 3.78, 0.37);
    }
  }
  cactus(m, s * 9.4, z - 6);
  for (let j = 0; j < 6; j++)
    m.rock(
      j % 2 ? 0xd77647 : 0xf6b559,
      s * (26 + rng() * 18),
      1,
      j * 10 - 25,
      13,
      5 + rng() * 10,
      12,
    );
};
const harbor: Builder = ({ m, side: s, index }) => {
  const steel = 0x903b41;
  m.box(0x4e4965, s * 15, 0.33, 0, 15, 0.8, 60);
  for (let j = 0; j < 6; j++)
    m.box(j % 2 ? gold : iron, s * 8, 0.74, j * 10 - 25, 0.9, 0.09, 9.9);
  for (let i = 0; i < 5; i++) {
    if ((i + index + (s + 1) / 2) % 3 === 0 || i === 2) continue;
    const z = i * 11 - 22;
    for (let j = 0; j < 1 + ((i + index) % 3); j++) {
      const x = s * 10.5,
        y = 2.2 + j * 3;
      m.box(
        [0xf15430, 0x28809a, 0xffbd42, 0x2960ad][(i + j + index) % 4],
        x,
        y,
        z,
        3.5,
        2.9,
        10.7,
      );
      for (let k = -4; k <= 4; k++)
        m.box(0x323455, x - s * 1.77, y, z + k, 0.1, 2.72, 0.08);
      for (const dx of [-0.7, 0.7])
        m.box(pearl, x + dx, y, z + 5.37, 0.09, 2.58, 0.09);
    }
  }
  if ((index % 2 ? 1 : -1) === s) {
    const x = s * 17;
    for (const dx of [-3, 3]) {
      m.box(steel, x + dx, 8, 0, 1, 16, 1.15);
      m.box(gold, x + dx, 15, 0, 0.86, 12, 0.85, 0, 0, dx * 0.11);
    }
    m.box(gold, x, 14, 0, 25, 1.05, 1.2);
    for (let i = -5; i <= 5; i++)
      m.box(
        steel,
        x + i * 2,
        15.25,
        0,
        0.25,
        2.34,
        0.3,
        0,
        0,
        i % 2 ? 0.95 : -0.95,
      );
    m.box(gold, x, 16, 0, 25, 0.37, 0.54);
    m.box(iron, x - s * 5.3, 13, 0, 2, 2.2, 2);
    m.box(0x9be9fa, x - s * 5.3, 13, 1.01, 1.77, 1, 0.1);
    m.box(iron, x - s * 9, 11.9, 0, 0.09, 4, 0.09);
    m.box(coral, x - s * 9, 9.85, 0, 2.68, 1.64, 4);
  } else {
    lighthouse(m, s * 18, 0);
    for (let i = 0; i < 7; i++)
      m.box(iron, s * 16, 0.91, (i - 3) * 1.7, 8, 0.12, 0.28, 0, 0.57);
  }
};
const sakura: Builder = ({ m, side: s, index, rng }) => {
  for (let i = 0; i < 6; i++) {
    const x = s * (9 + rng() * 3),
      z = i * 10 - 25,
      h = 4 + rng() * 2;
    m.box(iron, x, h * 0.55, z, 0.63, h * 1.2, 0.78, 0, 0, s * 0.15);
    for (const d of [-1, 1]) {
      m.box(iron, x + d, h - 1, z, 0.33, 3.3, 0.41, 0, 0, -d * 0.77);
      m.rock(
        d === 1 ? 0xff809c : 0xdb4578,
        x + d * 1.75,
        h + 0.45,
        z,
        3.21,
        1.74,
        3.6,
      );
      m.rock(0xffb8c9, x + d * 1.33, h + 1.59, z + 0.72, 2.92, 1.43, 3.1);
    }
    m.box(iron, s * 7.65, 1.19, z, 0.34, 2.49, 0.34);
    m.cylinder(0xff9856, s * 7.65, 2.87, z, 0.41, 0.41, 1.08);
    m.cylinder(iron, s * 7.65, 3.62, z, 0.11, 0.78, 0.49, 5);
    for (let j = 0; j < 8; j++)
      m.box(
        pearl,
        s * (6.95 + rng() * 3),
        0.02,
        z + rng() * 8,
        0.19,
        0.03,
        0.18,
      );
  }
  if (index % 2 === (s + 1) / 2) {
    const x = s * 19;
    for (let i = 0; i < 5; i++) {
      const y = i * 4,
        w = 6 - i * 0.72;
      m.box(0xaf2c40, x, y + 1.6, 0, w * 1.46, 3.2, w * 1.46);
      m.box(gold, x, y + 2, 0, w * 1.49, 1.11, w * 1.49);
      m.cylinder(iron, x, y + 3.75, 0, w * 0.55, w * 1.52, 1.9, 4);
    }
    m.cylinder(gold, x, 21, 0, 0.05, 0.48, 4);
  }
  m.box(coral, s * 7.56, 4.63, 0, 0.84, 9.26, 0.84);
  m.box(iron, s * 7.56, 1, 0, 0.95, 2, 0.95);
  if (s === 1) {
    m.box(coral, 0, 7.6, 0, 18, 0.46, 0.58);
    m.box(coral, 0, 9, 0, 20, 0.68, 0.81);
    m.box(iron, 0, 9.62, 0, 21, 0.56, 1.03);
    m.box(gold, 0, 8.25, 0.32, 1.22, 1.88, 0.34);
  }
};
const fjord: Builder = ({ m, side: s, rng }) => {
  for (let i = 0; i < 6; i++) {
    const x = s * (18 + rng() * 20),
      z = i * 10 - 26,
      h = 12 + rng() * 22;
    m.cylinder(0x344e91, x, h / 2, z, 1, 11, h, 5);
    m.cylinder(0xc5f3ff, x, h * 0.86, z, 0.1, 5.6, h * 0.48, 5);
    m.rock(0xd3f8ff, s * 9, 0.12, z, 2.1, 1.58, 6);
    for (let j = 0; j < 3; j++) {
      const y = 2 + rng() * 6;
      m.add(
        new T.OctahedronGeometry().scale(1, y, 1),
        j === 0 ? 0x7c72f8 : 0x46e2e5,
        s * (10 + j * 1.4),
        1,
        z,
        0,
        0,
        (j - 1) * 0.31,
      );
    }
    m.box(0x76f7ff, s * 6.57, 0.87, z, 0.29, 0.1, 6);
  }
};
const pier: Builder = (site) => {
  const { m, side: s, index } = site;
  const pink = 0xff3987,
    ice = 0x41f6ff;
  for (let i = 0; i < 5; i++) {
    const z = i * 12 - 24,
      c = i % 2 ? pink : ice;
    m.box(iron, s * 8, 4.04, z, 0.41, 8.08, 0.42);
    for (let j = 0; j < 6; j++)
      m.box(
        c,
        s * (9.4 + j * 0.15),
        -0.028,
        z + j * 0.45,
        0.58 + j * 0.52,
        0.022,
        0.21,
      );
    m.box(c, s * 7.74, 4.93, z, 0.28, 5.22, 0.44);
    m.box(c, s * 6.6, 0.93, z, 0.23, 0.14, 11.42);
    m.add(new T.TorusGeometry(1, 0.14, 5, 6), gold, s * 8, 8.56, z);
    m.box(c, s * (12 + i), -0.04, z, 5, 0.03, 0.41);
  }
  if ((index % 2 ? 1 : -1) !== s) {
    for (let j = 0; j < 4; j++) {
      const x = s * 15,
        z = j * 15 - 23;
      m.cylinder(iron, x, 1.9, z, 4, 4, 4);
      m.cylinder(j % 2 ? pink : ice, x, 5.7, z, 0.12, 5, 4);
      m.cylinder(gold, x, 3.9, z, 4.3, 4.3, 0.32);
      m.box(pearl, x, 7.92, z, 0.11, 2, 0.12);
      m.cylinder(j % 2 ? ice : pink, x, 1, z, 4.08, 4.08, 0.17);
      for (let k = 0; k < 8; k++) {
        const theta = (k * Math.PI) / 4;
        m.box(
          0xffba53,
          x + Math.cos(theta) * 3.86,
          2.32,
          z + Math.sin(theta) * 3.86,
          1.51,
          1.96,
          0.26,
          0,
          Math.PI / 2 - theta,
        );
      }
    }
    return;
  }
  const wheel = new Model(),
    x = s * 19;
  for (const d of [-1, 1])
    m.box(0x7362b4, x + d * 2.9, 6.5, 0, 0.93, 14.38, 0.84, 0, 0, d * 0.41);
  for (const [r, c] of [
    [10, pink],
    [9, ice],
    [2, gold],
  ])
    wheel.add(new T.TorusGeometry(r, 0.18, 4, 36), c, 0, 0, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      dx = -Math.sin(a),
      dy = Math.cos(a);
    wheel.box(i % 2 ? ice : pink, dx * 5, dy * 5, 0, 0.13, 10, 0.18, 0, 0, a);
    wheel.rock(i % 2 ? gold : pearl, dx * 10.5, dy * 10.5, 0, 0.94, 0.93, 0.86);
  }
  wheel.rock(gold, 0, 0, 0, 1.35, 1.35, 1.35);
  rotor(site, x, 13, 0, 0.14, wheel);
};
const builds: Record<(typeof districts)[number]["name"], Builder> = {
  Canyon: ({ m, side: s }) => {
    for (const z of [-18, 12]) cactus(m, s * 9.24, z);
  },
  Marina: ({ m, side: s, index }) => {
    if ((index % 2 ? 1 : -1) === s) lighthouse(m, s * 17, -17);
  },
  "Old Town": ({ m, side: s }) => {
    for (const z of [-19, 1, 21]) {
      m.box(0xd46c5a, s * 15, 3.4, z, 6, 7, 12);
      for (let i = 0; i < 5; i++)
        m.box(
          i % 2 ? coral : pearl,
          s * 11,
          3.84,
          z - 4 + i * 2,
          2.82,
          0.25,
          1.98,
          0,
          0,
          s * 0.25,
        );
      for (const y of [1.78, 5.5])
        m.box(y < 2 ? iron : gold, s * 11.96, y, z, 0.28, 1.7, 9);
      for (let i = 0; i < 5; i++)
        m.box(0x743954, s * 11.8, 3.36, z - 5 + i * 2.5, 0.25, 6.66, 0.34);
    }
  },
  Summit: ({ m, side: s, index }) => {
    if (index % 2 === 0)
      for (const z of [-15, 15]) {
        m.box(iron, s * 8, 5, z, 0.31, 10, 0.31);
        m.box(iron, s * 8, 9.94, z, 9, 0.31, 0.31);
        m.box(iron, s * 5, 9.97, z, 0.12, 0.12, 30);
        m.box(coral, s * 5, 8.32, z, 2.5, 2.24, 2.34);
        m.box(0x223e5d, s * 5, 8.62, z, 2.55, 0.93, 2.4);
      }
  },
  Midnight: ({ m, side: s }) => {
    for (let i = 0; i < 4; i++) {
      const c = i % 2 ? 0xff377e : 0x4be7ff;
      m.box(c, s * 6.57, 0.88, i * 15 - 22.5, 0.25, 0.09, 14.73);
      m.box(c, s * 9, 7, i * 15 - 22.5, 0.39, 14, 0.48, 0, 0, -s * 0.21);
    }
  },
  "Wind Farm": wind,
  Harbor: harbor,
  Sakura: sakura,
  Fjord: fjord,
  Pier: pier,
};
export function landmarks(type: number, site: Site) {
  builds[districts[type].name](site);
}
