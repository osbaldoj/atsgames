import * as T from "three";
import { height, type Ball, type Hole } from "./sim";
import type { Sound } from "../kit/sound";

const timbres = {
  rail: [228, 127, 1250, 0.105],
  stone: [130, 56, 2300, 0.08],
  metal: [866, 584, 3950, 0.17],
  sand: [96, 64, 740, 0.22],
  ice: [1340, 1510, 4050, 0.21],
};
export function contact(audio: Sound, material: keyof typeof timbres, b: Ball) {
  const [from, to, cutoff, length] = timbres[material],
    impact = Math.min(1, Math.hypot(b.vx, b.vz) / 11);
  audio.noise(length, 0.035 + impact * 0.15, cutoff, b.x / 4);
  audio.tone(from + impact * 42, to, length, 0.055 + impact * 0.11, "triangle");
}
export class Roll {
  axis = new T.Vector3();
  path = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({
      color: 0xfff7c5,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
    12,
  );
  stripe = new T.Mesh(
    new T.TorusGeometry(0.233, 0.017, 6, 24),
    new T.MeshBasicMaterial({ color: 0x174458 }),
  );
  points = Array.from(
    { length: this.path.instanceMatrix.count },
    () => new T.Vector3(),
  );
  matrix = new T.Matrix4();
  constructor() {
    this.path.count = 0;
    this.path.frustumCulled = false;
    this.stripe.rotation.y = 0.73;
  }
  sample(sphere: T.Mesh, h: Hole, b: Ball, x: number, z: number) {
    const dx = b.x - x,
      dz = b.z - z,
      dist = Math.hypot(dx, dz);
    if (dist < 0.0001) return;
    sphere.rotateOnWorldAxis(
      this.axis.set(dz / dist, 0, -dx / dist),
      dist / 0.24,
    );
    const path = this.path;
    path.count = Math.min(path.count + 1, this.points.length);
    for (let i = path.count - 1; i > 0; i--)
      this.points[i].copy(this.points[i - 1]);
    this.points[0].set(x, height(h, z) + 0.16, z);
    for (let i = 0; i < path.count; i++) {
      const r = (1 - i / this.points.length) * Math.min(0.12, dist);
      path.setMatrixAt(
        i,
        this.matrix.makeScale(r, r, r).setPosition(this.points[i]),
      );
    }
    path.instanceMatrix.needsUpdate = true;
  }
}
