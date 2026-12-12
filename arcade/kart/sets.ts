import * as T from "three";
import { landscape, peak, pine, tower, type Site } from "../drift/scenery";
import type { Model } from "../kit/scene";
import type { Ribbon } from "../drift/ribbon";

function palm(m: Model, { x, z, i }: Site) {
  const h = 6 + (i % 4);
  m.cylinder(0xffd782, x, -0.38, z, 5, 6.2, 1.35, 10);
  m.cylinder(0xa85835, x, h / 2, z, 0.27, 0.47, h, 7, 0.086);
  for (let j = 0; j < 6; j++) {
    const a = (j * Math.PI) / 3 + i;
    const leaf = new T.DodecahedronGeometry(1).scale(0.93, 0.43, 2.24);
    m.add(
      leaf,
      j % 2 ? 0x18b45b : 0x3dd862,
      x - 0.32 + Math.sin(a) * 1.62,
      h + 0.24 - (j % 2) * 0.58,
      z + Math.cos(a) * 1.62,
      0.32,
      a,
    );
  }
  m.rock(0xff934a, x - 0.46, h - 0.39, z, 0.62, 0.53, 0.68);
  for (let j = 0; j < 3; j++)
    m.rock(0x1d9c69, x + j - 1, 0.39, z + 2, 0.74, 0.7 + j * 0.22, 0.86);
}
function chalet(m: Model, p: Site) {
  const { x, z, i } = p;
  if (i % 3 === 1) return pine(m, p);
  const color = i % 2 ? 0xc43842 : 0x346d8a;
  m.box(0xffebbe, x, 2, z, 6, 5, 6);
  m.box(0x994e3c, x, 1.27, z, 6.1, 0.37, 6.1);
  m.box(color, x, 4.38, z, 6.1, 0.51, 6.1);
  for (const side of [-1, 1]) {
    m.box(color, x + side * 1.83, 5.87, z, 4.8, 0.57, 7.3, 0, 0, -side * 0.57);
    m.box(
      0xfffcfa,
      x + side * 1.83,
      6.18,
      z,
      4.94,
      0.49,
      7.4,
      0,
      0,
      -side * 0.57,
    );
    for (const k of [-1, 1]) {
      m.box(0x833b32, x + side * 3.05, 2.6, z + k * 1.55, 0.28, 1.87, 1.52);
      m.box(0xffb02a, x + side * 3.07, 2.6, z + k * 1.55, 0.33, 1.34, 1.1);
      m.box(0x712c43, x + k * 1.45, 2.6, z + side * 3.04, 1.31, 1.68, 0.23);
    }
  }
  m.box(0x652d48, x + 1.64, 6.31, z, 1, 3, 1);
}
function volcano(m: Model, { x, z, i }: Site) {
  const h = 5 + (i % 5) * 2.5;
  m.cylinder(0x49253e, x, h * 0.5 - 0.5, z, 2, 6, h, 7);
  m.cylinder(0xff6510, x, h - 0.61, z, 2, 2.72, 1.9, 7);
  m.cylinder(0xffca26, x, h + 0.2, z, 1.81, 1.85, 0.34, 7);
  for (let j = 0; j < 4; j++)
    m.rock(
      j % 2 ? 0xffcc36 : 0xa73f31,
      x + Math.sin(j * 12 + i) * 1.3,
      h + 2 + j * 1.1,
      z + Math.cos(j + i) * 1.7,
      0.42,
      0.58,
      0.42,
    );
}
function temple(m: Model, { x, z, i }: Site) {
  for (let j = 0; j < 4; j++)
    m.box(
      j === 3 ? 0x7e9e46 : 0xad8056,
      x,
      j - 0.38,
      z,
      9 - 0.45 * j,
      1,
      9 - 0.45 * j,
    );
  for (const side of [-1, 1])
    for (const k of [-1, 1]) {
      const px = x + side * 2.6,
        pz = z + k * 2.6,
        h = i % 3 === 1 && k === side ? 3 : 7;
      m.cylinder(0xf7d68d, px, h / 2 + 3, pz, 0.64, 0.81, h, 8);
      m.box(0xd38d47, px, h + 2.71, pz, 1.78, 0.64, 1.81);
      m.box(0x628038, px, h + 3.18, pz, 1.82, 0.36, 1.81);
    }
  if (i % 3 !== 1) {
    m.box(0xebbe71, x, 10.69, z, 8, 0.87, 8);
    m.cylinder(0xffb628, x, 12.3, z, 0, 4.93, 2.7, 4);
  }
}
function cloud(m: Model, { x, z, i }: Site) {
  for (let j = 0; j < 3; j++)
    m.rock(0xfff5fc, x + j * 3, (i % 13) - (j % 2) * 2, z + j, 4, 3, 4);
}
function island(m: Model, p: Site) {
  const { x, z, i } = p,
    h = (i % 9) + 1;
  m.cylinder(0x7650ad, x, h - 5, z, 6, 0.32, 9, 8);
  m.cylinder(0xffd397, x, h - 0.5, z, 5.92, 6.06, 0.52, 8);
  m.cylinder(0x58d396, x, h, z, 6, 6, 0.56, 8);
  for (let j = 0; j < 3; j++) {
    m.cylinder(0x87447a, x + j * 2 - 1, h + 1, z + j, 0.19, 0.35, 2, 6);
    m.rock(
      j % 2 ? 0xff78ae : 0xf89cde,
      x + j * 2 - 1,
      h + 2.7,
      z + j,
      1.39,
      1.85,
      1.39,
    );
  }
}
export function world(r: Ribbon) {
  const { theme, width: w } = r.track.profile,
    m = r.model;
  switch (theme) {
    case "island":
      landscape(r, palm, (m, p) => {
        if (p.i % 3 === 0) palm(m, p);
      });
      break;
    case "alpine":
      landscape(r, chalet, peak);
      break;
    case "city":
      landscape(r, tower, tower, 18);
      break;
    case "lava":
      landscape(r, volcano, volcano, 20);
      break;
    case "ruins":
      landscape(r, temple, (m, p) => (p.i % 3 ? pine(m, p) : temple(m, p)), 21);
      break;
    case "sky":
      landscape(r, island, cloud, 20);
      break;
  }
  for (let s = 0; s < r.track.length; s += 11) {
    const turn = r.track.turn(s, 12),
      side = Math.sign(turn) || 1,
      x = (w + 1.46) * side;
    if (Math.abs(turn) > 0.28) {
      const p = r.track.at(s, x),
        a = p.yaw - side * 0.44;
      m.box(0x412356, p.x, 1.3, p.z, 2.4, 1.68, 0.3, 0, a);
      for (const k of [-1, 1])
        m.box(
          0xfff24f,
          p.x,
          1.31 + k * 0.29,
          p.z,
          1.29,
          0.39,
          0.36,
          0,
          a,
          k * side * 0.52,
        );
    } else {
      r.box(0xffeaca, s, x, 1.75, 0.12, 4.52, 0.12);
      r.box(
        s % 2 ? 0xff3152 : 0x19c688,
        s,
        x + side * 0.58,
        3.47,
        1.27,
        1,
        0.16,
      );
    }
    if (theme === "island" || theme === "lava")
      for (let j = 0; j < 4; j++)
        r.box(
          theme === "island" ? 0x8cffff : 0xffb52e,
          s + j,
          x + side * (3 + j),
          -0.67,
          0.24,
          0.04,
          2.8,
        );
  }
}
