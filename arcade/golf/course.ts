import * as T from "three";
import { Model, ink } from "../kit/scene";
import { pine } from "../kit/island";
import { height, type Hole } from "./sim";
export function course(h: Hole, index: number) {
  const theme = Math.floor(index / 3);
  const m = new Model(),
    border = 0xffebbc;
  const colors = [
    [0x60bc35, 0x8acd37],
    [0x22ac76, 0x4ec58a],
    [0x6eacda, 0xa5d7f3],
  ][theme];
  m.box(0x964737, 0, -1.45, 0, 9.1, 1.1, 13.1);
  m.box(0xe1874e, 0, -0.65, 0, 8.8, 0.77, 12.8);
  for (let j = 0; j < 60; j++) {
    const z = j * 0.2 - 5.9,
      base = height(h, z);
    for (let i = 0; i < 8; i++) {
      const x = i - 3.5;
      const water = h.barriers.some(
        ([cx, cz, w, d, k]) =>
          k === "water" && Math.abs(x - cx) < w / 2 && Math.abs(z - cz) < d / 2,
      );
      m.box(
        water ? 0x0994de : colors[(i + Math.floor(j / 5)) % 2],
        x,
        base - 0.24,
        z,
        1,
        0.48,
        0.2,
      );
    }
    for (const s of [-1, 1]) m.box(border, 4.17 * s, base, z, 0.34, 0.62, 0.2);
  }
  for (const s of [-1, 1]) {
    m.box(border, 0, height(h, s * 6), s * 6.17, 8.68, 0.62, 0.34);
    for (let i = 0; i < 5; i++) {
      const x = s * (5.2 + (i % 2) * 0.49),
        z = i * 3 - 6;
      m.box(0xbb6e46, x, -1.15, z, 2, 1.56, 2.6);
      m.box(colors[0], x, -0.38, z, 2.12, 0.34, 2.73);
      if (i > 0 || s > 0)
        pine(
          m,
          x,
          -0.21,
          z,
          1.5 + (i % 3) * 0.54,
          theme === 2
            ? [0x294988, 0x89c5ea, 0xf5ffff]
            : theme === 1
              ? [0x974538, 0xf1813d, 0xffbf42]
              : undefined,
        );
      m.box(0xff4d34, x + 0.54, 0.016, z + 0.81, 0.24, 0.39, 0.23);
    }
  }
  // A tiny mill and its moving sails mark the far end.
  m.box(0xef9751, -5.15, -0.8, -6.35, 2.9, 1.45, 3);
  m.box(0x74b643, -5.15, 0, -6.35, 2.94, 0.25, 3);
  m.box(0xffdfa3, -5.15, 1.05, -6.45, 1.65, 2, 1.52);
  m.box(0x663735, -5.15, 0.71, -5.67, 0.52, 1.19, 0.1);
  for (let i = 0; i < 4; i++)
    m.box(0xe34227, -5.15, 2.15 + i * 0.24, -6.45, 2.12 - i * 0.51, 0.29, 1.92);
  const sails = new Model();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    sails.box(
      0x844223,
      Math.cos(a) * 0.61,
      Math.sin(a) * 0.61,
      0,
      1.32,
      0.12,
      0.11,
      0,
      0,
      a,
    );
    sails.box(
      0xffefd6,
      Math.cos(a) * 0.95,
      Math.sin(a) * 0.95,
      0.06,
      0.76,
      0.32,
      0.085,
      0,
      0,
      a,
    );
  }
  sails.box(0xff9323, 0, 0, 0.18, 0.32, 0.32, 0.2);
  const rotor = sails.mesh();
  rotor.position.set(-5.15, 2.07, -5.4);
  for (let j = 0; j < 12; j++) {
    const x = (j % 2 === 0 ? -1 : 1) * (8.6 + Math.sin(j * 11) * 1.4),
      z = Math.floor(j / 2) * 4 - 10;
    m.box(0x4e7087, x, -1.46, z, 1.9, 0.96, 1.65);
    m.box(0x84be39, x, -0.84, z, 1.9, 0.4, 1.65);
    pine(m, x, -0.64, z, 2 + (j % 3) * 0.4);
  }
  const [x, z] = h.goal,
    y = height(h, z);
  m.cylinder(0xffffff, x, y + 0.019, z, 0.5, 0.5, 0.03, 24);
  m.cylinder(ink, x, y + 0.04, z, 0.415, 0.415, 0.025, 24);
  m.box(border, x, y + 1.08, z, 0.066, 2.16, 0.066);
  for (let i = 0; i < 5; i++)
    m.box(
      0xff2915,
      x + 0.12 + i * 0.18,
      y + 1.85,
      z,
      0.18,
      0.68 - i * 0.12,
      0.09,
    );
  m.box(0xffd967, x, y + 2.21, z, 0.135, 0.14, 0.135);
  const root = new T.Group();
  root.add(m.mesh(), rotor);
  const walls = h.barriers.map(([x, z, w, d, k]) => {
    const model = new Model();
    if (k !== "water") {
      model.box(k ? 0xed4933 : 0x1666af, 0, 0.33, 0, w, 0.66, d);
      for (let i = 0.25; i < w; i += 0.46)
        model.box(border, i - w / 2, 0.68, 0, 0.18, 0.05, d);
    } else model.box(0x008dde, 0, 0.02, 0, w, 0.04, d);
    const wall = model.mesh();
    wall.position.set(x, height(h, z), z);
    root.add(wall);
    return wall;
  });
  return { root, walls, rotor };
}
