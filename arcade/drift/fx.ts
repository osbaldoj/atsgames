import * as T from "three";
// Shared transient debris. No per-frame particle allocation.
export class Burst {
  private mesh = new T.InstancedMesh(
    new T.OctahedronGeometry(0.086),
    new T.MeshBasicMaterial(),
    48,
  );
  private m = new T.Matrix4();
  private parts = Array.from({ length: this.mesh.count }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
  }));
  private idx = 0;
  constructor(scene: T.Scene) {
    scene.add(this.mesh);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }
  spawn(pos: T.Vector3, hue: number, count = 22) {
    for (let k = 0; k < count; k++) {
      const i = this.idx++ % this.parts.length,
        p = this.parts[i];
      p.x = pos.x;
      p.y = pos.y + 0.7;
      p.z = pos.z;
      p.life = 0.34 + (k % 6) * 0.06;
      p.vx = Math.cos(k * 2.4) * (6 + (k % 4));
      p.vy = 2 + (k % 9);
      p.vz = Math.sin(k * 2.4) * 8;
      this.mesh.setColorAt(i, new T.Color(k % 3 ? hue : 0xfffbe4));
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }
  update(dt: number) {
    let n = 0;
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (p.life > 0) {
        p.life = Math.max(0, p.life - dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= dt * 26;
        const s = p.life * 2;
        this.m.makeScale(s, s * 2, s).setPosition(p.x, p.y, p.z);
        this.mesh.setMatrixAt(i, this.m);
        n = i + 1;
      }
    }
    this.mesh.count = n;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }
  destroy() {
    this.mesh.dispose();
  }
}
