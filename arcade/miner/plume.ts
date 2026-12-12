import * as T from "three";
import type { Vector } from "./sim";
export class Plume {
  private particles = Array.from({ length: 96 }, () => ({
    x: 0,
    z: 0,
    dx: 0,
    dz: 0,
    life: 0,
    color: 0,
  }));
  private cursor = 0;
  private pose = new T.Object3D();
  private color = new T.Color();
  mesh = new T.InstancedMesh(
    new T.OctahedronGeometry(0.17),
    new T.MeshBasicMaterial(),
    this.particles.length,
  );
  constructor() {
    this.mesh.frustumCulled = false;
  }
  emit(origin: Vector, color: number, count: number, dx = 0, dz = 0) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.particles.length;
      const speed = 1 + (i % 5) * 0.8;
      p.x = origin.x;
      p.z = origin.z;
      p.life = 0.39;
      p.color = color;
      p.dx = dx + Math.cos(i * 2.4) * speed;
      p.dz = dz + Math.sin(i * 2.4) * speed;
    }
  }
  update(dt: number) {
    let n = 0;
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.x += p.dx * dt;
      p.z += p.dz * dt;
      p.life -= dt;
      this.pose.position.set(p.x, 0.9 + Math.sin(p.life * 8) * 0.7, p.z);
      this.pose.scale.setScalar(Math.max(0, p.life * 2.6));
      this.pose.updateMatrix();
      this.mesh.setMatrixAt(n, this.pose.matrix);
      this.mesh.setColorAt(n++, this.color.setHex(p.color));
    }
    this.mesh.count = n;
    if (n) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor!.needsUpdate = true;
    }
  }
}
