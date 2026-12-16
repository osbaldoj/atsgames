import { landmarks } from "./landmarks";
import { districts, span, segment } from "./districts";
import * as T from "three";
import { Model } from "../kit/scene";
import { random } from "./sim";
export { vehicle } from "./vehicle";
const cream = 0xffeaca,
  orange = 0xff480c;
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

export function road(index: number) {
  const moving = new T.Group();
  const m = new Model(),
    rng = random(index * 913 + 4);
  const type = Math.floor(index / span),
    d = districts[type];
  m.box(d.terrain, 0, -0.42, 0, 160, 0.72, segment);
  m.box(d.road, 0, -0.11, 0, 14, 0.22, segment);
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
    landmarks(type, {
      m,
      moving,
      index,
      rng: random(index * 31 + s + 51),
      side: s,
    });
    if (type >= 5) continue;
    if (type === 1) {
      for (let i = 0; i < 22; i++)
        m.box(
          i % 3 ? 0x62d0cf : 0xffe1a0,
          s * (8 + rng() * 37),
          -0.038,
          rng() * 58 - 29,
          1 + rng() * 4,
          0.02,
          0.23,
        );
      m.cylinder(0x8c394b, s * 23, 0, 6, 3, 2, 1.5);
      m.cylinder(cream, s * 23, 3.6, 6, 0.09, 0.09, 7);
      for (let j = 0; j < 6; j++)
        m.box(
          s > 0 ? 0xff6733 : cream,
          s * (23 + (6 - j) * 0.27),
          1.37 + j,
          6,
          (6 - j) * 0.55,
          1,
          0.11,
        );
      if (index % 2 === 1) {
        m.box(0xd65246, s * 9.4, 8, 0, 1.05, 16, 1.05);
        m.box(0xe5654b, s * 4.6, 15, 0, 9.5, 1, 0.88);
        for (const dir of [-1, 1]) {
          m.box(0x8d3843, s * 9.4, 0.17, dir * 13, 0.43, 0.61, 26.5);
          m.box(
            0xe76b58,
            s * 9.4,
            8,
            dir * 13,
            0.25,
            0.25,
            30.016,
            dir * 0.519,
          );
          for (let j = 0; j < 6; j++) {
            const h = 14 - j * 2.28;
            m.box(0xfb8a65, s * 9.4, h / 2, j * 4 * dir, 0.14, h + 1.6, 0.14);
          }
        }
      }
      continue;
    }
    if (type === 3) {
      for (let i = 0; i < 19; i++) {
        const x = s * (9 + rng() * 15),
          h = 4 + rng() * 12,
          z = rng() * 58 - 29;
        m.box(0x275059, x - 1.2, 0.015, z + 1.3, h * 0.45, 0.02, 1.35, 0, 0.69);
        m.cylinder(0x35253d, x, h / 4, z, 0.25, 0.46, h / 2);
        m.cylinder(
          i % 2 ? 0x204661 : 0x255850,
          x,
          h * 0.59,
          z,
          0.04,
          h * 0.21,
          h * 0.76,
          7,
        );
        m.cylinder(0xc8d9e8, x, h * 0.88, z, 0.07, h * 0.102, h * 0.35, 7);
      }
      for (let i = 0; i < 3; i++) {
        const x = s * (30 + rng() * 15),
          z = i * 22 - 22,
          h = 23 + rng() * 26;
        m.cylinder(0x55547b, x, h / 2, z, 0.4, 22, h, 6);
        m.cylinder(0xe1d3ea, x, h * 0.895, z, 0.1, 6, h * 0.25, 6);
      }
      continue;
    }
    if (type === 2 || type === 4) {
      const tint = type === 2 ? 0xffdd95 : 0x72edff;
      for (const z of [-20, 0, 20]) {
        m.box(0x413650, s * 7.2, 3.5, z, 0.16, 7, 0.16);
        m.box(0x413650, s * 6.35, 7, z, 1.92, 0.18, 0.31);
        m.box(tint, s * 5.93, 6.87, z, 1.22, 0.13, 0.33);
        m.box(0x312541, s * 6.49, 0.03, z, 1.9, 0.01, 0.2, 0, 0.35);
        m.box(
          type === 2 ? 0xccac91 : 0x343157,
          s * 13.17,
          0.08,
          z,
          11,
          0.26,
          20,
        );
        m.box(0x234f53, s * 11, 0.78, z + 3, 4, 1.25, 1.5);
        m.box(0x1d343c, s * 11, 0.38, z + 3, 4.5, 0.49, 1.76);
      }
    }
    for (let i = 0; i < 7; i++) {
      const z = i * 8 - 24,
        x = s * (10 + rng() * 12);
      if (type === 0)
        m.rock(
          i % 2 ? 0x933e4e : 0xaa5050,
          x,
          0.25,
          z,
          rng() * 3,
          rng() * 2,
          2,
        );
      m.rock(0x3b6461, s * (7.7 + rng() * 3), 0.38, z - 3, 1.3, 0.84, 1.2);
      if ((index + i) % 3 === 0) palm(m, s * (8 + rng() * 4), z, 5 + rng() * 5);
    }
    for (let i = 0; i < 4; i++) {
      const x = s * (24 + rng() * 24),
        z = i * 15 - 22,
        h = 8 + rng() * 19;
      if (type === 0) {
        m.cylinder(0xa34d58, x, h * 0.31, z, 7, 16, h * 0.68, 7);
        m.cylinder(0xe27257, x, h * 0.71, z, 6, 8, h * 0.23, 7);
        m.cylinder(0x713856, x, h * 0.87, z, 5, 6, h * 0.22, 7);
      } else {
        m.box(type === 4 ? 0x211d42 : 0x5a4967, x, h / 2, z, 10, h, 10);
        for (let y = 2; y < h; y += 2)
          m.box(
            type === 4
              ? y % 6
                ? 0x444490
                : i % 2
                  ? 0xff568a
                  : 0x71ecff
              : y % 6
                ? 0x927284
                : 0xffb969,
            x,
            y,
            z,
            10.08,
            0.6,
            10.08,
          );
        for (let j = -4; j < 5; j += 1.4)
          m.box(0x352f56, x + j, h / 2, z + 5.09, 0.19, h, 0.2);
        m.box(0x453c5a, x, h + 0.8, z, 5, 1.6, 6);
        m.box(0x503353, x, h + 2, z, 0.15, 4, 0.15);
        m.box(0xff5070, x, h + 4.1, z, 0.33, 0.33, 0.33);
      }
    }
  }
  if (index % span === span - 1 && d.name !== "Sakura" && d.name !== "Summit") {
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
  if (type === 3 && index % span === 3) {
    m.box(0x463248, 0, 7, 0, 42, 1.54, 24);
    for (const s of [-1, 1]) {
      m.box(0x3d364a, s * 8, 3.1, 0, 1.5, 6.2, 24);
      for (let z = -10; z <= 10; z += 4)
        m.box(0xffb44d, s * 4, 6.17, z, 1, 0.1, 2);
    }
    m.box(0x252338, 0, 0.005, 0, 11, 0.005, 24);
  }
  const road = m.mesh();
  road.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 local;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocal=position;",
      );
    shader.fragmentShader =
      "varying vec3 local;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    if(abs(local.y)<.004 && abs(local.x)<5.55){
      float lateral=abs(local.x);
      float lane=fract((local.x+1.85)/3.7);
      float grain=fract(52.982*fract(dot(floor(local.xz*45.),vec2(.06711,.00584))));
      float wear=1.-smoothstep(.038,.144,abs(abs(lane-.5)-.217));
      float light=pow(smoothstep(3.68,5.56,lateral),2.);
      float falloff=1.-smoothstep(9.,42.,vViewPosition.z);
      diffuseColor.rgb*=.995-.146*wear+.137*(grain-.5)*falloff;
      diffuseColor.rgb+=light*vec3(.052,.021,.012)+.016*vec3(.61,.68,1.)*pow(max(0.,1.-abs(local.x-.34)/4.2),2.);
    }
    `,
      );
  };
  if (moving.children.length) road.add(moving);
  return road;
}
