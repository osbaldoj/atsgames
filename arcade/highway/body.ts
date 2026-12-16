import { lacquer, contactShadow } from "./finish";
import * as T from "three";
import { Model, ink } from "../kit/scene";
import { tint, type Design } from "./custom";
// Longitudinal stations run from nose (-Z) to tail (+Z), in road metres.
export const bodies = [
  {
    length: 2.18,
    track: 1.02,
    axle: 1.36,
    r: 0.4,
    nose: 0.85,
    deck: 1.03,
    roof: 1.49,
    cabin: [-0.97, -0.39, 0.55, 1.48],
    glass: 0.73,
  },
  {
    length: 2.22,
    track: 1.09,
    axle: 1.38,
    r: 0.39,
    nose: 0.54,
    deck: 0.96,
    roof: 1.23,
    cabin: [-1.48, -0.46, 0.28, 1.18],
    glass: 0.64,
  },
  {
    length: 2.27,
    track: 1.04,
    axle: 1.41,
    r: 0.49,
    nose: 1.16,
    deck: 1.17,
    roof: 1.91,
    cabin: [-1.13, -0.7, 0.36, 0.53],
    glass: 0.84,
  },
  {
    length: 2.19,
    track: 1.05,
    axle: 1.35,
    r: 0.4,
    nose: 0.75,
    deck: 0.98,
    roof: 1.43,
    cabin: [-1.1, -0.34, 0.53, 1.35],
    glass: 0.77,
  },
  {
    length: 2.23,
    track: 1.09,
    axle: 1.39,
    r: 0.4,
    nose: 0.55,
    deck: 1.01,
    roof: 1.2,
    cabin: [-1.57, -0.5, 0.12, 1.48],
    glass: 0.55,
  },
  {
    length: 1.93,
    track: 0.98,
    axle: 1.17,
    r: 0.38,
    nose: 0.83,
    deck: 1.01,
    roof: 1.57,
    cabin: [-1.08, -0.53, 1.08, 1.83],
    glass: 0.78,
  },
];
type Pt = [number, number, number];
class Panels extends Model {
  face(c: number, a: Pt, b: Pt, d: Pt, e: Pt = d) {
    const v = new T.Color(c);
    for (const p of [a, b, d, a, d, e]) {
      this.coords.push(...p);
      this.colors.push(v.r, v.g, v.b);
    }
  }
}
const dark = 0x101321,
  metal = 0xa9b5cc,
  white = 0xfff3da;
const sides = [-1, 1],
  half = Math.PI / 2;
