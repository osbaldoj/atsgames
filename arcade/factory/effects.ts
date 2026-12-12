import * as T from "three";
import { Model } from "../kit/scene";
import { stages, lanes, type Plant } from "./sim";
export class Signals {
  group = new T.Group();
  plumes: T.Mesh[] = [];
  power: T.Mesh;
  pointer: T.Mesh;
  glint: T.Mesh;
  burst = 0;
  at = -1;
  constructor(public reduced: boolean) {
    const vapor = new Model();
    vapor.rock(0xb5ced5, 0, 0, 0, 0.48, 0.42, 0.45);
    const cloud = vapor.mesh();
    for (let i = 0; i < lanes.length * 3; i++) {
      const mesh = cloud.clone();
      this.plumes.push(mesh);
      this.group.add(mesh);
    }
    const electric = new Model();
    electric.box(0x0db3b7, 0, 0, 0, 0.4, 0.65, 0.4);
    electric.box(0x7cffd7, 0, 0.22, 0, 0.38, 0.35, 0.42);
    this.power = electric.mesh();
    const tip = new Model();
    tip.cylinder(0x9bff65, 0, 0, 0, 0.46, 0, 0.66, 5);
    tip.cylinder(0xabff48, 0, 0.37, 0, 0.47, 0.47, 0.15, 5);
    this.pointer = tip.mesh();
    const sparks = new Model();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      sparks.box(
        i % 2 === 0 ? 0xffef81 : 0xffba42,
        Math.cos(a) * 1.57,
        i % 3,
        Math.sin(a) * 1.57,
        0.14,
        0.49,
        0.18,
        0,
        a,
        0.36,
      );
    }
    this.glint = sparks.mesh();
    this.group.add(this.power, this.pointer, this.glint);
  }
  emit(i: number, time: number) {
    this.at = i;
    this.burst = time;
  }
  draw(s: Plant, places: T.Vector3[], selected: number, time: number) {
    this.pointer.position.copy(places[selected]);
    this.pointer.position.y =
      4.46 + (this.reduced ? 0 : Math.sin(time * 4) * 0.12);
    this.power.visible = s.power !== -1;
    if (this.power.visible) {
      this.power.position.copy(places[s.power]);
      this.power.position.y = 3.14;
      this.power.position.x += 0.81;
    }
    this.plumes.forEach((p, i) => {
      const line = Math.floor(i / 3),
        index = line * stages + 1;
      const t = (time * 0.62 + i / 3) % 1;
      p.visible = line < s.lines && !s.machines[index].waiting && !this.reduced;
      if (p.visible) {
        p.position.copy(places[index]);
        p.position.x += -0.44 - t * 0.53;
        p.position.y = 3.65 + 1.95 * t;
        p.position.z -= 0.4;
        p.scale.setScalar(0.3 + 0.75 * Math.sin(Math.PI * t));
      }
    });
    const age = time - this.burst;
    this.glint.visible = this.at >= 0 && age < 0.72 && !this.reduced;
    if (this.glint.visible) {
      this.glint.position.copy(places[this.at]);
      this.glint.position.y = 1.65 + age * 5;
      this.glint.rotation.y = age * 2.46;
      this.glint.scale.setScalar(1 - age * 0.75);
    }
  }
}
