import { Burst } from "./fx";
import * as T from "three";
import { light, resize, dispose } from "../kit/scene";
import { vehicle } from "../highway/vehicle";
import { Skid } from "../highway/trail";
import { dress, signs } from "./scenery";
import { Ribbon } from "./ribbon";
import { Drift, rides } from "./sim";
import { angle } from "./circuit";
export class Stage {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(56, 1, 0.12, 300);
  trail = new Skid(this.scene, 1800);
  burst = new Burst(this.scene);
  exhaust = new T.Group();
  light = new T.PointLight(0xff5821, 0, 5, 2);
  lastHit = 0;
  car: T.Group;
  yaw = 0;
  constructor(
    public renderer: T.WebGLRenderer,
    public r: Drift,
    ride: number,
    public reduced: boolean,
  ) {
    const { road } = r,
      { sky } = road.profile;
    this.scene.fog = new T.Fog(sky, 38, 142);
    this.scene.background = new T.Color(sky);
    light(this.scene, 0xfff2fb, 0xffe2b4);
    const stage = new Ribbon(road);
    stage.create((s) => Math.abs(road.turn(s, 13)) > 0.235);
    dress(stage);
    signs(stage);
    this.car = vehicle("hero", rides[ride].paint, rides[ride].model);
    const body = this.car.getObjectByName("body") ?? this.car;
    const stripe = new T.Mesh(
      new T.BoxGeometry(0.29, 0.03, 1.45),
      new T.MeshBasicMaterial({ color: 0xffedce }),
    );
    stripe.position.set(
      -0.42,
      ride === 2 ? 1.93 : 1.494,
      ride === 2 ? 0.36 : 0.05,
    );
    body.add(stripe);
    for (const side of [-1, 1]) {
      const tip = new T.Mesh(
        new T.ConeGeometry(0.125, 0.7, 6),
        new T.MeshBasicMaterial({ color: 0xffbc21 }),
      );
      tip.position.set(side * 0.62, 0.33, 0.28);
      tip.rotation.x = Math.PI / 2;
      this.exhaust.add(tip);
    }
    this.exhaust.position.z = 2.12;
    this.light.position.set(0, 0.62, 2.6);
    this.car.add(this.exhaust, this.light);
    this.scene.add(stage.model.mesh(), this.car);
    this.yaw = road.at(0).yaw;
  }
  resize(dpr: number) {
    resize(this.renderer, this.camera, dpr);
  }
  draw(dt: number) {
    const { r, car, camera: c } = this,
      pt = r.road.at(r.pos, r.offset);
    car.position.set(pt.x, 0, pt.z);
    car.rotation.y = pt.yaw - r.course - r.slip * 0.9;
    for (const o of car.children) {
      if (o.name === "wheel") {
        o.rotation.order = "YXZ";
        o.rotation.x = -r.pos / 0.365;
        if (o.position.z < 0) o.rotation.y = -r.steering * 0.48;
      }
      if (o.name === "body") {
        o.rotation.z = r.slip * 0.064;
        o.position.y = Math.sin(r.pos * 1.74) * 0.016;
      }
    }
    if (this.lastHit !== r.crashes) {
      this.burst.spawn(car.position, 0xff832f);
      this.lastHit = r.crashes;
    }
    this.burst.update(dt);
    this.exhaust.scale.z = r.drifting
      ? 0.6 + 0.36 * Math.sin(r.elapsed * 41)
      : 0.005;
    this.light.intensity = r.drifting
      ? 4 + this.exhaust.scale.z * 6
      : r.hit
        ? 3
        : 0.5;
    this.trail.update(pt.x, 0, pt.z, car.rotation.y, r.drifting, dt);
    this.yaw +=
      angle(pt.yaw + r.road.turn(r.pos, 8) * 0.62 - this.yaw) *
      (1 - Math.exp(-dt * 8));
    const high = c.aspect < 0.9;
    c.position.set(
      pt.x + Math.sin(this.yaw) * 11,
      high ? 10 : 6.8,
      pt.z + Math.cos(this.yaw) * 11,
    );
    const look = r.road.at(r.pos + 5, r.offset * 0.57);
    c.lookAt(look.x, 0.5, look.z);
    if (!this.reduced)
      c.position.x += Math.max(0, r.hit - 0.2) * Math.sin(107 * r.elapsed);
    this.renderer.render(this.scene, c);
  }
  destroy() {
    this.trail.destroy();
    this.burst.destroy();
    dispose(this.scene);
  }
}