function wheels(root: T.Group, car: number, d: Design) {
  const { track, axle, r } = bodies[car],
    m = new Model(),
    rim = tint(d, "rim"),
    n = [5, 11, 8, 4][d.wheel];
  const disk = (c: number, radius: number, x: number, w: number) =>
    m.cylinder(c, x, 0, 0, radius, radius, w, 36, half);
  const rubber = car === 2 ? 0.63 : 0.746;
  // Revolve the rounded tread and sidewall around the axle.
  const profile = [
    [-0.184, 0.78],
    [-0.167, 0.934],
    [-0.127, 0.993],
    [-0.072, 1],
    [0.084, 1],
    [0.137, 0.99],
    [0.169, 0.946],
    [0.186, 0.879],
    [0.189, rubber],
    [0.18, 0.56],
  ];
  m.add(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(y * r, x)),
      36,
    ),
    0x141524,
    0,
    0,
    0,
    0,
    0,
    -half,
  );
  const bead = (color: number, x: number, size: number, thickness: number) =>
    m.add(
      new T.TorusGeometry(r * size, thickness, 5, 36),
      color,
      x,
      0,
      0,
      0,
      half,
    );
  bead(0x292938, 0.186, 0.856, 0.004);
  bead(0x222334, 0.183, 0.89, 0.005);
  disk(0x0c0e1b, r * rubber, 0.129, 0.045);
  disk(0x68687a, r * rubber * 0.78, 0.152, 0.009);
  bead(metal, 0.195, rubber, 0.014);
  bead(rim, 0.188, rubber - 0.06, 0.015);
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    m.cylinder(
      0x282937,
      0.158,
      Math.cos(a) * r * rubber * 0.675,
      Math.sin(a) * r * rubber * 0.675,
      0.009,
      0.009,
      0.003,
      5,
      half,
    );
  }
  const spoke = new Panels();
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n;
    for (const split of d.wheel === 2 ? [-0.16, 0.16] : [0]) {
      const width = [0.125, 0.06, 0.047, 0.246][d.wheel];
      const bend = [0.067, 0.21, split, 0.06][d.wheel];
      const vertex = (u: number, s: number, x: number): Pt => {
        const ang = a + bend * u + s * width * (1.65 - 0.94 * u);
        const dist = r * rubber * u;
        return [x, dist * Math.cos(ang), dist * Math.sin(ang)];
      };
      for (const [v, u, x, y] of [
        [0.13, 0.54, 0.185, 0.218],
        [0.54, 0.96, 0.218, 0.19],
      ]) {
        const l = vertex(v, -1, x),
          h = vertex(v, 1, x),
          L = vertex(u, -1, y),
          H = vertex(u, 1, y);
        spoke.face(rim, l, L, H, h);
        spoke.face(
          0x585a6a,
          l,
          L,
          vertex(u, -1, y - 0.023),
          vertex(v, -1, x - 0.023),
        );
        spoke.face(
          metal,
          h,
          H,
          vertex(u, 1, y - 0.011),
          vertex(v, 1, x - 0.011),
        );
      }
    }
  }
  m.coords.push(...spoke.coords);
  m.colors.push(...spoke.colors);
  disk(rim, r * 0.197, 0.186, 0.033);
  disk(dark, r * 0.107, 0.21, 0.011);
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    m.cylinder(
      metal,
      0.212,
      r * 0.15 * Math.cos(a),
      r * 0.15 * Math.sin(a),
      0.011,
      0.011,
      0.014,
      6,
      half,
    );
  }
  disk(0xff6928, 0.017, 0.217, 0.006);
  if (car === 2)
    for (let i = 0; i < 22; i++) {
      const a = (i * 2 * Math.PI) / 22;
      m.box(
        0x1c1e2c,
        0,
        Math.cos(a) * r,
        Math.sin(a) * r,
        0.36,
        0.036,
        0.09,
        a,
      );
    }
  if (d.tire) {
    // White sidewall lettering follows the circumference of the wheel.
    const letters = ["010101111101101", "111010010010010", "111100111001111"];
    for (const end of [0, Math.PI])
      letters.forEach((letter, k) =>
        [...letter].forEach((pixel, j) => {
          if (pixel === "0") return;
          const a = end + ((k - 1) * 4 + (j % 3) - 1) * 0.04,
            rad = r * (0.91 - Math.floor(j / 3) * 0.029);
          m.box(
            white,
            0.181,
            Math.cos(a) * rad,
            Math.sin(a) * rad,
            0.009,
            0.014,
            0.014,
            a,
          );
        }),
      );
  }
  const tire = m.mesh();
  for (const s of sides)
    for (const z of sides) {
      const w = tire.clone();
      w.scale.x = s;
      w.name = "wheel";
      w.position.set(s * (track - 0.098), r, axle * z);
      root.add(w);
    }
}
export function reflection(
  c: number,
  x: number,
  z: number,
  w: number,
  l: number,
) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, l),
    new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(c) }, power: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        "varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v;uniform vec3 tint;uniform float power;void main(){gl_FragColor=vec4(tint,power*pow(max(0.,1.-dot(v,v)),2.));}",
    }),
  );
  mesh.rotation.x = -half;
  mesh.position.set(x, 0.032, z);
  return mesh;
}
export function buildCar(car: number, d: Design) {
  const root = new T.Group(),
    p = new Panels(),
    glazing = new Panels(),
    m = new Panels(),
    lights = new Model(),
    front = new Model();
  const {
    length: L,
    track: w,
    axle,
    r,
    nose,
    deck,
    roof,
    cabin: [a, b, c, e],
    glass: g,
  } = bodies[car];
  const pickup = car === 2,
    exotic = car === 1 || car === 4,
    hatch = car === 5;
  const paint = tint(d, "paint"),
    tone = (n: number) => new T.Color(paint).multiplyScalar(n).getHex();
  const edge = new T.Color(paint)
    .lerp(
      new T.Color(d.finish === 3 ? 0x87b8ff : 0xffeedd),
      [0.14, 0.045, 0.26, 0.42][d.finish],
    )
    .getHex();
  const base = pickup ? 0.47 : 0.215,
    belt = pickup ? 1.18 : exotic ? 0.855 : 0.957,
    end = w - (exotic ? 0.1 : 0.065);
  const stripe =
    d.decal === 5 ? 0xff2649 : [4, 10, 21].includes(d.paint) ? ink : white;
  function graphic(z: number, y: number, Z: number, Y: number) {
    if (!d.decal) return;
    function ribbon(left: number, right: number, color: number, drift = 0) {
      p.face(
        color,
        [left, y + 0.008, z],
        [right, y + 0.008, z],
        [right + drift, Y + 0.008, Z],
        [left + drift, Y + 0.008, Z],
      );
    }
    switch (d.decal) {
      case 1:
      case 6:
        for (const s of sides) {
          ribbon(s * 0.05, s * 0.235, stripe);
          ribbon(s * 0.26, s * 0.28, d.decal === 6 ? 0x00dacf : stripe);
        }
        break;
      case 2:
        for (const s of sides)
          for (let j = 0; j < 3; j++)
            p.face(
              j % 2 ? 0xff4c11 : 0xffbc0a,
              [s * (0.04 + j * 0.16), y + 0.01, z],
              [s * (0.2 + j * 0.16), y + 0.01, z],
              [s * (0.03 + j * 0.21), Y + 0.01, Z],
            );
        break;
      case 3:
        ribbon(-0.49, -0.16, ink, 0.46);
        ribbon(-0.14, 0.015, 0x35ffff, 0.46);
        break;
      case 4:
        [0xff2e36, 0xff8c16, 0xffdf89].forEach((col, i) =>
          ribbon(-0.46 + i * 0.112, -0.35 + i * 0.112, col),
        );
        break;
      case 5:
        ribbon(-0.38, 0.38, ink);
        ribbon(-0.04, 0.04, stripe);
        break;
    }
  }
  // The lower lip follows each tyre arch. The shoulders flare out over the axles.

  const stations = [-L, -L + 0.09, a, b, 0, c, e, L - 0.09, L];
  for (const sign of sides) {
    for (let i = 0; i <= 14; i++)
      stations.push(sign * axle + Math.cos((i * Math.PI) / 14) * r * 1.055);
    for (const dir of sides) stations.push(sign * axle + dir * (r + 0.093));
  }
  stations.sort((a, b) => a - b);
  const height = (z: number) =>
    z < a
      ? nose + ((belt - nose) * (z + L)) / (a + L)
      : z > e
        ? belt + ((deck - belt) * (z - e)) / (L - e)
        : belt;

  const rows = stations
    .filter((x, i) => !i || x - stations[i - 1] > 0.0001)
    .map((z) => {
      const delta = Math.abs(Math.abs(z) - axle) / (1.055 * r);
      const flare = Math.max(0, 1 - delta * delta * 0.75) ** 2;
      const round = Math.max(0, 1 - (L - Math.abs(z)) / 0.29);
      const x =
        w + (0.082 + (exotic ? 0.028 : 0)) * flare - (w - end) * round * round;
      const h = height(z);
      const y =
        delta > 1.0001
          ? base
          : r * (1 + 1.055 * Math.sqrt(Math.max(0, 1 - delta * delta))) + 0.011;
      const shoulder = pickup ? 0.037 : exotic ? 0.108 : 0.071;
      return { z, x, h, y, top: Math.max(y + 0.11, h + flare * shoulder) };
    });
  for (let i = 1; i < rows.length; i++) {
    const u = rows[i - 1],
      v = rows[i];
    for (const s of sides) {
      const frame = ({ x, h, y, z, top }: typeof u): Pt[] => [
        [s * (x - 0.062), y, z],
        [s * (x - 0.006), y + 0.036, z],
        [s * (x - 0.018), y + (top - y) * 0.53, z],
        [s * x, top - 0.094, z],
        [s * (x + 0.008), top - 0.068, z],
        [s * (x - 0.012), top - 0.032, z],
        [s * (x - 0.062), top - 0.009, z],
        [s * (x - 0.141), h, z],
        [s * (w - 0.25), h, z],
      ];
      const A = frame(u),
        B = frame(v);
      [
        tone(0.39),
        tone(0.8),
        paint,
        tone(0.84),
        paint,
        paint,
        paint,
        paint,
      ].forEach((col, j) => p.face(col, A[j], B[j], B[j + 1], A[j + 1]));
      if (u.y > base || v.y > base) {
        const lip = (row: typeof u, h: number): Pt => [
          s * (row.x + 0.009),
          row.y + h,
          row.z,
        ];
        m.face(
          pickup || d.kit === 2 ? ink : tone(0.55),
          lip(u, 0.01),
          lip(u, 0.065),
          lip(v, 0.065),
          lip(v, 0.01),
        );
        m.face(
          edge,
          lip(u, 0.065),
          lip(u, 0.079),
          lip(v, 0.079),
          lip(v, 0.065),
        );
      }
      if (u.y > base || v.y > base)
        m.face(
          dark,
          A[0],
          B[0],
          [s * (w - 0.34), v.y, v.z],
          [s * (w - 0.34), u.y, u.z],
        );
    }
    const inner = w - 0.25;
    p.face(
      paint,
      [-inner, u.h, u.z],
      [inner, u.h, u.z],
      [inner, v.h, v.z],
      [-inner, v.h, v.z],
    );
    if (u.z < a || v.z > e) graphic(u.z, u.h, v.z, v.h);
  }
  m.box(dark, 0, base + 0.14, 0, (w - 0.28) * 2, 0.28, 2 * L - 0.12);
  const sideWindow = 0x0b1424,
    wind = 0x13233b;
  for (const s of sides) {
    const windowPoint = (u: number, v: number): Pt => [
      s * ((w - 0.135) * (1 - v) + g * v + 0.019 * Math.sin(v * Math.PI)),
      belt + (roof - belt) * v,
      (a + (e - a) * u) * (1 - v) + (b + (c - b) * u) * v,
    ];
    for (const [lo, hi] of [
      [0, 0.09],
      [0.09, 0.52],
      [0.52, 0.9],
      [0.9, 1],
    ]) {
      for (const [l, h] of [
        [0, 0.49],
        [0.49, 0.79],
        [0.79, 1],
      ])
        glazing.face(
          hi === 1 || lo === 0 ? ink : sideWindow,
          windowPoint(l, lo),
          windowPoint(h, lo),
          windowPoint(h, hi),
          windowPoint(l, hi),
        );
    }

    // Follow the actual curvature of the window instead of cutting straight
    // across the middle of the glass with a flat pillar.
    const edgePoint = (u: number, v: number): Pt => {
      const point = windowPoint(u, v);
      point[0] += s * 0.009;
      return point;
    };
    for (const [l, h] of [
      [0, 0.09],
      [0.09, 0.52],
      [0.52, 0.9],
      [0.9, 1],
    ]) {
      for (const [u, v, color] of [
        [0, 0.049, paint],
        [0.049, 0.063, ink],
        [exotic ? 0.808 : 0.862, 1, paint],
        [0.619, 0.654, ink],
      ]) {
        if (u === 0.619 && exotic) continue;
        p.face(
          color,
          edgePoint(u, l),
          edgePoint(v, l),
          edgePoint(v, h),
          edgePoint(u, h),
        );
      }
    }
    m.face(
      0x727e99,
      edgePoint(0.04, 0.012),
      edgePoint(0.89, 0.012),
      edgePoint(0.87, 0.055),
      edgePoint(0.04, 0.055),
    );
    p.face(
      paint,
      edgePoint(0, 0.917),
      edgePoint(1, 0.917),
      edgePoint(1, 1),
      edgePoint(0, 1),
    );
    for (let k = 0; k < (pickup ? 2 : 1); k++) {
      const z = -axle + 0.38 + k * 0.16;
      if (pickup)
        m.box(0xffbc62, s * (w + 0.01), belt - 0.214, z, 0.032, 0.058, 0.135);
    }
    // Front and rear sill folds, with a recessed side duct on low bodies.
    m.face(
      tone(0.48),
      [s * (w + 0.004), base + 0.048, -0.79],
      [s * (w + 0.004), base + 0.104, -0.79],
      [s * (w + 0.022), base + 0.162, 0.68],
      [s * (w + 0.019), base + 0.042, 0.76],
    );
    m.face(
      edge,
      [s * (w + 0.006), base + 0.104, -0.79],
      [s * (w + 0.006), base + 0.121, -0.79],
      [s * (w + 0.022), base + 0.184, 0.68],
      [s * (w + 0.022), base + 0.162, 0.68],
    );
    if (exotic || car === 3) {
      for (let j = 0; j < 3; j++)
        m.box(
          0x343747,
          s * (w + 0.04),
          0.421 + j * 0.075,
          0.579 + j * 0.042,
          0.027,
          0.022,
          0.302,
          0.13,
        );
      p.face(
        tone(0.64),
        [s * (w + 0.04), 0.34, 0.76],
        [s * (w + 0.084), 0.325, 0.86],
        [s * (w + 0.08), 0.8, 0.92],
        [s * (w + 0.04), 0.75, 0.848],
      );
    }
    const z = a + 0.22;
    m.box(ink, s * (w + 0.013), belt + 0.075, z, 0.29, 0.062, 0.086);
    p.add(
      new T.SphereGeometry(1, 12, 8).scale(0.145, 0.068, 0.109),
      paint,
      s * (w + 0.117),
      belt + 0.119,
      z,
    );
    m.box(ink, s * (w + 0.107), belt + 0.077, z, 0.213, 0.035, 0.168);
    m.box(
      0xff9744,
      s * (w + 0.14),
      belt + 0.109,
      z - 0.092,
      0.149,
      0.016,
      0.016,
    );
    m.box(dark, s * (w + 0.009), belt - 0.17, 0.38, 0.02, 0.04, 0.19);
    m.box(metal, s * (w + 0.024), belt - 0.162, 0.38, 0.021, 0.022, 0.149);
    m.box(tone(0.67), s * (w + 0.004), belt - 0.328, 0.57, 0.01, 0.477, 0.011);
    m.box(tone(0.67), s * (w + 0.004), belt - 0.328, -0.675, 0.01, 0.49, 0.011);
    m.box(metal, s * (w + 0.105), belt + 0.116, z + 0.098, 0.158, 0.067, 0.011);
    for (const dir of sides) {
      const x = s * (w + 0.068);
      m.box(0xd63619, x, r + 0.018, dir * axle - 0.119, 0.055, r * 0.54, 0.1);
      m.box(0x464859, s * (w - 0.16), r * 0.97, dir * axle, 0.38, 0.085, 0.085);
    }

    m.box(
      d.kit ? ink : tone(0.55),
      s * (w - 0.017),
      base + 0.045,
      0,
      d.kit ? 0.184 : 0.096,
      d.kit ? 0.155 : 0.085,
      2 * (axle - r),
    );
    if (d.kit)
      m.box(
        d.kit === 2 ? edge : paint,
        s * (w + 0.068),
        base - 0.032,
        0,
        0.08,
        0.04,
        2 * (axle - r),
      );
    if (d.decal) {
      const x = s * (w + 0.015);
      for (let j = 0; j < (d.decal === 4 ? 3 : 2); j++) {
        const bottom = base + 0.14 + j * 0.097;
        m.face(
          d.decal === 4 ? [0xff3b35, 0xff9417, 0xffde84][j] : j ? stripe : ink,
          [x, bottom, -0.78],
          [x, bottom + 0.082, -0.78],
          [x, bottom + 0.19, 0.7],
          [x, bottom + 0.1, 0.7],
        );
      }
    }
    if (pickup) {
      m.box(ink, s * 0.86, 1.21, 1.32, 0.12, 0.095, 1.72);
      m.box(metal, s * 0.74, 0.43, axle, 0.09, 0.68, 0.11, 0, 0, s * 0.32);
      m.cylinder(0xffad19, s * 0.69, 0.46, axle, 0.106, 0.106, 0.23);
    } else if (exotic || car === 3) {
      m.face(
        ink,
        [s * (w + 0.016), 0.34, 0.23],
        [s * (w + 0.016), 0.69, 0.55],
        [s * (w + 0.04), 0.75, 0.88],
        [s * (w + 0.04), 0.34, 0.78],
      );
    }
  }
  for (const [z, Z] of [
    [a, b],
    [e, c],
  ]) {
    const strip = (v: number, u: number): Pt => [
      u * ((w - 0.135) * (1 - v) + g * v),
      belt + (roof - belt) * v + 0.018 * (1 - u * u) * Math.sin(Math.PI * v),
      z + (Z - z) * v + Math.sign(z) * 0.069 * (1 - u * u) * (1 - v),
    ];
    for (let i = -5; i < 5; i++) {
      const l = i / 5,
        h = (i + 1) / 5;
      for (const [lo, hi] of [
        [0, 0.06],
        [0.06, 0.44],
        [0.44, 0.87],
        [0.87, 0.947],
        [0.947, 1],
      ])
        glazing.face(
          lo === 0 || hi === 1 ? ink : hi > 0.9 ? sideWindow : wind,
          strip(lo, l),
          strip(lo, h),
          strip(hi, h),
          strip(hi, l),
        );
    }
    for (const s of sides) {
      p.face(
        paint,
        strip(0, s),
        strip(1, s),
        strip(1, s * 0.928),
        strip(0, s * 0.924),
      );
      m.face(
        dark,
        strip(0, s * 0.924),
        strip(1, s * 0.928),
        strip(1, s * 0.904),
        strip(0, s * 0.903),
      );
    }
  }
  for (const s of sides) {
    const profile = [
      [0, 0.003],
      [0.73, 0.003],
      [0.9, -0.004],
      [0.963, -0.017],
      [1, -0.043],
    ];
    for (let i = 1; i < profile.length; i++) {
      const [u, y] = profile[i - 1],
        [v, Y] = profile[i];
      p.face(
        paint,
        [s * g * u, roof + y, b],
        [s * g * u, roof + y, c],
        [s * g * v, roof + Y, c],
        [s * g * v, roof + Y, b],
      );
      for (const z of [b, c])
        p.face(
          paint,
          [s * g * u, roof + y, z],
          [s * g * v, roof + Y, z],
          [s * g * v, roof - 0.046, z],
          [s * g * u, roof - 0.046, z],
        );
    }
    if (car === 0 || pickup || hatch) {
      const z = -L + 0.26,
        Z = a - 0.06;
      p.face(
        tone(0.74),
        [s * 0.305, height(z) + 0.007, z],
        [s * 0.39, height(Z) + 0.008, Z],
        [s * 0.452, height(Z) + 0.039, Z],
        [s * 0.372, height(z) + 0.027, z],
      );
      p.face(
        paint,
        [s * 0.372, height(z) + 0.027, z],
        [s * 0.452, height(Z) + 0.039, Z],
        [s * 0.675, height(Z), Z],
        [s * 0.57, height(z), z],
      );
      if (car === 0 || pickup)
        for (let j = 0; j < 5; j++) {
          const x = z + 0.06 * j;
          m.box(ink, s * 0.46, height(x) + 0.023, x, 0.135, 0.021, 0.038);
        }
    }
  }
  graphic(b, roof + 0.004, c, roof + 0.004);
  if (pickup) {
    m.box(dark, 0, 1.186, 1.35, 1.57, 0.04, 1.56);
    for (let i = -4; i <= 4; i++)
      m.box(0x303243, i * 0.17, 1.221, 1.36, 0.061, 0.035, 1.51);
    for (const s of sides)
      m.box(ink, s * 0.69, 1.44, 0.76, 0.09, 0.091, 0.79, 0.68);
    m.box(ink, 0, 1.68, 0.48, 1.49, 0.085, 0.1);
  } else if (car === 4) {
    for (const s of sides) {
      p.face(
        paint,
        [s * 0.46, roof, c],
        [s * 0.81, deck, e + 0.28],
        [s * 0.7, deck, e + 0.41],
        [s * 0.335, roof, c],
      );
      for (let j = 0; j < 4; j++)
        m.box(
          0x161a2c,
          s * 0.39,
          1.023,
          1.62 + j * 0.121,
          0.414,
          0.057,
          0.064,
          0.2,
        );
    }
    p.face(
      ink,
      [-0.077, roof, c],
      [0.077, roof, c],
      [0.15, deck + 0.022, e + 0.31],
      [-0.15, deck + 0.022, e + 0.31],
    );
  } else if (car === 0 || exotic) {
    for (let j = 1; j <= 5; j++) {
      const t = j / 6;
      m.box(
        ink,
        0,
        roof + 0.019 - (roof - belt) * t,
        c + (e - c) * t,
        2 * (g - 0.055 + 0.084 * t),
        0.039,
        (e - c) * 0.127,
        0.15,
      );
    }
  }
  // Fascias, recessed grilles, light signatures and double-wall tailpipes.
  for (const s of sides) {
    const h = s > 0 ? deck : nose;
    p.box(
      paint,
      0,
      (base + h) / 2,
      s * (L - 0.051),
      end * 2 - 0.052,
      h - base,
      0.105,
    );
    m.box(ink, 0, base + 0.061, s * L, end * 1.98, 0.15, 0.09);
    m.box(
      dark,
      0,
      h - 0.17,
      s * (L + 0.008),
      end * 1.93,
      Math.min(0.273, h - base - 0.065),
      0.036,
    );
    if (d.kit)
      m.box(
        d.kit === 2 ? ink : paint,
        0,
        base - 0.035,
        s * L,
        w * 2 + 0.06,
        0.059,
        0.29,
      );
  }
  for (const s of sides) {
    const y = deck - 0.16;

    const lamp = tint(d, "lamp");
    const px = s * end;
    const top = nose - 0.078;
    // Signature daytime running lights and recessed projector lenses.
    m.face(
      0x151629,
      [px * 0.29, top - 0.126, -L - 0.034],
      [px * 0.94, top - 0.119, -L - 0.034],
      [px * 0.945, top + 0.04, -L - 0.034],
      [px * 0.245, top + 0.015, -L - 0.034],
    );
    for (let i = 0; i < (exotic ? 3 : 2); i++) {
      const x = px * (0.82 - i * (exotic ? 0.135 : 0.22));
      const radius = exotic ? 0.034 : 0.061;
      m.cylinder(
        metal,
        x,
        top - 0.063,
        -L - 0.042,
        radius,
        radius,
        0.022,
        16,
        0,
        half,
      );
      front.cylinder(
        lamp,
        x,
        top - 0.063,
        -L - 0.062,
        radius * 0.72,
        radius * 0.72,
        0.02,
        16,
        0,
        half,
      );
    }
    front.box(
      lamp,
      px * 0.611,
      top + 0.014,
      -L - 0.05,
      end * 0.65,
      0.021,
      0.023,
      0,
      0,
      s * 0.037,
    );
    front.box(
      lamp,
      px * 0.923,
      top - 0.032,
      -L - 0.046,
      0.024,
      0.137,
      0.021,
      0,
      0,
      -s * 0.23,
    );
    m.box(0xff8d18, px * 0.963, top - 0.067, -L - 0.033, 0.028, 0.081, 0.043);
    m.box(ink, px * 0.703, base + 0.104, -L - 0.032, 0.401, 0.139, 0.078);
    for (let j = 0; j < 3; j++)
      m.box(
        0x444757,
        px * 0.703,
        base + 0.048 + j * 0.043,
        -L - 0.079,
        0.342,
        0.013,
        0.026,
      );
    m.box(0x161822, px * 0.49, base + 0.012, -L - 0.039, end, 0.052, 0.204);
    if (!hatch)
      for (let i = 0; i < 7; i++)
        m.box(
          0x373746,
          px * (0.02 + i * 0.035),
          nose - 0.153,
          -L - 0.017,
          0.012,
          0.191,
          0.054,
        );
    for (let j = 0; j < 2; j++)
      m.box(
        0x464558,
        px * 0.625,
        y - 0.116 + j * 0.211,
        L + 0.035,
        0.553,
        0.016,
        0.019,
      );
    if (hatch)
      for (const x of [0.15, 0.43])
        m.cylinder(
          white,
          s * x,
          nose - 0.196,
          -L - 0.078,
          0.119,
          0.119,
          0.105,
          12,
          0,
          half,
        );
    if (d.kit)
      for (let j = 0; j < 3; j++) {
        const z = -L + 0.21 + j * 0.1;
        m.box(ink, s * 0.48, height(z) + 0.02, z, 0.26, 0.037, 0.052);
      }
    if (car === 3)
      for (const x of [0.5, 0.78]) {
        lights.cylinder(
          0xff1231,
          s * x,
          y,
          L + 0.055,
          0.113,
          0.113,
          0.06,
          16,
          0,
          half,
        );
        m.cylinder(ink, s * x, y, L + 0.09, 0.066, 0.066, 0.02, 12, 0, half);
      }
    else if (car === 0) {
      for (let i = 0; i < 3; i++)
        lights.box(
          0xff2023,
          s * (0.435 + i * 0.181),
          y,
          L + 0.051,
          0.115,
          0.184,
          0.048,
          0,
          0,
          -s * 0.17,
        );
    } else if (pickup || hatch) {
      lights.box(
        0xff1925,
        s * end * 0.875,
        y - 0.045,
        L + 0.053,
        0.135,
        0.342,
        0.055,
      );
      m.box(white, s * end * 0.875, y - 0.1, L + 0.085, 0.14, 0.047, 0.02);
    } else {
      lights.box(
        0xff163a,
        s * end * (car === 4 ? 0.46 : 0.62),
        y + 0.026,
        L + 0.053,
        end * (car === 4 ? 0.94 : 0.6),
        0.05,
        0.056,
      );
      lights.box(
        0xff163a,
        s * end * 0.79,
        y - 0.046,
        L + 0.05,
        0.215,
        0.047,
        0.049,
        0,
        0,
        0.33 * s,
      );
    }
    m.add(
      new T.TorusGeometry(0.095, 0.013, 6, 24),
      0xeae4dc,
      s * 0.62,
      base + 0.109,
      L + 0.136,
    );
    m.cylinder(
      metal,
      0.62 * s,
      base + 0.109,
      L + 0.025,
      0.105,
      0.105,
      0.169,
      12,
      0,
      half,
    );
    m.cylinder(
      0x070810,
      0.62 * s,
      base + 0.109,
      L + 0.12,
      0.079,
      0.079,
      0.03,
      12,
      0,
      half,
    );
    for (const x of [0.14, 0.32, 0.45])
      m.box(ink, s * x, base + 0.023, L + 0.023, 0.049, 0.173, 0.148);
    if (d.wing) {
      const size = [0, 0.084, 0.32, 0.445][d.wing],
        z = hatch ? c : L - 0.167,
        y = hatch ? roof : deck;
      m.box(dark, s * 0.665, y + size / 2, z, 0.067, size, 0.143);
      if (d.wing > 1) m.box(ink, s * w, y + size, z, 0.061, 0.163, 0.38);
      if (s === 1)
        m.box(
          d.wing === 3 ? dark : paint,
          0,
          y + size,
          z,
          w * 2,
          0.066,
          0.239,
          -0.1,
        );
    }
  }
  const fascia = new Model();
  fascia.box(0x282532, 0, 0, 0, end * 1.949, 0.109, 0.111);
  fascia.box(metal, 0, 0.047, 0.021, end * 1.924, 0.014, 0.096);
  const bumper = fascia.mesh();
  bumper.name = "bumper";
  bumper.position.set(0, base + 0.132, L + 0.018);

  for (const s of sides) {
    m.box(
      0xff2c15,
      s * end * 0.765,
      base + 0.135,
      L + 0.079,
      0.268,
      0.032,
      0.014,
    );
    m.box(0x94a2b5, s * 0.618, base + 0.105, L + 0.064, 0.24, 0.011, 0.074);
  }
  if (car === 0 || car === 3 || car === 4) {
    m.box(ink, 0, deck + 0.028, L - 0.066, end * 1.97, 0.057, 0.143, -0.09);
    m.box(edge, 0, deck + 0.052, L - 0.06, end * 1.965, 0.016, 0.104);
  }
  if (hatch) {
    m.box(dark, 0, roof + 0.047, c + 0.036, 1.61, 0.061, 0.21);
    for (const s of sides)
      m.box(ink, s * 0.858, 0.248, axle + 0.42, 0.32, 0.32, 0.031);
  } else if (pickup) {
    for (let i = -3; i <= 3; i++)
      m.box(tone(0.7), i * 0.148, deck - 0.419, L + 0.011, 0.097, 0.153, 0.041);
  }

  for (const s of sides) {
    // Return the bumper around the corner. Chamfered lips catch the rim light.
    for (const dir of sides) {
      const h = dir > 0 ? deck : nose;
      const point = (x: number, y: number, z: number): Pt => [
        s * x,
        y,
        dir * (L + z),
      ];
      p.face(
        paint,
        point(end - 0.043, base + 0.041, 0.044),
        point(end + 0.052, base + 0.077, -0.14),
        point(end + 0.048, h - 0.08, -0.14),
        point(end - 0.04, h - 0.043, 0.029),
      );
      p.face(
        tone(0.75),
        point(end - 0.043, base + 0.041, 0.044),
        point(end - 0.11, base + 0.125, 0.039),
        point(end + 0.051, base + 0.182, -0.184),
        point(end + 0.052, base + 0.077, -0.14),
      );
    }
    if (car === 0)
      m.box(
        0x242333,
        s * 0.372,
        deck - 0.157,
        L + 0.084,
        0.05,
        0.192,
        0.019,
        0,
        0,
        -s * 0.19,
      );
    if (car === 0)
      for (let i = 0; i < 3; i++) {
        const x = s * (0.435 + i * 0.181);
        m.box(0xff9281, x, deck - 0.111, L + 0.083, 0.066, 0.017, 0.011);
        m.box(0x9a0921, x, deck - 0.218, L + 0.081, 0.083, 0.022, 0.009);
      }
    if (pickup) {
      m.box(ink, s * 0.729, roof + 0.038, b + 0.09, 0.092, 0.067, 0.201);
      m.box(0xffa337, s * 0.729, roof + 0.041, b - 0.012, 0.085, 0.047, 0.026);
      m.box(ink, s * (w + 0.022), 0.449, 0, 0.169, 0.083, 1.73);
    }
  }
  const plate = deck - 0.291;
  m.box(ink, 0, plate, L + 0.051, 0.466, 0.173, 0.064);
  m.box(0xffd57c, 0, plate, L + 0.086, 0.402, 0.128, 0.012);
  for (const [idx, bitmap] of [
    "010101111101101",
    "111010010010010",
    "111100111001111",
  ].entries())
    for (let i = 0; i < bitmap.length; i++)
      if (bitmap[i] === "1")
        m.box(
          ink,
          (idx - 1) * 0.112 + ((i % 3) - 1) * 0.027,
          plate + (2 - Math.floor(i / 3)) * 0.019,
          L + 0.095,
          0.028,
          0.021,
          0.009,
        );
  m.box(metal, 0, deck - 0.109, L + 0.039, 0.092, 0.054, 0.024, 0, 0, 0.785);
  m.box(ink, 0, deck - 0.109, L + 0.054, 0.062, 0.023, 0.011, 0, 0, 0.785);
  const body = new T.Group();
  body.name = "body";
  root.add(body);
  body.add(bumper);
  body.add(lacquer(p, d.finish), lacquer(glazing, d.finish, true), m.mesh());
  const headlights = front.mesh();
  headlights.material.emissive.setHex(tint(d, "lamp"));
  headlights.material.emissiveIntensity = 0.89;
  body.add(headlights);
  const signal = lights.mesh();
  signal.name = "tail";
  signal.material.emissive.setHex(0xc0000c);
  body.add(signal);
  wheels(root, car, d);
  root.add(contactShadow(w, L));
  if (d.glow) root.add(reflection(tint(d, "glow"), 0, 0, 4.5, 6));
  for (const s of sides) {
    const tail = reflection(0xff0c16, s * 0.7, L + 0.22, 1.34, 2.1);
    tail.name = "reflection";
    tail.material.uniforms.power.value = 0.18;
    root.add(tail);
  }
  return root;
}
