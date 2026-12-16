import * as T from "three";
import { Model, ink } from "../kit/scene";
import type { Kind } from "./sim";
import { contactShadow } from "./finish";
import { paints } from "./garage";
const orange = 0xff480c,
  cream = 0xffeaca;
const traffic = [0x2dbdb7, 0xffae19, 0xc7d7f1, 0x6945bc, 0xe4517d];
export const tireRadius = 0.4;
export function vehicle(
  kind: Kind | "hero",
  index = 0,
  variant = 0,
  interceptor = false,
) {
  const m = new Model(),
    root = new T.Group();
  const hero = kind === "hero",
    taxi = kind === "car" && index === 1,
    suv = kind === "car" && index === 2,
    pickup = kind === "car" && index === 3,
    van = kind === "van",
    cop = kind === "cop";
  const paint = hero
      ? paints[index]
      : cop
        ? interceptor
          ? 0x303347
          : 0xf9f4ea
        : traffic[index],
    glass = 0x222844;
  if (kind === "coin") {
    for (const z of [-0.084, 0.084])
      m.add(new T.TorusGeometry(0.402, 0.039, 5, 22), 0xffda57, 0, 0.97, z);

    m.cylinder(0xff9d00, 0, 0.97, 0, 0.47, 0.47, 0.16, 22, 0, Math.PI / 2);
    m.cylinder(0xffea58, 0, 0.97, 0, 0.38, 0.38, 0.18, 22, 0, Math.PI / 2);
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
    if (!hero) {
      // Fewer stations and no separate glass draw for pooled road traffic.
      const tint = new T.Color(paint)
        .lerp(new T.Color(0xffecd5), 0.26)
        .getHex();
      m.box(ink, 0, 0.31, 2.028, 1.92, 0.13, 0.114);
      m.box(0x343246, 0, 0.421, 2.067, 1.87, 0.065, 0.04);
      m.box(0x8e91a7, 0, 0.881, 2.085, 1.7, 0.025, 0.034);
      m.box(0xbb2335, 0, 1.412, 0.832, 0.57, 0.027, 0.036);
      for (const s of [-1, 1]) {
        m.box(tint, s * 0.94, 0.903, 0.04, 0.091, 0.056, 3.87, 0, 0, s * 0.32);
        m.box(ink, s * 0.936, 0.31, 0, 0.1, 0.122, 1.89);
        m.box(0x9899a7, s * 0.98, 0.796, 0.116, 0.024, 0.031, 0.162);
        m.box(0x9899a7, s * 0.98, 0.796, 0.778, 0.024, 0.031, 0.162);
        m.box(0x201e35, s * 0.968, 0.658, 0.34, 0.031, 0.483, 0.021);
        m.box(0xc4c4cd, s * 0.686, 0.265, 2.076, 0.238, 0.116, 0.16);
        m.box(0x141529, s * 0.686, 0.266, 2.17, 0.201, 0.077, 0.012);
        m.box(0xff2a16, s * 0.779, 0.438, 2.092, 0.247, 0.042, 0.026);
        m.box(0x12131e, s * 0.621, 0.48, -2.006, 0.47, 0.129, 0.101);
        if (taxi)
          for (let i = 0; i < 10; i++)
            m.box(
              ink,
              s * 0.982,
              0.689 + (i % 2) * 0.089,
              0.162 * i - 0.74,
              0.036,
              0.089,
              0.157,
            );
        if (van) {
          m.box(0x333348, s * 0.036, 1.577, 2.156, 0.031, 1.321, 0.042);
          m.box(0xbcbdc9, s * 0.128, 1.083, 2.165, 0.137, 0.041, 0.051);
          m.box(0xe63928, s * 0.829, 2.168, 2.14, 0.215, 0.077, 0.063);
        } else if (!suv && !pickup) {
          m.box(
            0x384363,
            s * 0.681,
            1.203,
            1.059,
            0.118,
            0.014,
            0.593,
            0.56,
            0,
            s * 0.12,
          );
          m.box(ink, s * 0.875, 1.18, 0.917, 0.046, 0.074, 0.954, 0.565);
          if (cop) {
            m.box(ink, s * 0.82, 0.496, -2.046, 0.073, 0.56, 0.124);
            m.box(0x363d56, s * 0.773, 0.687, -2.061, 0.243, 0.04, 0.067);
            m.box(0xfbc86e, s * 0.902, 1.071, 1.214, 0.057, 0.081, 0.348, 0.56);
            m.box(0x17192a, s * 0.572, 1.68, 0.497, 0.023, 0.483, 0.024, -0.37);
            m.box(ink, s * 0.583, 0.956, 1.737, 0.114, 0.078, 0.492);
          }
        }
      }
    }
    m.box(ink, 0, 0.34, 0, wide - 0.09, 0.32, 4.03);
    m.box(paint, 0, 0.64, 0.04, wide, 0.51, 3.98);
    if (hero && !index) {
      for (const s of [-1, 1]) {
        m.box(0xff8642, s * 0.955, 0.954, 0.08, 0.055, 0.036, 3.61);
        m.box(0xff995d, s * 0.77, 1.49, 0.05, 0.035, 0.02, 1.3);
        m.box(0xb52012, s * 1.045, 0.54, 0, 0.03, 0.12, 1.5);
        m.box(0x363852, s * 0.71, 1.1, 1.61, 0.18, 0.08, 0.62, -0.45);
      }
      m.box(0x232035, 0, 1.11, 1.85, 1.48, 0.05, 0.28);
    }
    m.box(
      hero && !index ? 0xff7021 : paint,
      0,
      0.91,
      0.07,
      wide - 0.09,
      0.11,
      3.74,
    );
    if (taxi) {
      m.box(ink, 0, 1.51, 0, 0.71, 0.13, 0.28);
      m.box(cream, 0, 1.55, 0.02, 0.62, 0.14, 0.31);
    }
    if (suv) {
      m.box(glass, 0, 1.3, 0.62, 1.82, 0.6, 2.51);
      m.box(paint, 0, 1.65, 0.62, 1.94, 0.18, 2.64);
      for (const k of [-1, 1])
        m.box(ink, 0.72 * k, 1.76, 0.62, 0.07, 0.13, 2.39);
    }
    if (pickup) {
      m.box(ink, 0, 1, 1.35, 1.74, 0.1, 1.06);
      for (const k of [-1, 1])
        m.box(paint, k * 0.9, 1.03, 1.42, 0.13, 0.2, 1.17);
    }
    m.box(glass, 0, 1.11, 0.1, 1.78, 0.48, 1.72);
    m.box(glass, 0, 1.14, -0.92, 1.78, 0.13, 0.95, -0.56);
    if (!pickup) m.box(glass, 0, 1.15, 1.0, 1.78, 0.13, 0.97, 0.56);
    m.box(paint, 0, 1.42, 0.05, 1.81, 0.12, 1.43);
    m.box(ink, 0, 0.71, 2.044, wide - 0.12, 0.37, 0.065);
    m.box(cream, 0, 0.65, 2.09, 0.43, 0.17, 0.04);
    for (const s of [-1, 1]) {
      if (!pickup) m.box(paint, s * 0.9, 1.15, 1.03, 0.11, 0.14, 1, 0.56);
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
    if (hero) {
      for (const s of [-1, 1]) {
        m.box(0xffd383, s * 0.88, 1.33, 1.85, 0.35, 0.025, 0.32);
        m.box(0xff3818, s * 0.67, 0.46, 2.03, 0.51, 0.041, 0.05);
        m.box(0x413b54, s * 1.02, 0.81, 1.29, 0.13, 0.12, 1.02);
        if (!variant) m.box(cream, s * 0.14, 1.49, 0.05, 0.13, 0.022, 1.38);
      }
    }
    if (hero && variant === 1) {
      m.box(paint, 0, 1.54, 1.84, 2.24, 0.08, 0.32);
      for (const s of [-1, 1]) {
        m.box(ink, s * 0.89, 1.4, 1.85, 0.09, 0.3, 0.26);
        m.box(cream, s * 0.33, 1.49, 0, 0.19, 0.02, 1.42);
        m.box(ink, s * 1.075, 0.45, 0, 0.13, 0.16, 1.77);
      }
    }
    if (hero && variant === 2) {
      m.box(paint, 0, 1.21, 0.93, 1.97, 0.77, 1.9);
      m.box(glass, 0, 1.33, 1.9, 1.76, 0.42, 0.12);
      m.box(ink, 0, 1.71, 0.39, 2.04, 0.15, 2.85);
      m.box(paint, 0, 1.84, 0.35, 1.76, 0.15, 2.3);
      for (const s of [-1, 1])
        m.box(ink, s * 0.72, 1.95, 0.35, 0.14, 0.15, 2.4);
    }
    if (!hero) {
      const brake = new T.Mesh(
        new T.BoxGeometry(1.66, 0.092, 0.04),
        new T.MeshBasicMaterial({ color: 0xff3527 }),
      );
      brake.name = "brake";
      brake.position.set(0, 0.792, 2.147);
      root.add(brake);
    }
    if (van) {
      m.box(paint, 0, 1.54, 0.76, 1.99, 1.45, 2.72);
      for (const s of [-1, 1])
        m.box(cream, s * 0.85, 1.02, 2.14, 0.15, 0.15, 0.07);
      m.box(ink, 0, 1.55, 2.13, 1.75, 0.57, 0.06);
    }
    if (cop) {
      m.box(ink, 0, 1.51, 0, 1.61, 0.09, 0.31);
      m.box(ink, 0, 0.5, -2.051, 1.47, 0.16, 0.18);
      m.box(0xffcc56, 0, 0.89, 2.084, 1.6, 0.049, 0.042);
      for (const k of [-1, 1]) {
        m.box(ink, k * 0.98, 0.75, 0, 0.051, 0.23, 3.62);
        m.box(0xffbf44, k * 1.013, 0.75, 0, 0.02, 0.18, 0.36);
        if (interceptor) m.box(ink, 0.79 * k, 1.081, 1.72, 0.12, 0.25, 0.21);
      }
      if (interceptor) m.box(ink, 0, 1.2, 1.72, 2.05, 0.1, 0.29);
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
    const radius = hero ? tireRadius : 0.365;
    rim.cylinder(0x101222, 0, 0, 0, radius, radius, 0.34, 12, Math.PI / 2);
    rim.cylinder(0xafadbf, 0, 0, 0, 0.237, 0.237, 0.36, 12, Math.PI / 2);
    for (let i = 0; i < 3; i++)
      rim.box(ink, 0, 0, 0, 0.37, 0.075, 0.431, (i * Math.PI) / 3);
    if (hero) {
      rim.box(cream, 0, 0.145, 0, 0.388, 0.15, 0.052);
      for (let j = 0; j < 3; j++) {
        const a = (j * Math.PI * 2) / 3;
        rim.box(
          0x686f87,
          0,
          Math.cos(a) * 0.395,
          Math.sin(a) * 0.395,
          0.337,
          0.015,
          0.092,
          a,
        );
      }
    }
    const wheel = rim.mesh();
    for (const s of [-1, 1])
      for (const z of [-1.26, 1.29]) {
        const tire = wheel.clone();
        tire.name = "wheel";
        tire.position.set(s * (wide * 0.5 - (hero ? -0.012 : 0.12)), radius, z);
        root.add(tire);
      }
  }
  const body = m.mesh();
  body.name = "body";
  root.add(body);
  if (!hero && kind !== "barrier" && kind !== "cone" && kind !== "coin") {
    root.add(contactShadow(1, 2.15));
    return root;
  }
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
