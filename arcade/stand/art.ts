import * as T from "three";
import { Model, light, dispose, ink } from "../kit/scene";
import { Grove, schools } from "./sim";
import { terrain } from "./terrain";
function wizard(i: number) {
  const m = new Model(),
    color = schools[i];
  m.cylinder(color, 0, 0.52, 0, 0.3, 0.54, 0.68);
  m.cylinder(0xffde81, 0, 0.21, 0, 0.55, 0.59, 0.1);
  m.rock(ink, 0, 1, 0.22, 0.55, 0.56, 0.6);
  m.cylinder(color, 0, 1.31, 0, 0.46, 0.72, 0.18, 10);
  m.cylinder(color, 0, 1.69, 0, 0.06, 0.45, 0.67);
  m.cylinder(0xffe49d, 0, 1.49, 0, 0.33, 0.41, 0.11);
  m.rock(0xffed8b, 0.12, 2.02, 0, 0.13, 0.12, 0.14);
  for (const s of [-1, 1]) {
    m.rock(0xffe979, 0.15 * s, 1.11, 0.755, 0.072, 0.14, 0.08);
    m.rock(ink, 0.21 * s, 0.1, 0.14, 0.18, 0.14, 0.25);
    m.rock(color, 0.41 * s, 0.73, 0.09, 0.184, 0.22, 0.21);
  }
  m.cylinder(0x542e30, 0.54, 0.8, 0.24, 0.036, 0.063, 1.6);
  m.rock(0xaffff7, 0.54, 1.7, 0.24, 0.155, 0.29, 0.155);
  return m;
}
function foe(i: number, elite = false) {
  const m = new Model(),
    color = [
      0xd45581, 0xff7f31, 0x9f72dc, 0x289fb9, 0xf34249, 0x78c063, 0x3c6385,
      0xdd527f, 0xdc512c, 0x8792ff, 0xed2253,
    ][i];
  m.rock(color, 0, 0.49, 0, 0.56, 0.55, 0.51);
  m.rock(ink, 0, 0.54, 0.29, 0.44, 0.35, 0.31);
  if (i === 3 || i === 9) m.cylinder(0xffcc70, 0, 1.15, 0, 0.44, 0.44, 0.094);
  if (i === 4 || i === 10)
    m.cylinder(0xffeb86, 0, 0.88, 0.33, 0.01, 0.17, 0.78, 5, 0, 0.59);
  if (i === 5) m.rock(0xbdffa4, 0, 1.11, 0, 0.28, 0.24, 0.25);
  if (i === 6) m.cylinder(0x31466a, 0, 0.44, 0, 0.61, 0.74, 0.37, 6);
  if (i >= 8) {
    m.cylinder(0xffce63, 0, 1, 0, 0.59, 0.44, 0.26);
    for (let j = 0; j < 7; j++)
      m.cylinder(
        0xf5df90,
        0.45 * Math.sin(j * 0.9),
        1.28,
        0.45 * Math.cos(j * 0.9),
        0,
        0.14,
        0.48,
        4,
      );
  }
  if (elite) {
    for (const side of [-1, 1]) {
      m.cylinder(
        0xffb11b,
        side * 0.61,
        0.91,
        -0.145,
        0.035,
        0.235,
        1.33,
        5,
        -side * 0.65,
      );
      m.cylinder(
        0xffef84,
        side * 0.76,
        0.63,
        -0.13,
        0.028,
        0.16,
        0.97,
        5,
        -side * 1.19,
      );
      m.rock(0xf53d42, side * 0.48, 0.75, 0.17, 0.11, 0.18, 0.15);
    }
    m.cylinder(0xffdc52, 0, 0.19, 0, 0.58, 0.54, 0.092);
  }
  if (i === 1) m.rock(0xffeb7c, 0, 0.49, -0.53, 0.34, 0.35, 0.39);
  for (const s of [-1, 1]) {
    m.cylinder(0xffdd95, 0.31 * s, 0.95, 0, 0.01, 0.15, 0.5, 5, -s * 0.33);
    m.rock(0xffef67, 0.17 * s, 0.63, 0.55, 0.08, 0.11, 0.075);
    if (i === 2 || i === 7 || i >= 8)
      m.rock(color, 0.56 * s, 0.81, 0.02, 0.37, 0.14, 0.3);
  }
  return m;
}
export class Arena {
  scene = new T.Scene();
  camera = new T.OrthographicCamera(-9, 9, 9, -9, 0.1, 125);
  renderer: T.WebGLRenderer;
  private groups = new Map<string, T.InstancedMesh>();
  private transform = new T.Object3D();
  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    light(this.scene, 0xe3eeff, 0xffebc7);
    this.camera.position.set(0, 22, 25);
    this.camera.lookAt(0, 0, 0);
  }
  put(
    key: string,
    model: () => T.Mesh,
    n: number,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = w,
    d = w,
    a = 0,
  ) {
    let mesh = this.groups.get(key);
    if (!mesh) {
      const base = model();
      mesh = new T.InstancedMesh(base.geometry, base.material, n);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.groups.set(key, mesh);
      this.scene.add(mesh);
    }
    if (mesh.count >= n) return;
    const obj = this.transform;
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.y = a;
    obj.updateMatrix();
    mesh.setMatrixAt(mesh.count++, obj.matrix);
  }
  draw(g: Grove) {
    const put = this.put.bind(this);
    for (const group of this.groups.values()) group.count = 0;
    const nx = Math.min(4, Math.ceil((this.camera.right + 4) / 8)),
      nz = Math.min(4, Math.ceil((this.camera.top * 1.53 + 4) / 8));
    for (let i = -nx; i <= nx; i++)
      for (let j = -nz; j <= nz; j++) {
        const x = (Math.round(g.x / 8) + i) * 8,
          z = (Math.round(g.z / 8) + j) * 8;
        const n = Math.abs(Math.trunc(Math.sin(x * 37 + z * 73) * 979)) % 7;
        put(
          "ground" + g.map + n,
          () => terrain(g.map, n),
          81,
          x - g.x,
          0,
          z - g.z,
        );
      }
    const shadow = (x: number, z: number, s: number) =>
      put(
        "ground-shadow",
        () =>
          new T.Mesh(
            new T.CircleGeometry(1, 12).rotateX(-Math.PI / 2),
            new T.MeshBasicMaterial({
              color: 0x141733,
              transparent: true,
              opacity: 0.38,
            }),
          ),
        90,
        x,
        0.01,
        z,
        s,
        1,
        s * 0.74,
      );
    shadow(0, 0, 0.75);
    put(
      "base",
      () =>
        new T.Mesh(
          new T.RingGeometry(0.85, 0.96, 30).rotateX(-Math.PI / 2),
          new T.MeshBasicMaterial({ color: 0xedfff1 }),
        ),
      1,
      0,
      0.1,
      0,
      g.shield > 0 ? 1.21 : 1,
    );
    put(
      "hero" + g.hero,
      () => wizard(g.hero).mesh(),
      1,
      0,
      0.07 + 0.06 * Math.sin(g.time * 9),
      0,
      1,
      1,
      1,
      Math.atan2(g.dx, g.dz) * 0.24,
    );
    if (g.rune) {
      const x = g.rune.x - g.x,
        z = g.rune.z - g.z;
      put(
        "shrine",
        () =>
          new T.Mesh(
            new T.RingGeometry(0.76, 0.96, 6).rotateX(-Math.PI / 2),
            new T.MeshBasicMaterial({ color: 0x55ffb8 }),
          ),
        1,
        x,
        0.099,
        z,
        1.15,
      );
      put(
        "rune",
        () =>
          new T.Mesh(
            new T.OctahedronGeometry(0.52),
            new T.MeshBasicMaterial({ color: 0x8cff8b }),
          ),
        1,
        x,
        1 + 0.19 * Math.cos(g.time * 4),
        z,
        1,
        1.58,
        1,
        g.time * 3,
      );
      put(
        "rune-tip",
        () =>
          new T.Mesh(
            new T.OctahedronGeometry(0.31),
            new T.MeshBasicMaterial({ color: 0xfffead }),
          ),
        1,
        x,
        2.11 + 0.19 * Math.cos(g.time * 4),
        z,
        1,
        0.68,
        1,
        g.time,
      );
    }
    for (const e of g.foes) {
      const s =
          (e.kind >= 8
            ? 2
            : e.elite
              ? 1.38
              : e.kind === 1
                ? 0.78
                : e.kind === 6
                  ? 1.17
                  : 1) * (e.flash > 0 ? 1.12 : 1),
        x = e.x - g.x,
        z = e.z - g.z;
      shadow(x, z, 0.56 * s);
      if (e.elite)
        put(
          "elite",
          () =>
            new T.Mesh(
              new T.RingGeometry(0.76, 0.89, 6).rotateX(-Math.PI / 2),
              new T.MeshBasicMaterial({ color: 0xffb536 }),
            ),
          88,
          x,
          0.091,
          z,
          1.2,
        );
      put(
        (e.elite ? "elite-" : "foe") + e.kind,
        () => foe(e.kind, e.elite).mesh(),
        88,
        x,
        0.05 + Math.abs(Math.sin(e.age * 8)) * 0.24,
        z,
        s,
        s,
        s,
        -x * 0.13,
      );
      if (e.kind >= 8) {
        put(
          "hp",
          () =>
            new T.Mesh(
              new T.BoxGeometry(1, 0.15, 0.15),
              new T.MeshBasicMaterial({ color: 0xffc44c }),
            ),
          3,
          x,
          3.8,
          z,
          (2 * e.hp) / e.max,
          1,
          1,
        );
      }
      if (e.telegraph > 0)
        put(
          "cast",
          () =>
            new T.Mesh(
              new T.RingGeometry(0.87, 1, 32).rotateX(-Math.PI / 2),
              new T.MeshBasicMaterial({ color: 0xffc44d }),
            ),
          90,
          e.aim.x - g.x,
          0.064,
          e.aim.z - g.z,
          1.22,
        );
    }
    for (const h of g.hazards)
      put(
        "hazard" + (h.wait > 0),
        () =>
          new T.Mesh(
            new T.RingGeometry(h.wait > 0 ? 0.91 : 0, 1, 40).rotateX(
              -Math.PI / 2,
            ),
            new T.MeshBasicMaterial({
              color: 0xff463c,
              transparent: true,
              opacity: 0.84,
            }),
          ),
        30,
        h.x - g.x,
        0.054,
        h.z - g.z,
        h.radius,
      );
    for (const drop of g.gems)
      put(
        "gem",
        () =>
          new T.Mesh(
            new T.OctahedronGeometry(0.21),
            new T.MeshBasicMaterial({ color: 0x8cffff }),
          ),
        150,
        drop.x - g.x,
        0.37,
        drop.z - g.z,
        1,
        1.65,
        1,
        g.time * 2,
      );
    if (g.spells[3])
      for (let i = 0; i < 3; i++) {
        const a = g.time * 3 + (i * Math.PI * 2) / 3;
        put(
          "wisps",
          () =>
            new T.Mesh(
              new T.OctahedronGeometry(0.184),
              new T.MeshBasicMaterial({ color: schools[3] }),
            ),
          3,
          2.13 * Math.cos(a),
          0.77,
          2.13 * Math.sin(a),
        );
      }
    for (const fx of g.effects) {
      const dx = fx.target.x - fx.x,
        dz = fx.target.z - fx.z;
      const jump = 1 - fx.remaining / 0.21;
      for (let j = 0; j < 4; j++) {
        const a = j * 1.57 + jump * 3;
        put(
          "flair" + fx.spell,
          () =>
            new T.Mesh(
              new T.OctahedronGeometry(0.14),
              new T.MeshBasicMaterial({ color: schools[fx.spell] }),
            ),
          288,
          fx.target.x - g.x + Math.cos(a) * jump,
          0.71 + Math.sin(jump * 3.14) * 0.81,
          fx.target.z - g.z + Math.sin(a) * jump,
          1 - jump,
        );
      }
      if (fx.spell === 1 || fx.spell === 4) {
        put(
          "ring" + fx.spell,
          () =>
            new T.Mesh(
              new T.RingGeometry(0.95, 1, 28).rotateX(-Math.PI / 2),
              new T.MeshBasicMaterial({ color: schools[fx.spell] }),
            ),
          4,
          fx.x - g.x,
          0.14,
          fx.z - g.z,
          3 * jump,
        );
        continue;
      }
      put(
        "fx" + fx.spell,
        () =>
          new T.Mesh(
            new T.BoxGeometry(1, 1, 1),
            new T.MeshBasicMaterial({ color: schools[fx.spell] }),
          ),
        72,
        fx.x - g.x + dx / 2,
        0.75,
        fx.z - g.z + dz / 2,
        fx.remaining * 0.52,
        0.094,
        Math.hypot(dx, dz),
        Math.atan2(dx, dz),
      );
    }
    for (const item of this.groups.values())
      if (item.count) item.instanceMatrix.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }
  resize(dpr: number) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight,
      aspect = w / h,
      k = Math.max(h < 520 ? 5.95 : 6.8, 6.7 / aspect),
      c = this.camera;
    c.top = k;
    c.bottom = -k;
    c.left = -k * aspect;
    c.right = k * aspect;
    c.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(dpr, devicePixelRatio));
    this.renderer.setSize(w, h, false);
  }
  destroy() {
    for (const i of this.groups.values()) i.dispose();
    dispose(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
