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
    m.cylinder(c, x, 0, 0, radius, radius, w, 20, half);
  disk(dark, r, 0, 0.34);
  disk(0x272837, r * 0.96, 0.15, 0.055);
  disk(metal, r * 0.73, 0.178, 0.02);
  disk(ink, r * 0.68, 0.19, 0.015);
  disk(0x616579, r * 0.47, 0.2, 0.01);
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n;
    for (const offset of d.wheel === 2
      ? [-0.32, 0.32]
      : [d.wheel === 1 ? 0.44 : 0])
      m.box(
        rim,
        0.217,
        Math.cos(a) * r * 0.37,
        Math.sin(a) * r * 0.37,
        0.045,
        r * 0.65,
        r * (d.wheel === 2 ? 0.062 : d.wheel === 3 ? 0.29 : 0.14),
        a + offset,
      );
  }
  disk(rim, r * 0.2, 0.23, 0.03);
  disk(dark, r * 0.115, 0.249, 0.01);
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
  const stations = [
    -L,
    -axle - r - 0.098,
    -axle - r * 0.99,
    -axle - r * 0.7,
    -axle,
    -axle + r * 0.7,
    -axle + r,
    -axle + r + 0.072,
    0,
    axle - r - 0.072,
    axle - r,
    axle - r * 0.7,
    axle,
    axle + r * 0.7,
    axle + r * 0.99,
    axle + r + 0.098,
    L,
  ];
  const height = (z: number) =>
    z < a
      ? nose + ((belt - nose) * (z + L)) / (a + L)
      : z > e
        ? belt + ((deck - belt) * (z - e)) / (L - e)
        : belt;
  const rows = stations.map((z) => {
    const delta = Math.abs(Math.abs(z) - axle) / r,
      flare = Math.max(0, 1 - delta * 0.85),
      x = Math.abs(z) === L ? end : w + 0.078 * flare;
    const h = height(z),
      y =
        delta > 1.001
          ? base
          : r * (1 + Math.sqrt(Math.max(0, 1 - delta * delta))) + 0.04;
    return { z, x, h, y, top: Math.max(y + 0.099, h) + flare * 0.038 };
  });
  for (let i = 1; i < rows.length; i++) {
    const u = rows[i - 1],
      v = rows[i];
    for (const s of sides) {
      const frame = ({ x, h, y, z, top }: typeof u): Pt[] => [
        [s * (x - 0.055), y, z],
        [s * x, y + 0.04, z],
        [s * x, top - 0.085, z],
        [s * (x - 0.035), top - 0.022, z],
        [s * (x - 0.155), h, z],
        [s * (w - 0.25), h, z],
      ];
      const A = frame(u),
        B = frame(v);
      [tone(0.46), paint, edge, paint, paint].forEach((col, j) =>
        p.face(col, A[j], B[j], B[j + 1], A[j + 1]),
      );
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
  const sideWindow = 0x182c48,
    wind = 0x253e5e;
  for (const s of sides) {
    const outer = s * (w - 0.135),
      inner = s * g;
    m.face(
      sideWindow,
      [outer, belt - 0.006, a],
      [inner, roof - 0.044, b],
      [inner, roof - 0.044, c],
      [outer, belt - 0.006, e],
    );
    const windowPoint = (u: number, v: number): Pt => [
      s * ((w - 0.135) * (1 - v) + g * v + 0.004),
      belt + (roof - 0.044 - belt) * v,
      (a + (e - a) * u) * (1 - v) + (b + (c - b) * u) * v,
    ];
    for (const [lo, hi] of [
      [0.11, 0.27],
      [0.31, 0.342],
    ]) {
      m.face(
        0x344e71,
        windowPoint(lo, 0.08),
        windowPoint(hi, 0.08),
        windowPoint(hi + 0.17, 0.938),
        windowPoint(lo + 0.17, 0.938),
      );
    }
    m.face(
      0x526683,
      windowPoint(0.055, 0.007),
      windowPoint(0.91, 0.007),
      windowPoint(0.91, 0.048),
      windowPoint(0.055, 0.048),
    );
    p.face(
      paint,
      [outer, belt, a],
      [inner, roof, b],
      [inner, roof, b + 0.07],
      [outer, belt, a + 0.092],
    );
    p.face(
      paint,
      [outer, belt, e],
      [inner, roof, c],
      [inner, roof, c - 0.125],
      [outer, belt, e - (exotic ? 0.48 : 0.25)],
    );
    const pillar = (z: number, y: number): Pt => [
      s * (y === belt ? w - 0.127 : g + 0.01),
      y,
      z,
    ];
    if (!exotic)
      m.face(
        dark,
        pillar(c - 0.32, roof - 0.03),
        pillar(c - 0.25, roof - 0.03),
        pillar(c - 0.25, belt),
        pillar(c - 0.34, belt),
      );
    const z = a + 0.22;
    m.box(ink, s * (w + 0.013), belt + 0.075, z, 0.29, 0.062, 0.086);
    p.box(paint, s * (w + 0.103), belt + 0.115, z, 0.215, 0.113, 0.19);
    m.box(dark, s * (w + 0.009), belt - 0.17, 0.38, 0.02, 0.04, 0.19);
    m.box(metal, s * (w + 0.024), belt - 0.162, 0.38, 0.021, 0.022, 0.149);
    m.box(tone(0.67), s * (w + 0.004), belt - 0.328, 0.57, 0.01, 0.477, 0.011);
    m.box(tone(0.67), s * (w + 0.004), belt - 0.328, -0.675, 0.01, 0.49, 0.011);
    m.box(metal, s * (w + 0.105), belt + 0.116, z + 0.098, 0.158, 0.067, 0.011);
    for (const dir of sides) {
      const x = s * (w + 0.077);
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
    const strip = (ratio: number, side: number): Pt => [
      side * ((w - 0.135) * (1 - ratio) + g * ratio),
      belt + (roof - belt) * ratio,
      z + (Z - z) * ratio,
    ];
    for (const [lo, hi, col] of [
      [0, 0.07, dark],
      [0.07, 0.72, wind],
      [0.72, 0.89, 0x385779],
      [0.89, 1, ink],
    ])
      m.face(col, strip(lo, -1), strip(lo, 1), strip(hi, 1), strip(hi, -1));
  }
  p.box(paint, 0, roof - 0.038, (b + c) / 2, 2 * g, 0.087, c - b + 0.044);
  graphic(b, roof + 0.005, c, roof + 0.005);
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
    front.box(
      tint(d, "lamp"),
      s * end * 0.67,
      nose - 0.123,
      -L - 0.038,
      end * 0.5,
      exotic ? 0.056 : 0.104,
      0.05,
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
  m.box(white, 0, deck - 0.286, L + 0.056, 0.386, 0.134, 0.05);
  for (let i = -2; i <= 2; i++)
    m.box(ink, i * 0.058, deck - 0.285, L + 0.085, 0.026, 0.079, 0.01);
  const body = new T.Group();
  body.name = "body";
  root.add(body);
  body.add(bumper);
  const paintwork = p.mesh();
  paintwork.material.dispose();
  body.add(
    new T.Mesh(
      paintwork.geometry,
      new T.MeshPhongMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        shininess: [48, 6, 89, 29][d.finish],
        specular: [0x757078, 0x121212, 0xd0ddff, 0xc7a3ff][d.finish],
      }),
    ),
    m.mesh(),
  );
  const headlights = front.mesh();
  headlights.material.emissive.setHex(tint(d, "lamp"));
  headlights.material.emissiveIntensity = 0.89;
  body.add(headlights);
  const signal = lights.mesh();
  signal.name = "tail";
  signal.material.emissive.setHex(0xc0000c);
  body.add(signal);
  wheels(root, car, d);
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({
      color: 0x030416,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -half;
  shadow.scale.set(1.44, L + 0.44, 1);
  shadow.position.y = 0.017;
  shadow.renderOrder = -1;
  root.add(shadow);
  if (d.glow) root.add(reflection(tint(d, "glow"), 0, 0, 4.5, 6));
  for (const s of sides) {
    const tail = reflection(0xff0c16, s * 0.7, L + 0.22, 1.34, 2.1);
    tail.name = "reflection";
    tail.material.uniforms.power.value = 0.18;
    root.add(tail);
  }
  return root;
}
