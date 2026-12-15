import * as T from "three";
import { Model } from "../kit/scene";
import { routes, type Town } from "./sim";
const cream = 0xffebc1,
  log = 0x8d492c,
  red = 0xe54821,
  leaf = 0x339149,
  sea = 0x11d9cc;
function palm(m: Model, x: number, z: number, h: number, floor = 0) {
  m.cylinder(log, x, floor + h / 2, z, 0.08, 0.15, h);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + x;
    m.add(
      new T.OctahedronGeometry().scale(0.38, 0.115, 0.98).translate(0, 0, 0.78),
      [leaf, 0x85c62d, 0x258149][i % 3],
      x,
      floor + h,
      z,
      (i % 3) * 0.23 - 0.1,
      a,
    );
  }
  for (let i = 0; i < 3; i++)
    m.rock(0xcd872e, x + 0.16 * i, floor + h - 0.19, z, 0.19, 0.24, 0.23);
}
function villa(m: Model, x: number, z: number, size: number, roof: number) {
  const w = size * 0.88;
  m.box(cream, x, size * 0.36, z, w * 2, size * 0.86, size * 1.42);
  m.box(0xb56633, x, 0.14, z, w * 2 + 0.05, 0.22, size * 1.49);
  for (const s of [-1, 1]) {
    m.box(
      roof,
      x + w * 0.53 * s,
      size * 0.96,
      z,
      w * 1.32,
      0.18,
      size * 1.78,
      0,
      0,
      -s * 0.49,
    );
    for (let i = 0; i < 7; i++)
      m.box(
        roof,
        x + w * 0.53 * s,
        size * 1.015,
        z + (i - 3) * size * 0.245,
        w * 1.3,
        0.137,
        0.084,
        0,
        0,
        -s * 0.49,
      );
    m.box(
      0x125967,
      x + s * w * 0.57,
      0.56 * size,
      z + size * 0.72,
      0.37 * size,
      0.33 * size,
      0.06,
    );
    m.box(
      cream,
      x + s * w * 0.57,
      0.56 * size,
      z + size * 0.76,
      0.034,
      0.33 * size,
      0.06,
    );
    m.box(0x1c7d6d, x + s * w, 0.56 * size, z, 0.07, 0.33 * size, 0.45 * size);
  }
  m.box(log, x, size * 0.95, z, 0.89 * w, 0.48 * size, 1.38 * size);
  m.box(
    0x1c7d6d,
    x,
    0.34 * size,
    z + size * 0.75,
    0.36 * size,
    0.65 * size,
    0.13,
  );
  m.box(
    0x9c5a42,
    x - 0.45 * size,
    size * 1.17,
    z - 0.27 * size,
    0.24,
    0.61,
    0.23,
  );
  m.rock(0x347738, x - w, 0.21, z + w, 0.46, 0.4, 0.53);
}
function lighthouse(m: Model, x: number, z: number, on: boolean) {
  for (let i = 0; i < 5; i++)
    m.cylinder(
      i % 2 ? red : cream,
      x,
      0.38 + i * 0.7,
      z,
      0.84 - i * 0.072,
      0.91 - i * 0.072,
      0.71,
      12,
    );
  m.cylinder(0x3f4b54, x, 3.55, z, 0.78, 0.76, 0.14, 12);
  m.cylinder(on ? 0xffcf42 : 0x266373, x, 3.95, z, 0.47, 0.51, 0.76, 8);
  for (const s of [-1, 1])
    m.box(log, x + s * 0.41, 3.97, z + 0.23, 0.09, 0.92, 0.1);
  m.cylinder(red, x, 4.58, z, 0.1, 0.8, 0.57, 12);
  m.cylinder(cream, x, 4.99, z, 0.048, 0.048, 0.44);
  m.box(0x624239, x, 0.47, z + 0.79, 0.46, 1, 0.2);
}
export function land(t: Town) {
  const m = new Model(),
    r = 4.65 + t.land * 0.91;
  m.cylinder(0x137f9a, 0, -1.81, 0, r + 2.3, r + 2.47, 0.05, 20);
  m.cylinder(sea, 0, -1.73, 0, r + 1.92, r + 1.94, 0.06, 22);
  m.cylinder(0xbaffef, 0, -1.68, 0, r + 1.42, r + 1.47, 0.06, 20);
  m.cylinder(0xf9d48c, 0, -1.07, 0, r + 0.49, r + 1.39, 1.27, 20);
  m.cylinder(0xd88854, 0, -0.37, 0, r - 0.08, r + 0.08, 0.56, 18);
  m.cylinder(0x88c33e, 0, -0.12, 0, r, r, 0.32, 18);
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4;
    m.rock(
      i % 2 ? 0x7a8a89 : 0xc89c73,
      (r + 0.34) * Math.cos(a),
      -0.44,
      (r + 0.34) * Math.sin(a),
      0.3 + (i % 3) * 0.18,
      0.5,
      0.51,
    );
    if (i % 2)
      m.rock(
        leaf,
        (r - 0.43) * Math.cos(a),
        0.08,
        (r - 0.43) * Math.sin(a),
        0.39,
        0.32,
        0.5,
      );
  }
  for (let i = 0; i < 11; i++)
    m.cylinder(
      0xffcb76,
      0.18 * Math.sin(i),
      0.055,
      -2 + i * 0.72,
      0.57,
      0.61,
      0.07,
      7,
    );
  for (const [x, z, h] of [
    [-3, -1, 2.16],
    [3, -2, 2.73],
    [-2, 2.7, 1.82],
    [2.9, 2.27, 2.23],
    [-0.4, -3.8, 2.56],
  ])
    palm(m, x, z, h);
  // Low hedges, flower patches and fishing boxes bring life to an empty save.
  for (let i = 0; i < 44; i++) {
    const a = i * 2.399,
      d = 2.45 + Math.sin(i * 0.39) ** 2 * 1.54;
    const x = Math.cos(a) * d,
      z = Math.sin(a) * d;
    if (Math.abs(x) < 1) continue;
    m.rock(i % 3 === 0 ? 0x469143 : 0xb2d348, x, 0.05, z, 0.22, 0.105, 0.17);
    if (i % 4 === 0)
      m.rock(i % 8 ? 0xff805b : 0xffebac, x, 0.21, z, 0.11, 0.1, 0.12);
  }
  for (let i = 0; i < 3; i++) {
    const z = r - 0.82 - i * 0.42;
    m.box(0x99501e, -0.91, 0.24, z, 0.58, 0.42, 0.4);
    m.box(0xffcd71, -0.91, 0.46, z, 0.6, 0.048, 0.39);
    m.box(0xfff0c4, -0.91, 0.49, z, 0.09, 0.028, 0.42);
  }
  villa(m, -1.2, -0.8, 1.52, red);
  if (t.crew > 1) villa(m, 1.44, -2, 1.09, 0x267a9a);
  if (t.land > 0) {
    villa(m, -3.6, 1.6, 1.23, 0xff8227);
    palm(m, -4.6, -0.2, 2.1);
  }
  if (t.land > 1) villa(m, -3, -3.45, 1.15, 0xf95532);
  if (t.mill) {
    villa(m, 1.85, 0.56, 1.06 + t.mill * 0.08, 0x149690);
    for (let i = 0; i < t.mill + 2; i++)
      m.cylinder(
        log,
        1.55 + i * 0.23,
        0.24,
        2,
        0.135,
        0.135,
        1.24,
        8,
        0,
        Math.PI / 2,
      );
  }
  if (t.land === 2) lighthouse(m, 4.4, -1, !!t.beacon);
  for (let i = 0; i < t.garden * 15; i++) {
    const x = (r - 1.3) * Math.cos(i * 2.3),
      z = (r - 1.3) * Math.sin(i * 2.3);
    m.cylinder(leaf, x, 0.28, z, 0.042, 0.042, 0.38);
    m.rock([0xff5387, 0xfff39c, 0xff5824][i % 3], x, 0.5, z, 0.2, 0.15, 0.19);
  }
  for (let i = 0; i < (t.port ? 10 : 6); i++) {
    m.box(
      i % 2 ? 0xba7039 : 0xde9252,
      0,
      0.08,
      r - 0.55 + 0.4 * i,
      1.82,
      0.19,
      0.36,
    );
    if (i % 3 === 0)
      for (const s of [-1, 1])
        m.cylinder(log, s * 0.82, -0.78, r - 0.55 + 0.4 * i, 0.11, 0.115, 2.49);
  }
  for (let i = 0; i < t.fleet; i++) {
    const z = r + i * 0.95;
    m.cylinder(log, 0.84, 1.15, z, 0.048, 0.064, 2.2);
    m.box(routes[i].banner, 1.26, 1.95, z, 0.86, 0.55, 0.08);
    m.box(cream, 1.48, 1.95, z, 0.1, 0.56, 0.09);
    m.rock(0xffcf46, 0.84, 2.3, z, 0.1, 0.1, 0.1);
  }
  return m.mesh();
}
export function sailor() {
  const m = new Model();
  m.box(0x194477, 0, 0.32, 0, 0.32, 0.43, 0.26);
  m.box(0xfca56e, 0, 0.65, 0, 0.34, 0.31, 0.3);
  m.cylinder(0xffcf49, 0, 0.87, 0, 0.19, 0.39, 0.12);
  m.cylinder(0xe99b21, 0, 0.97, 0, 0.23, 0.25, 0.17);
  for (const s of [-1, 1]) {
    m.box(0x412e36, s * 0.1, 0.13, 0, 0.13, 0.24, 0.18);
    m.box(0x2d1e1a, s * 0.073, 0.69, 0.16, 0.055, 0.062, 0.02);
    m.box(0xffb476, s * 0.2, 0.48, 0.06, 0.092, 0.28, 0.14);
  }
  m.cylinder(log, 0, 0.33, 0.22, 0.126, 0.126, 0.64, 8, Math.PI / 2);
  return m.mesh();
}
export function boat() {
  const m = new Model();
  m.cylinder(log, 0, 0.16, 0, 0.86, 0.65, 0.42, 7);
  m.cylinder(cream, 0, 0.38, 0, 0.89, 0.84, 0.11, 7);
  m.cylinder(log, 0, 1.45, 0, 0.046, 0.06, 2.4);
  for (let i = 0; i < 9; i++) {
    const w = 1 - i * 0.1;
    m.box(i % 3 ? cream : red, -w / 2, 0.77 + i * 0.21, 0, w, 0.22, 0.08);
  }
  const hull = m.mesh();
  hull.scale.x = 1.42;
  return hull;
}

