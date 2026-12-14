import * as T from "three";
import { Model } from "../kit/scene";
import { pine } from "../kit/island";
import type { Shore } from "../kit/island";
import type { Hole } from "./sim";

// The fairway, foliage, cliff rim and open water form one palette per region.
export const regions = [
  {
    grass: [0x59b845, 0x77c94a],
    leaves: [0x146549, 0x109654, 0x93d638],
    rock: 0xc87542,
    sea: 0x13629e,
    shore: 0x2edcca,
  },
  {
    grass: [0x20a570, 0x4ec58a],
    leaves: [0x9e3831, 0xf56727, 0xffbc38],
    rock: 0xbb5031,
    sea: 0x40448b,
    shore: 0x3fbaba,
  },
  {
    grass: [0x497db0, 0x5897c9],
    leaves: [0x244878, 0x85bfe4, 0xf5ffff],
    rock: 0x739fc9,
    sea: 0x213d89,
    shore: 0x61deed,
  },
  {
    grass: [0x17975a, 0x35b768],
    leaves: [0x075648, 0x1f9955, 0x9edb38],
    rock: 0xee9863,
    sea: 0x1258b2,
    shore: 0x19d6bc,
  },
  {
    grass: [0x327b84, 0x459c99],
    leaves: [0x335692, 0x89b6ef, 0xe5ffff],
    rock: 0x7069a4,
    sea: 0x342070,
    shore: 0x467ecc,
  },
  {
    grass: [0x386a69, 0x438479],
    leaves: [0x873462, 0xef6e95, 0xffb6ce],
    rock: 0x733859,
    sea: 0x201346,
    shore: 0x5d4b99,
  },
];
export function tide(view: Shore, world: number) {
  const palette = regions[world];
  const mat = view.waves;
  if (!mat.uniforms.deep) {
    mat.uniforms.deep = { value: new T.Color() };
    mat.uniforms.reef = { value: new T.Color() };
    mat.fragmentShader = `varying vec3 p; uniform vec3 deep,reef; uniform float clock;
    void main(){
      vec2 uv=floor(p.xz*9.)/9.;
      float r=length(max(abs(uv)-vec2(4.9,6.4),0.));
      float a=sin(uv.y*2.1+uv.x*.6+clock)+sin(uv.x*1.8+uv.y-clock*.7);
      float coast=r+a*.19;
      vec3 col=mix(reef,deep,smoothstep(-1.,8.,coast));
      float glint=sin(uv.x*3.+clock)+cos(uv.y*9.+a*1.2+clock);
      col+=.11*step(1.77,glint)+.05*step(glint,-1.65);
      col=mix(col,vec3(.8,1.,1.),.44*(1.-smoothstep(.12,.29,abs(coast-.5-.12*sin(clock*2.)))));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`;
  }
  mat.uniforms.deep.value.setHex(palette.sea);
  mat.uniforms.reef.value.setHex(palette.shore);
  view.foam.visible = false;
}
export function tree(
  m: Model,
  world: number,
  x: number,
  y: number,
  z: number,
  h: number,
  index: number,
) {
  const leaves = regions[world].leaves;
  if (world === 3) {
    for (let i = 0; i < 5; i++)
      m.box(
        i % 2 ? 0xa95837 : 0xd98845,
        x + i * 0.05,
        y + h * (0.1 + 0.2 * i),
        z,
        0.24,
        h * 0.21,
        0.25,
      );
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      for (let k = 0; k < 2; k++) {
        const d = 0.32 + 0.45 * k;
        m.box(
          leaves[(i + k) % 3],
          x + 0.21 + Math.cos(a) * d,
          y + h + 0.15 - k * 0.18,
          z - Math.sin(a) * d,
          0.63,
          0.14,
          0.39,
          0,
          a,
          k ? -0.58 : 0.25,
        );
      }
    }
    m.box(0xff8844, x, y + h - 0.14, z + 0.2, 0.38, 0.36, 0.32);
  } else if (world === 5 || world === 1 || (world === 0 && index % 2 === 0)) {
    m.box(0x77382c, x, y + h * 0.28, z, 0.26, h * 0.59, 0.27);
    m.box(leaves[0], x, y + h * 0.54, z, 1.27, 0.57, 1.25);
    for (let j = 0; j < 5; j++)
      m.box(
        leaves[(j % 2) + 1],
        x + 0.49 * Math.sin(j * 2.4),
        y + h * 0.72 + 0.18 * Math.cos(j * 3),
        z + 0.48 * Math.cos(j * 2.4),
        0.82,
        0.72,
        0.76,
      );
    m.box(leaves[2], x, y + h * 0.92, z, 0.86, 0.55, 0.87);
  } else pine(m, x, y, z, h, leaves);
}
export function shoreDetails(m: Model, world: number) {
  const frost = world === 2 || world === 4;
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const x = sign * (6.4 + 0.48 * Math.sin(i * 8)),
        z = i * 1.68 - 6.8;
      m.rock(frost ? 0xc7eafa : 0x617995, x, -1.53, z, 0.54, 0.84, 0.65);
      if (!frost) {
        m.cylinder(
          0x28875d,
          x + sign * 0.41,
          -1.86,
          z + 0.69,
          0.38,
          0.38,
          0.06,
        );
        m.box(
          i % 2 ? 0xff7c92 : 0xffea73,
          x + sign * 0.41,
          -1.75,
          z + 0.69,
          0.19,
          0.19,
          0.19,
        );
      }
    }
    for (const end of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const x = sign * (1.5 + k * 0.68),
          z = end * (7 + 0.34 * Math.cos(k * 5));
        m.box(
          frost ? 0xd4faff : regions[world].rock,
          x,
          -1.59,
          z,
          0.73,
          0.98,
          1.4,
        );
        m.box(
          frost ? 0xf1faff : regions[world].grass[0],
          x,
          -1.06,
          z,
          0.74,
          0.18,
          1.41,
        );
        for (let i = -1; i <= 1; i++)
          m.box(
            regions[world].leaves[i + 1],
            x + i * 0.16,
            -0.78,
            z + 0.2,
            0.12,
            0.42 + i * 0.1,
            0.12,
            0,
            0,
            -i * 0.4,
          );
      }
      // Light the edges of the jetty.
      m.box(0x6c4031, sign * 0.9, -1.06, end * 8.4, 0.25, 1.62, 0.27);
      m.box(0xffcd58, sign * 0.9, -0.28, end * 8.4, 0.36, 0.45, 0.36);
      m.box(0x682b3b, sign * 0.9, 0.01, end * 8.4, 0.5, 0.14, 0.52);
    }
  }
  for (const end of [-1, 1])
    for (let i = 0; i < 8; i++)
      m.box(
        i % 2 ? 0xb86538 : 0xe09755,
        0,
        -0.94,
        end * (6.56 + 0.31 * i),
        1.72,
        0.24,
        0.29,
      );
  if (world === 5) {
    for (const s of [-1, 1]) {
      m.box(0xd34737, 2.4 * s, 1, -8.6, 0.32, 5.3, 0.38);
      m.box(0xffce54, 2.4 * s, 2.5, -8.6, 0.39, 0.26, 0.43);
      for (const k of [1, 2])
        m.box(0xff8846, k * s, 2.27, -8.6, 0.45, 0.58, 0.46);
    }
    m.box(0xcf4738, 0, 2.72, -8.6, 6, 0.29, 0.37);
    m.box(0x331943, 0, 3.52, -8.6, 7, 0.32, 0.65);
  }
}
export function terrain(m: Model, h: Hole) {
  for (const kind of ["sand", "ice"] as const) {
    const patch = h[kind];
    if (!patch) continue;
    const [x, z, w, d] = patch,
      sand = kind === "sand";
    m.box(sand ? 0xc37f37 : 0x328ac9, x, 0.014, z, w, 0.026, d);
    m.box(sand ? 0xffce73 : 0x85e7ff, x, 0.026, z, w - 0.1, 0.022, d - 0.1);
    for (let j = 0; j < w * d * 2; j++) {
      m.box(
        sand ? (j % 2 ? 0xeaa455 : 0xffe9a7) : 0xdafaff,
        x + Math.sin(j * 71) * (0.5 * w - 0.35),
        0.044,
        z + Math.cos(j * 4.1) * (0.5 * d - 0.15),
        sand ? 0.14 : 0.58,
        0.012,
        0.065,
        0,
        sand ? 0 : 0.36,
      );
    }
  }
}
export function wildlife() {
  const m = new Model();
  for (let i = 0; i < 3; i++) {
    const x = -i * 0.94,
      z = 0.31 * Math.sin(i * 4),
      s = i ? 0.68 : 1;
    const body = i ? 0xffce37 : 0xfff6db;
    m.box(body, x, 0.18 * s, z, 0.78 * s, 0.44 * s, 0.52 * s);
    m.box(
      i ? body : 0x176550,
      x + 0.3 * s,
      0.52 * s,
      z,
      0.45 * s,
      0.45 * s,
      0.43 * s,
    );
    m.box(0xff8034, x + 0.59 * s, 0.48 * s, z, 0.21 * s, 0.11 * s, 0.29 * s);
    for (const k of [-1, 1]) {
      m.box(
        0x202034,
        x + 0.37 * s,
        0.6 * s,
        z + 0.216 * s * k,
        0.08 * s,
        0.08 * s,
        0.024 * s,
      );
      m.box(
        i ? 0xffa830 : 0xa76943,
        x - 0.1 * s,
        0.26 * s,
        z + 0.25 * s * k,
        0.39 * s,
        0.2 * s,
        0.1 * s,
      );
      m.box(
        0x94eeff,
        x - 0.38,
        0.006,
        z + 0.38 * k,
        0.7,
        0.02,
        0.065,
        0,
        0.3 * k,
      );
    }
  }
  return m.mesh();
}
export function pennant() {
  const m = new Model();
  for (let i = 0; i < 7; i++)
    m.box(
      i % 3 === 1 ? 0xff5225 : 0xf82123,
      0.12 + i * 0.145,
      0,
      0,
      0.15,
      0.79 - i * 0.092,
      0.08,
    );
  const flag = m.mesh(),
    v = flag.geometry.getAttribute("position");
  const base = Array.from({ length: v.count }, (_, i) => v.getZ(i));
  return {
    flag,
    wave(t: number) {
      for (let i = 0; i < v.count; i++) {
        const x = v.getX(i);
        // Preserve front/back thickness using the original face, not previous deformation.
        v.setZ(i, base[i] + 0.23 * x * Math.sin(t * 5.8 - x * 5));
      }
      v.needsUpdate = true;
    },
  };
}
