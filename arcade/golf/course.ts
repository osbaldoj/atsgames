import { theme as world } from "./worlds";
import * as T from "three";
import { Model, ink } from "../kit/scene";
import {
  regions,
  tree,
  terrain,
  wildlife,
  pennant,
  shoreDetails,
} from "./islands";
import { height, type Hole } from "./sim";
export function course(h: Hole, index: number) {
  const theme = world(index);
  const m = new Model(),
    border = 0xffebbc;
  const colors = regions[theme].grass;
  shoreDetails(m, theme);
  terrain(m, h);
  m.box(0x964737, 0, -1.45, 0, 9.1, 1.1, 13.1);
  m.box(regions[theme].rock, 0, -0.65, 0, 8.8, 0.77, 12.8);
  const step = h.ramp ? 0.2 : 1;
  for (let j = 0; j < Math.round(12 / step); j++) {
    const z = (j + 0.5) * step - 6,
      base = height(h, z);
    for (let i = 0; i < 8; i++) {
      const x = i - 3.5;
      m.box(
        colors[(i + Math.floor(j * step)) % 2],
        x,
        base - 0.24,
        z,
        1,
        0.48,
        step,
      );
    }

    for (const s of [-1, 1]) {
      m.box(0x8e4834, 4.19 * s, base - 0.12, z, 0.41, 0.7, step);
      m.box(border, 4.17 * s, base + 0.26, z, 0.34, 0.15, step);
      m.box(0xf4aa50, 4.3 * s, base + 0.34, z, 0.09, 0.03, step);
      m.box(colors[0], 3.9 * s, base + 0.012, z, 0.2, 0.008, step);
    }
  }
  for (const s of [-1, 1]) {
    m.box(border, 0, height(h, s * 6), s * 6.17, 8.68, 0.62, 0.34);
    for (let i = 0; i < 5; i++) {
      const x = s * (5.2 + (i % 2) * 0.49),
        z = i * 3 - 6;
      m.box(0xbb6e46, x, -1.15, z, 2, 1.56, 2.6);
      m.box(colors[0], x, -0.38, z, 2.12, 0.34, 2.73);
      if (i > 0 || theme === 3 || theme === 5 || (theme === 0 && s > 0))
        tree(m, theme, x, -0.21, z, 1.5 + (i % 3) * 0.54, i);
      for (let k = 0; k < 3; k++) {
        const dx = x + 0.44 * Math.cos(k * 3.6);
        m.box(0x427836, dx, -0.035, z + 0.83, 0.045, 0.4, 0.08);
        m.box(
          [0xff4d34, 0xffd229, 0xfffaff][k],
          dx,
          0.18,
          z + 0.83,
          0.15,
          0.17,
          0.17,
        );
      }
      m.box(
        theme === 2 ? 0xd1efff : 0x35612e,
        x - 0.18,
        -0.192,
        z + 0.13,
        1.15,
        0.015,
        0.78,
      );
      m.box(0xffc35b, s * 4.17, height(h, z) + 0.42, z, 0.38, 0.28, 0.36);
      m.box(0xfff4ca, s * 4.17, height(h, z) + 0.59, z, 0.23, 0.14, 0.22);
    }
  }
  if (theme === 0) {
    // A tiny mill and its moving sails mark the far end.
    m.box(0xef9751, -5.15, -0.8, -6.35, 2.9, 1.45, 3);
    m.box(0x74b643, -5.15, 0, -6.35, 2.94, 0.25, 3);
    m.box(0xffdfa3, -5.15, 1.05, -6.45, 1.65, 2, 1.52);
    m.box(0x663735, -5.15, 0.71, -5.67, 0.52, 1.19, 0.1);
    for (let i = 0; i < 4; i++)
      m.box(
        0xe34227,
        -5.15,
        2.15 + i * 0.24,
        -6.45,
        2.12 - i * 0.51,
        0.29,
        1.92,
      );
  } else if (theme === 1) {
    for (const side of [-1, 1]) {
      m.box(0xb03725, side * 5.27, 0.92, -6.3, 1.65, 2.22, 1.53);
      for (let j = 0; j < 3; j++)
        m.box(
          0xffb837,
          side * 5.27,
          2 + j * 0.34,
          -6.3,
          2.28 - j * 0.43,
          0.31,
          1.8 - j * 0.28,
        );
      m.box(0x31b398, side * 5.27, 1.32, -5.5, 0.87, 0.76, 0.08);
    }
  } else if (theme === 2) {
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const x = side * (4.97 + j * 0.54),
          y = 2.6 + (j % 2) * 1.24;
        m.box(0x7096c9, x, y * 0.48, -6.3, 0.6, y, 0.94);
        m.box(0xe1fcff, x, y, -6.3, 0.73, 0.31, 1.1);
        m.box(0x154584, x, y - 0.6, -5.79, 0.25, 0.39, 0.09);
      }
  }
  if (theme === 4)
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const x = side * (4.94 + i * 0.48),
          z = -5.9 - Math.sin(i * 3.1),
          h = 1.65 + Math.sin(i * 0.86) * 1.24;
        m.cylinder(
          i % 2 ? 0x73dfff : 0x90a8fc,
          x,
          h * 0.38,
          z,
          0.36,
          0.51,
          h,
          5,
          -side * i * 0.08,
        );
        m.cylinder(
          0xedffff,
          x + side * i * 0.085,
          h * 0.91,
          z,
          0.015,
          0.43,
          0.67,
          5,
          -side * i * 0.08,
        );
      }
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
  rotor.scale.setScalar(theme === 0 ? 1 : 0.58);
  for (let j = 0; j < 12; j++) {
    const x = (j % 2 === 0 ? -1 : 1) * (8.6 + Math.sin(j * 11) * 1.4),
      z = Math.floor(j / 2) * 4 - 10;
    m.box(0x4e7087, x, -1.46, z, 1.9, 0.96, 1.65);
    m.box(colors[0], x, -0.84, z, 1.9, 0.4, 1.65);
    tree(m, theme, x, -0.64, z, 2 + (j % 3) * 0.4, j);
  }
  const [x, z] = h.goal,
    y = height(h, z);
  m.cylinder(0xffffff, x, y + 0.019, z, 0.5, 0.5, 0.03, 24);
  m.cylinder(ink, x, y + 0.04, z, 0.415, 0.415, 0.025, 24);
  m.box(border, x, y + 1.08, z, 0.066, 2.16, 0.066);
  const { flag, wave } = pennant(),
    ducks = wildlife();
  flag.position.set(x, y + 1.85, z);
  for (let i = 0; i < 4; i++)
    m.box(0xf63536, x, y + 0.32 + i * 0.43, z, 0.073, 0.2, 0.073);
  m.box(0xffd967, x, y + 2.21, z, 0.135, 0.14, 0.135);
  const root = new T.Group();
  rotor.visible = theme === 0;
  const lamp = new T.Group();
  if (h.lantern) {
    const [lx, lz] = h.lantern;
    m.cylinder(0x381c42, lx, 0.033, lz, 0.63, 0.63, 0.042, 16);
    m.cylinder(0xffd55c, lx, 0.067, lz, 0.56, 0.56, 0.034, 16);
    const lantern = new Model();
    lantern.box(0xff431d, 0, 0.02, 0, 0.67, 0.68, 0.6);
    for (const end of [-1, 1])
      lantern.box(0x341944, 0, end * 0.37, 0, 0.56, 0.12, 0.54);
    lantern.box(0xffed95, 0, 0, 0, 0.27, 0.7, 0.64);
    lantern.box(0xffb433, 0, -0.54, 0, 0.1, 0.32, 0.11);
    lamp.position.set(lx, 0.85, lz);
    lamp.add(lantern.mesh());
  }
  root.add(m.mesh(), rotor, ducks, flag, lamp);
  const walls = h.barriers.map(([x, z, w, d, k]) => {
    const model = new Model();
    if (k !== "water") {
      model.box(k ? 0xed4933 : 0x1666af, 0, 0.33, 0, w, 0.66, d);
      for (let i = 0.25; i < w; i += 0.46)
        model.box(border, i - w / 2, 0.68, 0, 0.18, 0.05, d);
    } else model.box(0x008dde, 0, 0.02, 0, w, 0.04, d);
    if (k === "water") {
      for (let n = 1; n < 17; n++)
        model.box(
          0x55dfe9,
          Math.sin(n * 4.87) * w * 0.42,
          0.047,
          Math.cos(n * 2.89) * d * 0.41,
          0.08 * w,
          0.009,
          0.038,
        );
    } else model.box(0x294251, -0.12, 0.02, 0.1, w + 0.1, 0.035, d + 0.08);
    const wall = model.mesh();
    wall.position.set(x, height(h, z), z);
    root.add(wall);
    return wall;
  });
  const extra = new Model(),
    deck = new Model();
  if (h.ferry) {
    const [z, d, w] = h.ferry;
    for (let i = 0; i < 6; i++)
      deck.box(
        i % 2 ? 0xb75a22 : 0xf39b45,
        0,
        0.039,
        z + ((i - 2.5) * d) / 6,
        w,
        0.08,
        d / 6,
      );
    for (const s of [-1, 1])
      deck.box(border, s * (w / 2 - 0.05), 0.09, z, 0.09, 0.04, d);
  }
  if (h.portal)
    h.portal.forEach(([x, z], i) => {
      extra.cylinder(i ? 0xf6c231 : 0x9221de, x, 0.06, z, 0.63, 0.63, 0.09, 16);
      extra.cylinder(0x201032, x, 0.12, z, 0.49, 0.49, 0.05, 16);
    });
  if (h.fan) {
    const [x, z, w, d, a] = h.fan;
    for (let s of [-1, 1])
      extra.box(0xd9f9ff, x, 0.025, z + s * d * 0.47, w, 0.019, 0.034);
    for (let k = 0; k < 5; k++)
      for (const s of [-1, 1])
        extra.box(
          0xf3fbff,
          x + ((k - 2) * w) / 5,
          0.045,
          z + s * 0.15,
          0.48,
          0.04,
          0.093,
          0,
          Math.sign(a) * s * 0.69,
        );
  }
  if (h.portal || h.fan) root.add(extra.mesh());
  const ferry = h.ferry ? deck.mesh() : undefined;
  if (ferry) root.add(ferry);
  return {
    root,
    walls,
    ferry,
    animate(t: number, lit: boolean) {
      rotor.rotation.z = t * 0.74;
      wave(t);
      lamp.visible = !!h.lantern && !lit;
      lamp.position.y = 0.86 + Math.sin(t * 3) * 0.13;
      ducks.position.set(
        4 * Math.sin(t * 0.24),
        -1.88 + 0.055 * Math.sin(t * 3),
        10.1 + 0.39 * Math.sin(0.92 * t),
      );
      ducks.rotation.y = Math.cos(t * 0.24) < 0 ? Math.PI : 0;
      flag.scale.setScalar(lamp.visible ? 0.52 : 1);
    },
  };
}
