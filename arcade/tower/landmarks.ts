import { Model } from "../kit/scene";
import { zones } from "./plans";

function arch(m: Model, x: number, y: number, z: number, shade: number) {
  for (const side of [-1, 1]) {
    m.box(shade, x + side * 3, y, z, 0.48, 7, 0.55);
    m.box(0xffc35a, x + side * 3, y + 3.6, z, 0.55, 0.25, 0.64);
  }
  for (let j = -12; j < 12; j++) {
    const rise = (i: number) => 2.8 * (i / 12) ** 2;
    const left = rise(j),
      right = rise(j + 1);
    m.box(
      shade,
      x + j * 0.25 + 0.125,
      y + 0.45 + (left + right) * 0.5,
      z,
      Math.hypot(0.25, right - left) + 0.06,
      0.12,
      0.14,
      0,
      0,
      Math.atan2(right - left, 0.25),
    );
    if (j % 2 === 0)
      m.box(
        shade,
        x + j * 0.25,
        y + (left - 1.1) * 0.5,
        z,
        0.05,
        left + 2,
        0.05,
      );
  }
  m.box(shade, x, y - 1.6, z, 11, 0.4, 0.65);
}
export function skyline(index: number) {
  const d = zones[index],
    m = new Model(),
    night = index === 2 || index === 5;
  const lamp = night ? 0xffce6a : 0xc2f4ff;
  const z = -9;
  // A continuous lower silhouette avoids a visible horizon seam on phones.
  m.box(d.far, -2, -20, z - 2, 120, 31, 3);
  for (let i = -17; i <= 17; i++) {
    const x = i * 2.1 - 2,
      h = 1.7 + Math.sin(i * 23.6 + index) * 1.6;
    const peak = i % 3 === 0;
    const tall = index === 3 || index === 4;
    if (tall || index === 1) {
      const color = index === 3 ? 0x7087ae : index === 4 ? 0x268267 : 0xb44944;
      if (index === 1) {
        m.box(color, x, -6 + h * 0.42, z, 2.2, 7.5, 1);
        m.box(0xe28752, x, -2.25 + h * 0.42, z, 2.25, 0.19, 1.1);
        m.box(0xd46943, x, -2.54 + h * 0.42, z, 2.3, 0.11, 1.1);
        if (peak) m.box(color, x, -2.1 + h * 0.42, z, 1.25, 2, 1);
      } else if (index === 3) {
        const y = h - 2;
        m.cylinder(color, x, y - 4, z, 0, 5, 9, 5);
        m.cylinder(0xd4f8ff, x, y - 0.57, z, 0.005, 1.24, 2.16, 5);
      } else {
        m.rock(color, x, -5, z, 3.5, h + 1.4, 1.8);
        m.rock(0x62b772, x, -5, z + 1, 2.6, 2.5, 1.2);
      }
    } else {
      const y = h - 3.2;
      m.box(d.far, x, y - 6, z, 1.88, 12, 1.7);
      m.box(d.far, x + 0.17, y, z, 1.33, 0.75, 1.3);
      if (peak) {
        m.box(d.far, x, y + 0.75, z, 0.14, 1.7, 0.14);
        m.box(0xff6544, x, y + 1.65, z, 0.17, 0.18, 0.17);
      }
      if (index === 2)
        m.box(i % 2 ? 0xff4c84 : 0x66e7ee, x, y, z + 0.9, 1.85, 0.12, 0.12);
      for (let n = 0; n < 6; n++)
        for (let k = -1; k <= 1; k++)
          if ((i + k * n) % 4 !== 0)
            m.box(
              (i + k + n) % 3 ? d.glass : lamp,
              x + 0.54 * k,
              y - 0.47 - 0.8 * n,
              z + 0.88,
              0.32,
              0.43,
              0.08,
            );
    }
    m.box(d.far, x, -8, z - 7, 2.5, 11 + h * 2, 3);
  }
  if (index === 0 || index === 4)
    arch(m, -10, -1.6, -6, index === 0 ? 0xe55939 : 0xe8c459);
  if (index === 1 || index === 3) arch(m, 7, -1.8, -7, 0x485877);
  if (index === 2 || index === 5) {
    for (let i = 0; i < 94; i++)
      m.box(
        i % 2 ? 0xfdf5f0 : 0x8df7ff,
        Math.sin(i * 4.61) * 25,
        Math.sin(i * 5.6) * 8 + 4,
        -12,
        0.055,
        0.055,
        0.055,
      );
    for (const x of [-11, 5]) {
      m.cylinder(d.far, x, -3.3, -7, 0.26, 0.92, 9, 8);
      m.cylinder(d.glass, x, 1.08, -7, 1.2, 0.72, 0.56, 12);
      m.cylinder(d.far, x, 2.21, -7, 0.023, 0.22, 2, 7);
      m.box(0xf7597b, x, 3.24, -7, 0.13, 0.13, 0.13);
    }
  }
  for (let j = -5; j <= 5; j++) {
    const x = j * 7.7 - 3,
      y = 2.4 + Math.sin(j * 1.7 + 0.8) * 2.3;
    const color = night ? d.far : index === 1 ? 0xffcca0 : 0xf4ffff;
    m.box(color, x, y, -11, 4.9, 0.22, 1.3);
    m.box(color, x - 0.43, y + 0.31, -11, 3.1, 0.51, 1.1);
    m.box(color, x - 0.84, y + 0.7, -11, 1.2, 0.42, 1.1);
  }
  return m.mesh();
}
