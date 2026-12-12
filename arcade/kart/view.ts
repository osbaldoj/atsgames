import { Burst } from "../drift/fx";
import { Skid } from "../highway/trail";
import * as T from "three";
import { Model, dispose, resize, light } from "../kit/scene";

import { angle, clamp } from "../drift/circuit";
import { Race } from "./sim";
import { pilots } from "./content";

const dark = 0x201535,
  white = 0xfff9e6;
function vehicle(i: number) {
  const { paint, trim } = pilots[i],
    root = new T.Group(),
    m = new Model();
  m.box(dark, 0, 0.35, 0, 1.24, 0.3, 2.09);
  m.box(paint, 0, 0.62, 0, 1.42, 0.47, 1.85);
  m.box(trim, 0, 0.53, 1.03, 1.4, 0.19, 0.21);
  m.box(paint, 0, 0.55, -1, 1.7, 0.32, 0.26);
  m.box(dark, 0, 0.85, 0.48, 0.92, 0.75, 0.4);
  for (const s of [-1, 1]) {
    m.box(trim, s * 0.62, 0.74, -0.77, 0.18, 0.15, 0.71);
    m.box(dark, s * 0.43, 0.46, 1.16, 0.29, 0.25, 0.34);
    m.box(trim, s * 0.43, 0.47, 1.34, 0.18, 0.14, 0.08);
    m.box(dark, s * 0.54, 0.93, 0.96, 0.09, 0.57, 0.12);
    m.box(paint, s * 0.78, 1.17, 0.97, 0.12, 0.27, 0.45);
  }
  m.box(trim, 0, 1.19, 0.99, 1.62, 0.15, 0.36);
  if (i % 3 === 0) m.box(paint, 0, 1.21, 0.99, 0.47, 0.17, 0.37);
  if (i % 3 === 1)
    for (const s of [-1, 1])
      m.rock(trim, s * 0.78, 0.7, 0.12, 0.27, 0.23, 0.66);
  if (i % 3 === 2)
    m.cylinder(trim, 0, 0.67, 1.08, 0.28, 0.28, 0.43, 6, 0, Math.PI / 2);
  m.box(0xff441b, 0, 0.68, 0.97, 0.4, 0.13, 0.13);
  root.add(m.mesh());
  const head = new Model();
  head.rock(trim, 0, 0, 0, 0.66, 0.59, 0.61);
  head.rock(dark, 0, -0.035, -0.25, 0.64, 0.36, 0.55);
  head.rock(paint, 0, 0.18, 0.04, 0.71, 0.56, 0.67);
  for (const s of [-1, 1]) {
    head.rock(white, s * 0.223, -0.04, -0.73, 0.081, 0.115, 0.047);
    switch (i) {
      case 0:
        head.cylinder(trim, s * 0.4, 0.66, 0, 0.02, 0.21, 0.56, 5, s * -0.4);
        break;
      case 1:
        head.cylinder(trim, s * 0.31, 0.88, 0, 0.09, 0.18, 0.86, 6, s * -0.24);
        break;
      case 2:
        head.rock(paint, s * 0.58, 0.5, 0, 0.28, 0.29, 0.28);
        head.rock(trim, s * 0.58, 0.51, 0.16, 0.18, 0.16, 0.12);
        break;
      case 3:
        head.box(trim, 0.47 * s, 0.42, 0.12, 0.17, 0.64, 0.24, 0, 0, s * -0.67);
        break;
      case 4:
        head.box(trim, s * 0.45, 0.58, 0.37, 0.65, 0.44, 0.22, 0, 0, s * 0.41);
        break;
      case 5:
        head.cylinder(trim, s * 0.43, 0.61, 0, 0.13, 0.26, 0.62, 5, s * -0.76);
        break;
      case 6:
        head.rock(trim, s * 0.57, 0.14, -0.04, 0.32, 0.4, 0.41);
        break;
      case 7:
        head.rock(trim, s * 0.3, 0.69, 0.08, 0.41, 0.24, 0.23);
    }
  }
  head.box(trim, 0, 0.15, 0.63, 0.22, 0.25, 0.072, 0, 0, 0.78);
  const helmet = head.mesh();
  helmet.position.set(0, 1.53, -0.06);
  helmet.name = "helmet";
  root.add(helmet);
  const rim = new Model();
  rim.cylinder(dark, 0, 0, 0, 0.37, 0.37, 0.42, 12, Math.PI / 2);
  rim.cylinder(trim, 0, 0, 0, 0.22, 0.22, 0.45, 10, Math.PI / 2);
  rim.box(dark, 0, 0, 0, 0.465, 0.074, 0.35);
  const wheel = rim.mesh();
  for (const s of [-1, 1])
    for (const end of [-1, 1]) {
      const part = wheel.clone();
      part.position.set(0.775 * s, 0.36, end * 0.73);
      part.name = "tire";
      root.add(part);
    }
  return root;
}
import { trackArt } from "./track";
export class Stage {
  scene = new T.Scene();
  c = new T.PerspectiveCamera(58, 1, 0.12, 300);
  yaw: number;
  cars: T.Group[] = [];
  fx = new Burst(this.scene);
  trail = new Skid(this.scene, 260);
  last = { used: 0, items: 0, hits: 0, boosts: 0, lap: 0 };
  shield = new T.Mesh(
    new T.IcosahedronGeometry(1.65, 1),
    new T.MeshBasicMaterial({
      color: 0x59ffff,
      transparent: true,
      opacity: 0.33,
      depthWrite: false,
    }),
  );
  boxes: T.Mesh[] = [];
  constructor(
    public renderer: T.WebGLRenderer,
    public race: Race,
    public seat = 0,
    public reduced = false,
  ) {
    const { sky } = race.course;
    this.scene.background = new T.Color(sky);
    this.scene.fog = new T.Fog(sky, 37, 124);
    light(this.scene, 0xfffcff, 0xffedc5);
    this.scene.add(trackArt(race), this.shield);
    const jets = new Model();
    for (const s of [-1, 1])
      jets.cylinder(
        0xffc540,
        0.43 * s,
        0,
        1,
        0.04,
        0.2,
        2.14,
        5,
        0,
        Math.PI / 2,
      );
    const jet = jets.mesh();
    jet.name = "jet";
    jet.position.set(0, 0.48, 1.32);
    const shadow = new T.Mesh(
      new T.CircleGeometry(1.21, 10),
      new T.MeshBasicMaterial({
        color: 0x20163b,
        transparent: true,
        opacity: 0.35,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    for (const k of race.drivers) {
      const car = vehicle(k.pilot),
        shade = shadow.clone();
      shade.name = "shade";
      car.add(shade, jet.clone());
      this.scene.add(car);
      this.cars.push(car);
    }
    const arrow = new Model();
    for (const s of [-1, 1])
      arrow.box(
        0xffff73,
        s * 0.31,
        0.095,
        1.77,
        0.81,
        0.06,
        0.24,
        0,
        -s * 0.48,
      );
    const pointer = arrow.mesh();
    pointer.name = "player";
    this.cars[this.seat].add(pointer);
    const gem = new Model();
    gem.add(new T.OctahedronGeometry(0.91), 0xffad21, 0, 0, 0);
    gem.add(new T.TorusGeometry(0.75, 0.095, 5, 12), white, 0, 0, 0);
    const template = gem.mesh();
    for (const g of race.gates) {
      if (g.type !== "item") continue;
      const box = template.clone(),
        p = race.road.at(g.pos, g.offset);
      box.position.set(p.x, 1.27, p.z);
      this.boxes.push(box);
      this.scene.add(box);
    }
    this.yaw = race.road.at(race.drivers[seat].pos).yaw;
  }
  resize(dpr: number) {
    resize(this.renderer, this.c, dpr);
  }
  draw(dt: number) {
    const { race, c } = this,
      { road } = race,
      player = race.drivers[this.seat];
    for (const k of race.drivers) {
      const car = this.cars[k.id],
        p = road.at(k.pos, race.lateral(k));
      car.visible =
        (k.id === this.seat || !k.finish) &&
        (k.id === this.seat ||
          k.pos >= player.pos - 2 ||
          Math.abs(k.offset - player.offset) > 2.1);
      car.position.set(p.x, k.alt + race.elevation(k), p.z);
      car.rotation.y = p.yaw - k.lean;
      for (const o of car.children) {
        if (o.name === "player") o.visible = race.elapsed < 0.58;
        if (o.name === "jet") {
          o.visible = k.boost > 0 || k.drift > 0.35;
          o.scale.z =
            (k.boost ? 0.84 : 0.24) + Math.cos(race.elapsed * 32) * 0.14;
        }
        if (o.name === "shade") o.position.y = 0.05 - k.alt - race.elevation(k);
        if (o.name === "helmet") {
          o.rotation.z = k.lean * 0.54;
          o.position.y = 1.5 + 0.027 * Math.sin(k.pos * 1.36);
        }
        if (o.name === "tire") {
          o.rotation.order = "YXZ";
          o.rotation.x = -k.pos / 0.37;
          if (o.position.z < 0) o.rotation.y = -k.lean * 0.54;
        }
      }
    }
    const car = this.cars[player.id];
    this.shield.visible = !!(player.shield || player.magnet);
    this.shield.position.copy(car.position);
    this.shield.position.y += 1;
    this.shield.material.color.setHex(player.magnet ? 0xff64cf : 0x72fffa);
    for (const name of ["used", "items", "hits", "boosts", "lap"] as const) {
      if (player[name] !== this.last[name]) {
        this.last[name] = player[name];
        const color = {
          used: 0xff70ef,
          items: 0xffd33b,
          hits: 0xff572e,
          boosts: 0x41dafa,
          lap: 0x7aff72,
        }[name];
        this.fx.spawn(car.position, color, name === "lap" ? 40 : 12);
      }
    }
    this.fx.update(dt);
    this.trail.update(
      car.position.x,
      0,
      car.position.z,
      car.rotation.y,
      player.drift > 0 && !player.jump,
      dt,
      0,
      0.74,
    );
    for (const box of this.boxes) {
      box.rotation.y = race.elapsed * 2.45;
      box.position.y = 1.31 + 0.19 * Math.cos(race.elapsed * 4);
    }
    // Pair-centred staging keeps the second grid column in frame on tall phones.
    // The camera follows the player's actual lane once the grid has started moving.
    const tall = clamp((0.94 - c.aspect) / 0.47, 0, 1);
    const progress = clamp(race.elapsed / 1.42, 0, 1);
    const grid = tall * (1 - progress * progress * (3 - 2 * progress));
    const follow = 1 - grid,
      boom = 8 + grid * 3.5;
    const p = road.at(player.pos, race.lateral(player) * follow),
      aim = road.at(player.pos + 6, player.offset * 0.77 * follow);
    this.yaw +=
      angle(p.yaw + road.turn(player.pos, 9) * 0.23 - this.yaw) *
      (1 - Math.exp(-dt * 9));
    const gridYaw = Math.atan2(p.x - aim.x, p.z - aim.z);
    const yaw = this.yaw + grid * angle(gridYaw - this.yaw);
    c.position.set(
      p.x + Math.sin(yaw) * boom,
      5.4 + 3.1 * tall + grid * 3.4 + player.alt * 0.42,
      p.z + Math.cos(yaw) * boom,
    );
    c.lookAt(aim.x, 0.55, aim.z);
    if (!this.reduced) {
      const fov = player.boost ? 64 : 58;
      c.fov += (fov - c.fov) * (1 - Math.exp(-dt * 6));
      c.updateProjectionMatrix();
      if (player.slow > 0.26 && player.slow < 0.4)
        c.position.x += Math.sin(race.elapsed * 62) * 0.085;
    }
    this.renderer.render(this.scene, c);
  }
  destroy() {
    this.trail.destroy();
    this.fx.destroy();
    dispose(this.scene);
  }
}
