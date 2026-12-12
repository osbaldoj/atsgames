import { Model } from "../kit/scene";
import { Ribbon } from "./ribbon";
export type Site = {
  x: number;
  z: number;
  i: number;
  side: number;
  s: number;
  yaw: number;
};
export type Decorator = (m: Model, p: Site) => void;
// Reject footprints overlapping any other leg of this circuit.
export function landscape(
  r: Ribbon,
  near: Decorator,
  far: Decorator,
  spacing = 14,
) {
  const { track, model } = r,
    { width: w } = track.profile;
  const sites = track.line.filter((_, i) => !(i % 3)),
    built: Site[] = [];
  function place(p: Site, fn: Decorator, radius: number) {
    if (
      sites.some((t) => (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < (w + radius) ** 2)
    )
      return;
    if (built.some((t) => (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < radius ** 2))
      return;
    built.push(p);
    fn(model, p);
  }
  for (let s = 0, i = 0; s < track.length; s += spacing, i++) {
    for (const side of [-1, 1]) {
      const p = track.at(s, (w + 7 + (i % 3)) * side);
      place({ ...p, s, i: i + (side + 1), side }, near, 6);
    }
  }
  let i = 0;
  for (let x = -165; x <= 165; x += 30)
    for (let z = -165; z <= 165; z += 30) {
      i++;
      place({ x, z, i, side: 1, yaw: 0, s: 0 }, far, 18);
    }
}
export function pine(m: Model, { x, z, i }: Site) {
  const h = 5 + (i % 5);
  m.cylinder(0x633341, x, 1, z, 0.27, 0.45, 4, 6);
  for (let k = 0; k < 3; k++)
    m.cylinder(
      [0x194451, 0x197175, 0x34b294][k],
      x,
      h * (0.41 + k * 0.21),
      z,
      0,
      3.3 - k * 0.55,
      h * 0.63,
      7,
    );
  m.cylinder(0xfcf9ea, x, h * 1.05, z, 0, 0.97, h * 0.25, 7);
}
export function peak(m: Model, { x, z, i }: Site) {
  const h = 12 + ((i * 11) % 25);
  m.cylinder(0x6d6e91, x, h * 0.5 - 1, z, 0, 17, h, 7);
  m.cylinder(0xfff3df, x, h * 0.82, z, 0, 6, h * 0.36, 7);
}
export function tower(m: Model, { x, z, i }: Site) {
  const h = 12 + ((i * 5) % 21),
    tint = [0xff3c93, 0x51f7f6, 0x8782ff][i % 3];
  m.box([0x212747, 0x424067, 0x2c2257][i % 3], x, h / 2 - 1, z, 9, h + 1, 9);
  for (let y = 3; y < h - 2; y += 3)
    m.box(y % 2 ? tint : 0x776bd6, x, y, z, 9.12, 0.52, 9.12);
  for (let k = -3; k <= 3; k += 1.5) {
    const y = 2 + ((i * 21 + Math.floor((k + 4) * 6)) % 5) * 3;
    for (const side of [-1, 1]) {
      m.box(0xffda94, x + k, y, z + side * 4.51, 0.84, 0.7, 0.12);
      m.box(0xbeccff, x + side * 4.51, y, z + k, 0.12, 0.7, 0.84);
    }
  }
  m.box(tint, x, h - 0.25, z, 9.25, 0.36, 9.25);
  m.box(0x24203e, x, h, z, 5, 2, 5);
  m.box(tint, x, h + 1, z, 0.26, 4, 0.26);
}
function refinery(m: Model, { x, z, i }: Site) {
  const h = 13 + ((i * 9) % 17);
  m.box(0x663e3e, x, 3, z, 8, 8, 9);
  m.cylinder(0xae4533, x, h / 2, z, 1.04, 2, h, 10);
  for (let k = 0; k < 3; k++)
    m.cylinder(0xffd49b, x, h - 1.4 - k * 2.4, z, 1.53, 1.58, 1.07, 10);
  m.cylinder(0x37243a, x, h, z, 1.46, 1.46, 0.61, 10);
  for (let k = 0; k < 3; k++)
    m.box(0xffb541, x, k * 1.7 + 2, z, 8.14, 0.53, 9.11);
}
function port(m: Model, { x, z, i, yaw }: Site) {
  m.box(0x496174, x, -0.34, z, 8, 0.73, 11, 0, yaw);
  if (i % 3 === 1) {
    for (const k of [-1, 1]) m.box(0xe98920, x + 2 * k, 6, z, 1, 12, 1);
    m.box(0xffab25, x, 12, z, 11, 1.6, 1.3);
    m.box(0x324048, x + 5, 10, z, 0.28, 4, 0.26);
    m.box(0xfff1c5, x - 3, 11, z, 2, 2, 2);
  } else {
    for (let k = 0; k < 1 + (i % 3); k++) {
      const color = [0xdb423e, 0x167491, 0xf39925, 0xb5356a][(i + k) % 4];
      m.box(color, x, k * 2.8 + 1.37, z, 4, 2.73, 9, 0, yaw);
      for (let j = -4; j <= 4; j++)
        m.box(
          0x213656,
          x + Math.sin(yaw) * j,
          k * 2.8 + 1.37,
          z + Math.cos(yaw) * j,
          4.09,
          2.57,
          0.11,
          0,
          yaw,
        );
    }
  }
}
function stand(m: Model, { x, z, i, yaw, side }: Site) {
  const angle = yaw + (side > 0 ? 0 : Math.PI);
  for (let j = 0; j < 4; j++) {
    const dx = (j - 1.5) * 1.55,
      h = j * 1.23 + 2;
    m.box(
      j % 2 ? 0x363259 : 0x70799c,
      x + Math.cos(angle) * dx,
      h * 0.5 - 0.6,
      z - Math.sin(angle) * dx,
      1.56,
      h,
      12.6,
      0,
      angle,
    );
    for (let k = -5; k <= 5; k++) {
      const d = dx - 0.15;
      m.box(
        [0xff4f47, 0xffc316, 0x60d7ff, 0xfffcdf][(k + 5 + j * 3 + i) % 4],
        x + Math.cos(angle) * d + Math.sin(angle) * k,
        h - 0.24,
        z - Math.sin(angle) * d + Math.cos(angle) * k,
        0.6,
        0.9,
        0.62,
        0,
        angle,
      );
    }
  }
  for (const k of [-5, 5])
    m.box(
      0x292f54,
      x + Math.sin(angle) * k,
      4,
      z + Math.cos(angle) * k,
      0.22,
      8,
      0.23,
      0,
      angle,
    );
  m.box(0xfce6c3, x, 8, z, 7, 0.35, 13, 0, angle, 0.12);
}
export function dress(r: Ribbon) {
  const theme = r.track.profile.theme;
  if (theme === "mountain") landscape(r, pine, peak, 8);
  else if (theme === "city") landscape(r, tower, tower);
  else if (theme === "port")
    landscape(
      r,
      port,
      (m, p) => {
        if (p.i % 4 === 0) port(m, p);
      },
      17,
    );
  else if (theme === "industrial")
    landscape(
      r,
      (m, p) => (p.i % 3 ? refinery(m, p) : port(m, p)),
      (m, p) => (p.i % 2 ? refinery(m, p) : port(m, p)),
      18,
    );
  else landscape(r, (m, p) => (p.i % 3 ? stand(m, p) : pine(m, p)), pine, 19);
}
export function signs(r: Ribbon) {
  const { track, model: m } = r,
    { width: w, theme } = track.profile;
  const night = theme === "city",
    dock = theme === "port";
  for (let s = 0, i = 0; s < track.length; s += 8, i++) {
    const bend = track.turn(s, 13);
    for (const side of [-1, 1]) {
      const outer = bend * side > 0.265;
      const l = (w + 1.1) * side;
      if (outer) {
        // Chevron panels face approaching drivers.
        const p = track.at(s, l),
          a = p.yaw - 0.47 * side;
        m.box(0x15162a, p.x, 1.5, p.z, 2.9, 1.56, 0.22, 0, a);
        for (const k of [-1, 1]) {
          m.box(
            0x15162a,
            p.x + k * 0.9 * Math.cos(a),
            0.7,
            p.z - k * 0.9 * Math.sin(a),
            0.12,
            1.7,
            0.12,
          );
          for (const h of [-1, 1])
            m.box(
              0xffc235,
              p.x + k * 0.64 * Math.cos(a),
              1.5 + h * 0.28,
              p.z - k * 0.64 * Math.sin(a),
              0.86,
              0.32,
              0.3,
              0,
              a,
              side * h * 0.77,
            );
        }
      }
      if (i % 4 === 1 && !outer) {
        const accent = night ? 0x28fff4 : 0xffffc9;
        r.box(0x26263d, s, l, 3, 0.15, 6.18, 0.22);
        r.box(0x302e48, s, l - side * 0.98, 6, 2.12, 0.21, 0.5);
        r.box(accent, s, l - side * 1.52, 5.86, 1.14, 0.14, 0.53);
        r.box(accent, s, l, 4, 0.17, 1.36, 0.24);
      }
      if (night)
        r.box(
          side > 0 ? 0x4ef8ff : 0xff3675,
          s,
          l - side * 0.76,
          1.04,
          0.22,
          0.15,
          8.5,
        );
      const p = track.at(s, (w + 3.64) * side);
      if (dock) {
        for (let k = 0; k < 4; k++)
          r.box(
            0x86cbd4,
            s + k,
            l + side * (2 + k * 0.7),
            -0.56,
            0.68,
            0.03,
            0.22,
          );
      } else if (theme === "mountain" && i % 3)
        m.rock(
          i % 2 ? 0x60808b : 0x59707e,
          p.x,
          -0.51,
          p.z,
          1.3,
          1.2 + (i % 3),
          1.3,
        );
      else if (theme === "industrial" && i % 3 === 2) {
        m.cylinder(0xffb039, p.x, 0.74, p.z, 0.72, 0.72, 2.7, 10);
        m.cylinder(0x532a34, p.x, 1.31, p.z, 0.77, 0.77, 0.32, 10);
      }
    }
  }
}