// Keep the primary island distinct. These smaller reefs never block input.
export function reefs() {
  const m = new Model();
  for (const [x, z, r] of [
    [-10, -5, 1.8],
    [-1, -14, 2.5],
    [9, -7, 1.4],
    [8, 9, 2.2],
    [-11, 5, 1.1],
  ]) {
    m.cylinder(0x5ed8c0, x, -1.89, z, r + 1.15, r + 1.4, 0.14, 11);
    m.cylinder(0xffda98, x, -1.66, z, r, r + 0.5, 0.5, 10);
    m.cylinder(0x63b435, x, -1.41, z, r * 0.82, r, 0.34, 10);
    if (r > 1.7) palm(m, x, z, 1.75, -1.28);
    for (let i = 0; i < 3; i++)
      m.rock(
        i % 2 ? 0x497191 : 0x6a8796,
        x + Math.cos(i * 4) * r,
        -1.42,
        z + Math.sin(i * 4) * r,
        0.5,
        0.38,
        0.54,
      );
  }
  return m.mesh();
}

// Bake static details into the island. Only moving parts have their own meshes.
export function machinery(scene: T.Scene) {
  const m = new Model();
  m.cylinder(log, 0, 0, 0, 0.21, 0.21, 0.43, 12, 0, Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    m.box(
      log,
      -Math.sin(a) * 0.56,
      Math.cos(a) * 0.56,
      0,
      0.08,
      1.15,
      0.09,
      0,
      0,
      a,
    );
    m.box(
      cream,
      -Math.sin(a) * 0.74,
      Math.cos(a) * 0.74,
      0.018,
      0.26,
      0.7,
      0.054,
      0,
      0,
      a,
    );
    m.box(
      red,
      -Math.sin(a) * 1.02,
      Math.cos(a) * 1.02,
      0.028,
      0.27,
      0.11,
      0.061,
      0,
      0,
      a,
    );
  }
  const wheel = m.mesh();
  wheel.position.set(1.9, 1.62, 1.63);
  const rig = new Model();
  rig.box(log, 0, 0.98, 0, 0.16, 2.2, 0.17);
  rig.box(0xf49c38, 0.48, 2.03, 0, 1.48, 0.18, 0.17);
  rig.box(log, 0.38, 1.71, 0, 1.11, 0.12, 0.1, 0, 0, 0.68);
  rig.box(0x372a34, 1, 1.42, 0, 0.04, 1.22, 0.04);
  rig.box(0xc27234, 1, 0.76, 0, 0.56, 0.53, 0.55);
  for (const x of [0.83, 1.17]) rig.box(cream, x, 0.76, 0, 0.05, 0.54, 0.56);
  const crane = rig.mesh();
  const birds = new Model();
  for (let j = 0; j < 3; j++)
    for (const d of [-1, 1]) {
      birds.box(
        0xfff5df,
        j * 0.84 + 0.18 * d,
        Math.sin(j) * 0.38,
        j * 0.36,
        0.47,
        0.05,
        0.13,
        0,
        -0.32 * d,
        0.39 * d,
      );
    }
  const flock = birds.mesh();
  const spray = new Model();
  for (let j = 0; j < 10; j++)
    for (const d of [-1, 1])
      spray.rock(
        0xaaf9ee,
        1.1 + j * 0.22,
        0,
        d * (0.47 + 0.064 * j),
        0.15,
        0.025,
        0.09,
      );
  const wake = spray.mesh();
  scene.add(wheel, crane, flock, wake);
  let rise = 0,
    ripple = 0;
  return {
    build() {
      rise = 0.42;
    },
    chop() {
      ripple = 0.21;
    },
    update(s: Town, dt: number, time: number, still: boolean, island: T.Mesh) {
      const radius = 4.65 + s.land * 0.91;
      wheel.visible = !!s.mill;
      wheel.rotation.z = -time * (0.9 + s.mill * 0.26);
      crane.visible = !!s.port;
      crane.position.set(-0.74, 0.12, radius + 1.45);
      crane.rotation.y = Math.sin(time * 0.82) * 0.75 + 0.3;
      flock.visible = !still;
      flock.position.set(
        8 * Math.cos(time * 0.21),
        3.85 + 0.25 * Math.sin(time * 2),
        6 * Math.sin(time * 0.21) - 2,
      );
      flock.rotation.y = -time * 0.21;
      flock.rotation.x = 0.14 * Math.sin(time * 5);
      rise = Math.max(0, rise - dt);
      ripple = Math.max(0, ripple - dt);
      island.scale.y = still
        ? 1
        : 1 +
          rise * 0.23 * Math.sin(rise * 14) +
          ripple * 0.14 * Math.sin(ripple * 29);
      const a = time * 0.13 + 1.43;
      wake.position.set(
        Math.cos(a) * (radius + 3.7),
        -1.89,
        Math.sin(a) * (radius + 3.7),
      );
      wake.rotation.y = -a + Math.PI / 2;
      wake.visible = !still;
    },
  };
}
