import * as T from "three";
import { Model } from "../kit/scene";
// Fixed-size fragments. Each burst occupies a fresh section of the ring.
export class Debris {
  group = new T.Group();
  pool = Array.from({ length: 56 }, (_, i) => {
    const m = new Model();
    m.box(
      [0xffaa33, 0xf24d30, 0xfff9cd, 0x204863][i % 4],
      0,
      0,
      0,
      0.22,
      0.25,
      0.29,
    );
    const mesh = m.mesh();
    mesh.visible = false;
    this.group.add(mesh);
    return { mesh, life: 0, v: new T.Vector3() };
  });
  next = 0;
  burst(x: number, y: number, collapse: boolean, perfect: boolean) {
    const count = collapse ? this.pool.length : 14;
    for (let n = 0; n < count; n++) {
      const obj = this.pool[this.next++ % this.pool.length],
        a = n * 2.39996;
      obj.life = collapse ? 1.5 : perfect ? 0.68 : 0.44;
      obj.mesh.position.set(
        x + Math.cos(a) * 2,
        y - (collapse ? n % 6 : 0),
        2 * Math.sin(a),
      );
      obj.mesh.scale.setScalar(
        collapse ? 1 + (n % 5) * 0.34 : perfect ? 0.55 : 0.42,
      );
      obj.mesh.visible = true;
      obj.v.set(Math.cos(a) * (collapse ? 6 : 2), 1 + (n % 5), Math.sin(a) * 3);
    }
  }
  tick(dt: number) {
    for (const p of this.pool)
      if (p.mesh.visible) {
        p.life -= dt;
        p.mesh.visible = p.life > 0;
        p.v.y -= 18 * dt;
        p.mesh.position.addScaledVector(p.v, dt);
        p.mesh.rotation.z += dt * 9;
        p.mesh.rotation.x += dt * 5;
      }
  }
}
