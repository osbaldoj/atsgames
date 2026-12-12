import * as T from "three";
import { island, scenery } from "./biome";
import { Shore } from "../kit/island";
import { Model, dispose } from "../kit/scene";
import { Realm } from "./sim";
const colors = [0xa49780, 0x1179f8, 0xeb3d48];
function fort(team: number) {
  const c = colors[team],
    m = new Model();
  if (!team) {
    m.box(0xf7dd97, 0, 0.37, 0, 1.22, 0.74, 1.08);
    m.box(0x794852, 0, 0.3, 0.54, 0.38, 0.64, 0.08);
    m.box(0xb47542, 0, 0.79, 0.28, 1.49, 0.2, 0.94, 0.59);
    m.box(0xe2ad5e, 0, 0.79, -0.28, 1.49, 0.2, 0.94, -0.59);
    m.box(0x64464b, 0.47, 1.06, -0.21, 0.24, 0.7, 0.26);
    return m.mesh();
  }
  m.box(0xffe9b3, 0, 0.65, 0, 1.38, 1.3, 1.05);
  m.box(0x5f4353, 0, 0.33, 0.54, 0.41, 0.65, 0.1);
  if (team === 1) m.cylinder(c, 0, 1.53, 0, 0.13, 1.2, 0.76, 4);
  else {
    m.box(c, 0, 1.42, 0, 1.57, 0.28, 1.48);
    for (let x of [-0.61, 0, 0.61])
      for (let z of [-0.58, 0.58]) m.box(c, x, 1.74, z, 0.34, 0.46, 0.36);
  }
  for (let x of [-0.67, 0.67]) {
    m.cylinder(0xffe3af, x, 0.43, 0.46, 0.37, 0.42, 0.86, 8);
    m.cylinder(c, x, 1, 0.46, 0.1, 0.52, 0.54, 8);
  }
  m.box(0x59344a, 0, 2.18, 0, 0.064, 1, 0.064);
  m.box(c, 0.37, 2.48, 0, 0.73, 0.42, 0.08);
  return m.mesh();
}
export class Archipelago {
  view: Shore;
  hits: { x: number; y: number }[] = [];
  badges: HTMLButtonElement[] = [];
  models = colors.map((_, i) => fort(i));
  towns: T.Mesh[] = [];
  posts: T.Group[] = [];
  points: T.Vector3[] = [];
  routes: { a: number; b: number; mesh: T.Mesh }[] = [];
  marchers: T.Mesh[] = [];
  pulses: T.Mesh[] = [];
  pulseAt: number[] = [];
  constructor(
    canvas: HTMLCanvasElement,
    public sim: Realm,
    root: HTMLElement,
    choose: (n: number) => void,
    season: number,
    public reduced = false,
  ) {
    const view = (this.view = new Shore(canvas, 20, 15, 0.81));
    view.foam.visible = false;
    view.scene.add(scenery(season));
    view.scene.add(...this.models);
    for (const m of this.models) m.visible = false;
    sim.sites.forEach((site, i) => {
      const g = new T.Group(),
        town = this.models[0].clone();
      town.visible = true;
      g.add(island(site.kind, season), town);
      view.scene.add(g);
      const pulse = new T.Mesh(
        new T.RingGeometry(1.63, 1.86, 24).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: 0xffde77, transparent: true }),
      );
      pulse.position.y = 0.15;
      g.add(pulse);
      this.pulses.push(pulse);
      this.pulseAt.push(-10);
      this.posts.push(g);
      this.points.push(g.position);
      this.towns.push(town);
      const btn = document.createElement("button");
      btn.id = "keep" + i;
      btn.onclick = () => choose(i);
      btn.className = "keep";
      root.append(btn);
      this.badges.push(btn);
      for (let j of site.links)
        if (j < i) {
          const m = new Model();
          m.box(0x8f5232, 0, -0.14, 0, 2.5, 0.24, 0.76);
          for (let x of [-0.72, 0.72])
            for (let z of [-0.43, 0.43])
              m.box(0x994d23, x, -0.7, z, 0.17, 2.2, 0.17);
          for (let x = -1.16; x <= 1.2; x += 0.29)
            m.box(0xf5b75c, x, 0, 0, 0.24, 0.09, 0.92);
          const mesh = m.mesh();
          view.scene.add(mesh);
          this.routes.push({ a: i, b: j, mesh });
        }
    });
    const person = new Model();
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.5;
      person.box(0xffffff, x, 0.28, 0, 0.36, 0.54, 0.36);
      person.rock(0xffd78a, x, 0.62, 0, 0.22, 0.2, 0.22);
      person.box(0xffffff, x, 0.84, 0, 0.43, 0.2, 0.43);
      person.box(0x2f3349, x, 0.54, 0.19, 0.27, 0.11, 0.06);
    }
    const mesh = person.mesh();
    for (let i = 0; i < 40; i++) {
      const m = mesh.clone();
      m.material = mesh.material.clone();
      view.scene.add(m);
      this.marchers.push(m);
    }
  }
  resize(dpr: number) {
    const { view } = this;
    const portrait = view.canvas.clientWidth < view.canvas.clientHeight;
    const rows = this.sim.map.layout.length;
    view.width = portrait ? 15 : rows * 5.2;
    view.span = portrait
      ? rows * 4.2 + 7
      : innerWidth / innerHeight < 1.65
        ? 21
        : 15.6;
    view.resize(dpr);
    view.camera.updateMatrixWorld();
    this.sim.sites.forEach((s, i) => {
      this.points[i].set(
        (portrait ? s.x : -s.z) * 5,
        0,
        (portrait ? s.z : s.x) * 5,
      );
      const centre = this.points[i].clone().project(view.camera);
      this.hits[i] = {
        x: (0.5 + centre.x * 0.5) * view.canvas.clientWidth,
        y: (0.5 - centre.y * 0.5) * view.canvas.clientHeight,
      };
      const p = this.points[i].clone();
      p.z += 1.47;
      p.project(view.camera);
      this.badges[i].style.left = 50 + p.x * 50 + "%";
      this.badges[i].style.top = 50 - p.y * 50 + "%";
    });
    for (const r of this.routes) {
      const a = this.points[r.a],
        b = this.points[r.b];
      r.mesh.position.lerpVectors(a, b, 0.5);
      r.mesh.rotation.y = a.x === b.x ? Math.PI / 2 : 0;
    }
  }
  move(from: number, x: number, y: number) {
    const here = this.hits[from];
    let next = from,
      best = Infinity;
    this.hits.forEach((hit, i) => {
      const dx = hit.x - here.x,
        dy = hit.y - here.y;
      const forward = dx * x + dy * y,
        side = Math.abs(dx * y - dy * x);
      if (forward > 1 && forward + side * 2 < best) {
        best = forward + side * 2;
        next = i;
      }
    });
    return next;
  }
  closest(x: number, y: number) {
    let best = Infinity,
      next = -1;
    const radius = Math.max(
      29,
      (1.88 * this.view.canvas.clientHeight) / (2 * this.view.camera.top),
    );
    this.hits.forEach((hit, i) => {
      const d = Math.hypot(hit.x - x, hit.y - y);
      if (d < best && d < radius) {
        best = d;
        next = i;
      }
    });
    return next;
  }
  celebrate(i: number) {
    this.pulseAt[i] = this.sim.elapsed;
  }
  draw(selected: number, cursor: number) {
    const s = this.sim;
    for (let i = 0; i < this.towns.length; i++) {
      const b = s.bases[i],
        btn = this.badges[i],
        town = this.towns[i];
      const fx = s.elapsed - this.pulseAt[i];
      const ring = this.pulses[i];
      ring.visible = fx < 0.9;
      if (ring.visible) {
        ring.scale.setScalar(this.reduced ? 1 : 0.7 + fx);
        (ring.material as T.MeshBasicMaterial).opacity = 1 - fx;
      }
      town.geometry = this.models[b.team].geometry;
      town.scale.y =
        1 +
        (b.level - 1) * 0.21 +
        (!this.reduced && fx < 0.5 ? Math.sin(fx * 6.28) * 0.38 : 0);
      const value = String(Math.floor(b.units)) + "·".repeat(b.level - 1);
      if (value !== btn.textContent) btn.textContent = value;
      const cls =
        "keep team" +
        b.team +
        (selected === i
          ? " chosen"
          : cursor === i
            ? " focus"
            : selected !== -1 && s.sites[selected].links.includes(i)
              ? " near"
              : "");
      if (cls !== btn.className) btn.className = cls;
    }
    this.marchers.forEach((m, i) => {
      const w = s.waves[i];
      m.visible = !!w;
      if (w) {
        const a = this.points[w.from],
          b = this.points[w.to];
        m.rotation.y = a.x === b.x ? Math.PI / 2 : 0;
        m.position.lerpVectors(a, b, 0.22 + w.p * 0.56);
        m.position.y =
          0.14 + (this.reduced ? 0 : Math.abs(Math.sin(s.elapsed * 14)) * 0.29);
        (m.material as T.MeshLambertMaterial).color.set(colors[w.team]);
      }
    });
    this.view.draw(s.elapsed);
  }
  destroy(reuseCanvas = false) {
    if (reuseCanvas) {
      dispose(this.view.scene);
      this.view.renderer.dispose();
    } else this.view.destroy();
    for (const b of this.badges) b.remove();
  }
}
