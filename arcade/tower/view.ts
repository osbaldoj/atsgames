import { Debris } from "./dust";
import { skyline, podium, balloon } from "./city";
import * as T from "three";
import { Model, light, dispose } from "../kit/scene";
import { Stack, districts, height } from "./sim";
export function floor(district: number, kind: number) {
  const d = districts[district],
    m = new Model();
  m.box(d.paint, 0, 0.6, 0, 4, 1.16, 3.35);
  m.box(0x433952, 0, 0.09, 0, 4.18, 0.18, 3.52);
  m.box(kind === 1 ? 0x09b699 : d.roof, 0, 1.18, 0, 4.2, 0.2, 3.56);
  for (const x of [-1.38, -0.46, 0.46, 1.38]) {
    m.box(d.glass, x, 0.62, 1.69, 0.62, 0.68, 0.08);
    m.box(
      district === 2 ? 0x635677 : 0x66cce0,
      x - 0.19,
      0.72,
      1.75,
      0.088,
      0.36,
      0.04,
    );
    m.box(0xffefca, x, 0.28, 1.76, 0.7, 0.1, 0.16);
  }
  for (const z of [-1, 0, 1]) m.box(d.glass, 2, 0.62, z, 0.09, 0.68, 0.7);
  for (const side of [-1, 1]) {
    const x = side * 1.38;
    if (kind === 2) m.box(0xe46331, x, 0.55, 1.83, 0.65, 0.24, 0.14);
    else {
      m.box(0xffcfb2, x, 0.43, 1.9, 0.74, 0.08, 0.28);
      for (let i = -2; i <= 2; i++)
        m.box(0x564457, x + i * 0.16, 0.36, 2, 0.044, 0.22, 0.06);
    }
  }
  return m.mesh();
}
export class Skyline {
  renderer: T.WebGLRenderer;
  camera = new T.OrthographicCamera(-6, 6, 9, -9, 0.1, 140);
  scene = new T.Scene();
  templates: T.Mesh[] = [];
  city = districts.map((_, i) => skyline(i));
  building = new T.Group();
  hook = new Model();
  cable: T.Mesh;
  guide: T.Mesh;
  focus = 2.8;
  models = new Map<number, T.Mesh>();
  time = 0;
  dust = new Debris();
  aerostat = balloon();
  bg = new T.Color();
  constructor(
    public canvas: HTMLCanvasElement,
    public sim: Stack,
  ) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    light(this.scene, 0xfcffff, 0xfff3d8);
    this.scene.add(this.building, ...this.city, this.aerostat);
    this.scene.background = this.bg;
    this.scene.fog = new T.Fog(0xd8e8fa, 35, 51);
    this.building.add(podium(), this.dust.group);
    this.camera.position.set(8, 8, 32);
    this.camera.lookAt(0, 0, 0);
    const crane = this.hook;
    for (let s of [-1, 1])
      crane.box(0x45394d, s * 0.77, 9, 0, 0.048, 18, 0.048);
    crane.box(0xf6b032, 0, 0.18, 0, 2.6, 0.38, 0.47);
    for (let x = -1; x < 1.1; x += 0.43)
      crane.box(0x423540, x, 0.17, 0.25, 0.16, 0.34, 0.02, 0, 0, -0.42);
    for (let side of [-1, 1])
      crane.box(0xe44931, side * 1.34, 0.22, 0, 0.2, 0.56, 0.74);
    this.cable = crane.mesh();
    this.guide = new T.Mesh(
      new T.BoxGeometry(0.14, 0.068, 3.42),
      new T.MeshBasicMaterial({ color: 0xfffbec }),
    );
    this.scene.add(this.cable, this.guide);
  }
  resize(dpr: number) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight,
      a = w / h;
    const size = Math.max(16, 12.6 / a);
    this.camera.left = (-size * a) / 2;
    this.camera.right = (size * a) / 2;
    this.camera.top = size / 2;
    this.camera.bottom = -size / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, dpr));
    this.renderer.setSize(w, h, false);
  }
  draw(dt: number, fall: number) {
    const sim = this.sim,
      theme = sim.district;
    this.bg.set(districts[theme].sky);
    this.scene.fog!.color.copy(this.bg);
    this.time += dt;
    this.dust.tick(dt);
    this.aerostat.position.set(
      -10 + Math.sin(this.time * 0.12) * 2,
      2 + Math.sin(this.time * 0.53) * 1.18,
      -5,
    );
    for (const [i, obj] of this.models)
      if (i < sim.count - 18) {
        this.models.delete(i);
        this.building.remove(obj);
      }
    this.city.forEach((c, i) => (c.visible = i === theme));
    this.focus += (sim.count * height + 2.8 - this.focus) * Math.min(1, dt * 8);
    this.building.position.y = -this.focus;
    // Pivot around the crown so distant floors cannot amplify camera shake.
    this.building.position.x = -Math.sin(sim.lean) * sim.count * height;
    this.building.rotation.z = -sim.lean;
    for (let j = Math.max(sim.count - 18, 0); j <= sim.count + 1; j++) {
      const piece = sim.pieces[j];
      if (!this.models.has(j)) {
        const key = theme * 3 + (piece?.kind ?? sim.kind);
        const model = (this.templates[key] ??= floor(
          theme,
          piece?.kind ?? sim.kind,
        )).clone();
        this.building.add(model);
        this.models.set(j, model);
      }
      const obj = this.models.get(j)!;
      obj.visible = j > sim.count - 24 && (!sim.failed || !!piece);
      obj.scale.x = (piece?.width ?? sim.width) / 4.2;
      const d = Math.max(0, sim.flight);
      obj.position.set(
        piece?.x ?? (sim.flight < 0 ? sim.x : sim.dropX + sim.gust * d * d),
        j * height + (piece ? 0 : 4 * (1 - d * d)),
        0,
      );
      if (fall && piece && j >= sim.failed) {
        const s = piece.x > 0 ? 1 : -1;
        obj.rotation.z = -fall * s * (1 + (j % 3));
        obj.position.x += fall * s * (1 + (j % 4));
        obj.position.y -= fall * fall * 7;
      }
    }
    const hook = this.models.get(sim.count + 1)!;
    this.cable.visible = this.guide.visible = !sim.failed && sim.flight < 0;
    this.cable.position.set(
      hook.position.x,
      hook.position.y + height - this.focus,
      0,
    );
    (this.guide.material as T.MeshBasicMaterial).color.set(
      Math.abs(sim.predicted - sim.top.x) < sim.tolerance ? 0x43ffce : 0xfffbec,
    );
    this.guide.position.set(
      sim.predicted,
      (sim.count + 1) * height + 0.05 - this.focus,
      0,
    );
    this.renderer.render(this.scene, this.camera);
  }
  destroy() {
    this.scene.add(...this.templates.filter(Boolean));
    dispose(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
