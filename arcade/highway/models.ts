import * as T from "three";
import { Model, ink } from "../kit/scene";
import { random, type Kind } from "./sim";
const orange = 0xff480c,
  cream = 0xffeaca;
const traffic = [0x2dbdb7, 0xffae19, 0xc7d7f1, 0x6945bc, 0xe4517d];
export function vehicle(kind: Kind | "hero", index = 0) {
  const m = new Model(),
    root = new T.Group();
  const hero = kind === "hero",
    van = kind === "van",
    cop = kind === "cop";
  const paint = hero ? orange : cop ? 0xf9f4ea : traffic[index],
    glass = 0x222844;
  if (kind === "coin") {
    m.cylinder(0xff9d00, 0, 0.97, 0, 0.47, 0.47, 0.16, 10, 0, Math.PI / 2);
    m.cylinder(0xffea58, 0, 0.97, 0, 0.38, 0.38, 0.18, 10, 0, Math.PI / 2);
    m.box(0xff8c00, 0, 0.97, 0, 0.25, 0.25, 0.21, 0, 0, 0.785);
  } else if (kind === "cone") {
    m.box(ink, 0, 0.07, 0, 0.66, 0.14, 0.66);
    m.cylinder(orange, 0, 0.56, 0, 0.06, 0.32, 0.94);
    m.cylinder(cream, 0, 0.61, 0, 0.15, 0.2, 0.18);
  } else if (kind === "barrier") {
    m.box(cream, 0, 0.65, 0, 2.6, 0.68, 0.42);
    for (const x of [-1, 1]) m.box(ink, x, 0.19, 0, 0.22, 0.38, 0.8);
    for (let i = -2; i <= 2; i++)
      m.box(orange, i * 0.47, 0.65, 0, 0.26, 0.73, 0.44, 0, 0, -0.41);
  } else {
    const wide = hero ? 2.08 : 1.94;
    m.box(ink, 0, 0.34, 0, wide - 0.09, 0.32, 4.03);
    m.box(paint, 0, 0.64, 0.04, wide, 0.51, 3.98);
    if (hero) {
      for (const s of [-1, 1]) {
        m.box(0xff8642, s * 0.955, 0.954, 0.08, 0.055, 0.036, 3.61);
        m.box(0xff995d, s * 0.77, 1.49, 0.05, 0.035, 0.02, 1.3);
        m.box(0xb52012, s * 1.045, 0.54, 0, 0.03, 0.12, 1.5);
        m.box(0x363852, s * 0.71, 1.1, 1.61, 0.18, 0.08, 0.62, -0.45);
      }
      m.box(0x232035, 0, 1.11, 1.85, 1.48, 0.05, 0.28);
    }
    m.box(hero ? 0xff7021 : paint, 0, 0.91, 0.07, wide - 0.09, 0.11, 3.74);
    m.box(glass, 0, 1.11, 0.1, 1.78, 0.48, 1.72);
    m.box(glass, 0, 1.14, -0.92, 1.78, 0.13, 0.95, -0.56);
    m.box(glass, 0, 1.15, 1.0, 1.78, 0.13, 0.97, 0.56);
    m.box(paint, 0, 1.42, 0.05, 1.81, 0.12, 1.43);
    m.box(ink, 0, 0.71, 2.044, wide - 0.12, 0.37, 0.065);
    m.box(cream, 0, 0.65, 2.09, 0.43, 0.17, 0.04);
    for (const s of [-1, 1]) {
      m.box(paint, s * 0.9, 1.15, 1.03, 0.11, 0.14, 1, 0.56);
      m.box(paint, s * 0.9, 1.15, -0.95, 0.11, 0.14, 1, -0.56);
      m.box(paint, s * 1.045, 1.011, -0.61, 0.28, 0.12, 0.21);
      m.box(ink, s * 0.91, 1.13, 0.31, 0.05, 0.45, 0.12);
      m.box(cream, s * 0.67, 0.7, -1.969, 0.54, 0.22, 0.07);
      for (const x of [0.48, 0.795]) {
        m.box(0xfc0711, x * s, 0.74, 2.098, 0.27, 0.215, 0.06);
        m.box(0xff9576, x * s, 0.78, 2.13, 0.21, 0.055, 0.01);
      }
      if (hero) {
        m.box(ink, s * 0.75, 1.09, 1.8, 0.08, 0.32, 0.15);
        m.box(0x424055, s * 0.62, 0.335, 2, 0.35, 0.19, 0.25);
        m.box(ink, s * 0.62, 0.335, 2.14, 0.26, 0.13, 0.05);
      }
    }
    if (hero) {
      m.box(ink, 0, 1.27, 1.82, 2.2, 0.11, 0.35);
      for (let j = 0; j < 5; j++)
        m.box(
          ink,
          0,
          1.41 - 0.089 * j,
          0.73 + j * 0.148,
          1.7,
          0.055,
          0.145,
          0.24,
        );
    }
    if (van) {
      m.box(paint, 0, 1.54, 0.76, 1.99, 1.45, 2.72);
      m.box(ink, 0, 1.55, 2.13, 1.75, 0.57, 0.06);
    }
    if (cop) {
      m.box(ink, 0, 0.95, -1.55, 1.92, 0.12, 0.76);
      for (const s of [-1, 1]) {
        const bar = new T.Mesh(
          new T.BoxGeometry(0.73, 0.21, 0.27),
          new T.MeshBasicMaterial({ color: s > 0 ? 0x097eff : 0xff162c }),
        );
        bar.name = s > 0 ? "blue" : "red";
        bar.position.set(0.38 * s, 1.6, 0);
        root.add(bar);
      }
    }
    const rim = new Model();
    rim.cylinder(0x101222, 0, 0, 0, 0.365, 0.365, 0.34, 12, Math.PI / 2);
    rim.cylinder(0xafadbf, 0, 0, 0, 0.237, 0.237, 0.36, 12, Math.PI / 2);
    for (let i = 0; i < 3; i++)
      rim.box(ink, 0, 0, 0, 0.37, 0.075, 0.431, (i * Math.PI) / 3);
    const wheel = rim.mesh();
    for (const s of [-1, 1])
      for (const z of [-1.26, 1.29]) {
        const tire = wheel.clone();
        tire.name = "wheel";
        tire.position.set(s * (wide * 0.5 - 0.12), 0.37, z);
        root.add(tire);
      }
  }
  const body = m.mesh();
  body.name = "body";
  root.add(body);
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 14),
    new T.MeshBasicMaterial({
      color: 0x101125,
      transparent: true,
      opacity: 0.56,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(
    kind === "barrier"
      ? 1.62
      : kind === "cone" || kind === "coin"
        ? 0.43
        : 1.42,
    kind === "barrier" || kind === "cone" || kind === "coin" ? 0.52 : 2.59,
    1,
  );
  shadow.position.set(-0.13, 0.021, 0.16);
  root.add(shadow);
  return root;
}
function palm(m: Model, x: number, z: number, h: number) {
  m.cylinder(0x6a3741, x, h / 2, z, 0.16, 0.33, h, 7);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + x,
      tilt = (i % 3) * 0.28;
    const leaf = new T.OctahedronGeometry(1)
      .scale(0.57, 0.18, 2.05)
      .translate(0, 0, 1.65);
    m.add(leaf, [0x153b4c, 0x1e6362, 0x358068][i % 3], x, h, z, tilt - 0.22, a);
  }
  m.rock(0x1e5057, x, h, z, 1, 0.53, 1);
  m.box(0x904a57, x - 2, 0.02, z + 1, 4, 0.01, 0.48, 0, 0.52);
}
export const segment = 60;
export function road(index: number) {
  const m = new Model(),
    rng = random(index * 913 + 4);
  m.box(0xd97952, 0, -0.42, 0, 160, 0.72, segment);
  m.box(0x34334b, 0, -0.11, 0, 14, 0.22, segment);
  for (let lane = -1; lane <= 1; lane++)
    for (const side of [-1, 1]) {
      m.box(0x313047, lane * 3.7 + side * 0.77, 0.001, 0, 0.51, 0.001, segment);
    }
  for (let k = 0; k < 48; k++)
    m.box(
      0x45405a,
      (rng() - 0.5) * 10,
      0.002,
      (rng() - 0.5) * 58,
      0.026,
      0.001,
      rng() * 1.1,
    );

  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) {
      const z = i * 10 - 28;
      m.box(0xffe6db, s * 1.85, 0.01, z, 0.14, 0.014, 4);
      m.box(0x474057, s * 5.93, 0.01, z, 0.34, 0.01, 6);
      m.box(cream, s * 6.6, 0.53, z, 0.21, 1.05, 0.21);
      m.box(orange, s * 6.6, 0.99, z, 0.25, 0.26, 0.27);
      m.box(0x24253c, s * 6, 0.015, z + 0.25, 1.01, 0.01, 0.24, 0, 0.43);
      m.box(i % 2 ? cream : 0xf35338, s * 6.2, 0.04, z + 3, 0.52, 0.12, 10);
    }
  for (const s of [-1, 1]) {
    m.box(0xffb535, s * 5.56, 0.006, 0, 0.17, 0.01, segment);
    m.box(0x73637a, s * 6.6, 0.59, 0, 0.15, 0.38, segment);
    m.box(0xe6ac9f, s * 6.6, 0.81, 0, 0.21, 0.07, segment);
    for (let i = 0; i < 7; i++) {
      const z = i * 8 - 24,
        x = s * (10 + rng() * 12);
      m.rock(i % 2 ? 0x933e4e : 0xaa5050, x, 0.25, z, rng() * 3, rng() * 2, 2);
      m.rock(0x3b6461, s * (7.7 + rng() * 3), 0.38, z - 3, 1.3, 0.84, 1.2);
      if ((index + i) % 3 === 0) palm(m, s * (8 + rng() * 4), z, 5 + rng() * 5);
    }
    for (let i = 0; i < 4; i++) {
      const x = s * (24 + rng() * 24),
        z = i * 15 - 22,
        h = 8 + rng() * 19;
      if (index % 8 < 4) {
        m.cylinder(0xa34d58, x, h * 0.31, z, 7, 16, h * 0.68, 7);
        m.cylinder(0xe27257, x, h * 0.71, z, 6, 8, h * 0.23, 7);
        m.cylinder(0x713856, x, h * 0.87, z, 5, 6, h * 0.22, 7);
      } else {
        m.box(0x5a4967, x, h / 2, z, 10, h, 10);
        for (let y = 2; y < h; y += 2)
          m.box(y % 6 ? 0x927284 : 0xffb969, x, y, z, 10.08, 0.6, 10.08);
        m.box(0x453c5a, x, h + 0.8, z, 5, 1.6, 6);
      }
    }
  }
  if (index % 4 === 3) {
    for (const s of [-1, 1]) m.box(0x463847, s * 7.4, 4, 0, 0.42, 8, 0.42);
    m.box(0x634459, 0, 8, 0, 15, 0.46, 0.64);
    for (const x of [-3.7, 0, 3.7]) {
      m.box(cream, x, 7, 0.2, 3.56, 1.99, 0.32);
      m.box(0x047671, x, 7, 0.39, 3.41, 1.84, 0.09);
      for (const s of [-1, 1])
        m.box(
          cream,
          x + s * 0.23,
          6.93,
          0.46,
          0.76,
          0.18,
          0.05,
          0,
          0,
          s * 0.74,
        );
      m.box(cream, x, 7.13, 0.46, 0.17, 1.05, 0.05);
    }
  }
  if (index % 8 === 6) {
    m.box(0x463248, 0, 7, 0, 42, 1.54, 24);
    for (const s of [-1, 1]) {
      m.box(0x3d364a, s * 8, 3.1, 0, 1.5, 6.2, 24);
      for (let z = -10; z <= 10; z += 4)
        m.box(0xffb44d, s * 4, 6.17, z, 1, 0.1, 2);
    }
    m.box(0x252338, 0, 0.005, 0, 11, 0.005, 24);
  }
  return m.mesh();
}
