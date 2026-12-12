import { Signals } from "./effects";
import { yard, apron, trim } from "./yard";
import * as T from "three";
import { Model, dispose, light } from "../kit/scene";
import { Plant, stages, beltSize, lanes } from "./sim";
const pitch = 5.2,
  span = 5.5;
function machinery(kind: number, lane: number) {
  const m = new Model(),
    part = new Model(),
    paint = lanes[lane].paint;
  m.box(0x203759, 0, 0.23, 0, 2.5, 0.46, 2.5);
  m.box(paint, 0, 0.63, 0, 2.34, 0.46, 2.32);
  if (kind === 0) {
    for (let x of [-0.93, 0.93])
      for (let z of [-0.92, 0.92])
        m.box(0x40516a, x, 1.55, z, 0.25, 1.93, 0.25);
    m.box(paint, 0, 2.62, 0, 2.4, 0.4, 2.34);
    part.cylinder(0x344458, 0, 1.84, 0, 0.41, 0.52, 1.45);
    part.cylinder(0xffbb38, 0, 1.31, 0, 0.63, 0.7, 0.35);
  } else if (kind === 1) {
    m.box(0x345779, 0, 1.55, 0, 2.2, 1.6, 2.22);
    m.box(0xff7131, 0, 1.31, 1.11, 1.66, 0.83, 0.12);
    m.cylinder(0x344058, -0.44, 2.95, -0.4, 0.39, 0.44, 1.33);
    part.box(0xffed81, 0, 1.2, 1.22, 1, 0.33, 0.12);
  } else {
    for (let x of [-1, 1]) m.box(0xe5f2eb, x, 1.65, 0, 0.32, 1.92, 1.66);
    m.box(paint, 0, 2.66, 0, 2.32, 0.41, 2.27);
    part.box(0x263758, 0, 2, 0, 0.85, 0.79, 0.86);
    part.box(0xf77929, 0, 1.56, 0, 1.53, 0.24, 1.46);
  }
  trim(m, kind, paint);
  return [m.mesh(), part.mesh()];
}
function item(lane: number, j: number) {
  const m = new Model();
  if (j === 0) m.rock(lanes[lane].ore, 0, 0.31, 0, 0.37, 0.38, 0.37);
  else if (j === 1) m.box(lanes[lane].ore, 0, 0.19, 0, 0.66, 0.38, 0.87);
  else {
    m.box(0xffc078, 0, 0.41, 0, 0.76, 0.82, 0.74);
    m.box(lanes[lane].paint, 0, 0.42, 0, 0.29, 0.84, 0.76);
  }
  return m.mesh();
}
export class Workshop {
  scene = new T.Scene();
  camera = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 130);
  renderer: T.WebGLRenderer;
  parts: T.Mesh[] = [];
  floors: T.Group[] = [];
  pieces: T.Mesh[][] = [];
  places: T.Vector3[] = [];
  selector = new T.Mesh(
    new T.RingGeometry(1.7, 1.95, 12).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xafff65 }),
  );
  signals: Signals;
  constructor(
    public canvas: HTMLCanvasElement,
    public sim: Plant,
    reduced: boolean,
  ) {
    this.signals = new Signals(reduced);
    this.scene.add(this.signals.group);
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.scene.background = new T.Color(0x172843);
    light(this.scene, 0xe4f5ff, 0xffecc2);
    this.scene.add(this.selector, yard());
    for (let l = 0; l < lanes.length; l++) {
      const g = new T.Group();
      this.scene.add(g);
      this.floors.push(g);
      const m = new Model();
      m.box(0x425670, 0, -0.61, 0, 18.6, 1, 5.4);
      m.box(0xa1b6cb, 0, -0.17, 0, 18.44, 0.32, 5.25);
      for (let j = 0; j < stages; j++) {
        const x = (j - 1) * pitch - 1.68;
        const [body, part] = machinery(j, l);
        body.position.x = part.position.x = x;
        g.add(body, part);
        this.parts.push(part);
        this.places.push(new T.Vector3(x, 1.2, 0));
        for (let z of [-0.76, 0.76])
          m.box(0x273b58, x + pitch / 2, 0.67, z, pitch, 0.33, 0.16);
        m.box(0x23313e, x + pitch / 2, 0.42, 0, pitch, 0.61, 1.55);
        for (let k = 0; k < beltSize; k++)
          m.box(
            0x566178,
            x + (pitch * (k + 0.5)) / beltSize,
            0.75,
            0,
            0.79,
            0.08,
            1.4,
          );
        const stock = item(l, j),
          items = Array.from({ length: beltSize }, () => stock.clone());
        this.pieces.push(items);
        g.add(...items);
      }
      apron(m, lanes[l].paint);
      g.add(m.mesh());
    }
  }
  resize(dpr: number) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight,
      a = w / h;
    const portrait = a < 1,
      lines = this.sim.lines;
    const c = this.camera;
    const dock =
      innerHeight <= 520 && a > 1.25 ? Math.min(180, 0.27 * w) + 20 : 0;
    const spanY = portrait
      ? Math.max(27, (lines * 5.6 + 6.2) / a)
      : Math.max(lines * 5 + 11, (26 * h) / (w - dock));
    c.left = (-spanY * a) / 2;
    c.right = -c.left;
    c.top = spanY / 2;
    c.bottom = -c.top;
    c.position.set(portrait ? 30 : 9, 31, portrait ? 10 : 29);
    c.lookAt(0, 0, 0);
    c.clearViewOffset();
    if (dock) c.setViewOffset(w, h, dock / 2, 0, w, h);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.floors.forEach((g, l) => {
      g.position.z = (l - (lines - 1) * 0.5) * span;
      g.visible = l < lines;
      for (let j = 0; j < stages; j++)
        this.places[l * stages + j].z = g.position.z;
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, dpr));
    this.renderer.setSize(w, h, false);
  }
  closest(x: number, y: number) {
    let best = Infinity,
      next = -1;
    for (let i = 0; i < this.sim.count; i++) {
      const p = this.places[i].clone().project(this.camera);
      const d = Math.hypot(
        (0.5 + p.x * 0.5) * this.canvas.clientWidth - x,
        (0.5 - p.y * 0.5) * this.canvas.clientHeight - y,
      );
      if (
        d < best &&
        d < Math.max(30, this.canvas.clientHeight / this.camera.top)
      ) {
        best = d;
        next = i;
      }
    }
    return next;
  }
  draw(selected: number, time: number) {
    const s = this.sim;
    this.selector.position.copy(this.places[selected]);
    this.selector.position.y = 0.32;
    this.signals.draw(s, this.places, selected, time);
    for (let i = 0; i < s.count; i++) {
      const m = s.machines[i],
        p = this.parts[i];
      p.position.y =
        !m.waiting && !this.signals.reduced
          ? 0.29 * Math.sin(time * s.speed(i) * 4)
          : 0;
      this.pieces[i].forEach((item, k) => {
        item.visible = !!(m.belt & (1 << k));
        if (item.visible) {
          // A full suffix waits at the gate. A row with space ahead slides together.
          const suffix = ((1 << beltSize) - 1) >> (k + 1);
          const blocked =
            i % stages !== stages - 1 && m.belt >> (k + 1) === suffix;
          const move = blocked ? 0 : s.phase;
          item.position.set(
            this.places[i].x + (pitch * (k + move)) / beltSize,
            0.79,
            0,
          );
        }
      });
    }
    this.renderer.render(this.scene, this.camera);
  }
  destroy() {
    dispose(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
