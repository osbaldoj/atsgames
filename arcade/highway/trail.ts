import * as T from "three";

export class Skid {
  marks: T.InstancedMesh;
  private makeMarks(max: number) {
    return new T.InstancedMesh(
      new T.PlaneGeometry(0.21, 1).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: 0x110e18,
        transparent: true,
        opacity: 0.57,
        depthWrite: false,
      }),
      max,
    );
  }
  dust = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      color: 0xe8d8d0,
      size: 0.37,
      opacity: 0.52,
      transparent: true,
      depthWrite: false,
    }),
  );
  private matrix = new T.Matrix4();
  private dots: T.BufferAttribute;
  private index = 0;
  private previous: [number, number, number][] = [];
  private elapsed = 0;
  private dirty = false;
  constructor(
    scene: T.Scene,
    private capacity = 90,
  ) {
    const max = this.capacity;
    this.marks = this.makeMarks(max);
    this.dots = new T.BufferAttribute(
      new Float32Array(Math.min(90, max) * 3),
      3,
    );
    scene.add(this.marks, this.dust);
    this.marks.count = 0;
    this.dust.geometry.setAttribute("position", this.dots);
    for (let i = 0; i < this.dots.count; i++) this.dots.setXYZ(i, 0, -200, 0);
    this.marks.frustumCulled = this.dust.frustumCulled = false;
  }
  update(
    x: number,
    y: number,
    z: number,
    yaw: number,
    active: boolean,
    dt: number,
    offset = 0,
    halfWidth = 0.78,
  ) {
    this.dust.position.z = this.marks.position.z = offset;
    if (active) {
      for (let k = 0; k < 2; k++) {
        const side = (k ? 1 : -1) * halfWidth;
        const px = x + side * Math.cos(yaw) + Math.sin(yaw) * 1.22;
        const pz = z - side * Math.sin(yaw) + Math.cos(yaw) * 1.22;
        const last = this.previous[k];
        if (last) {
          const [lx, ly, lz] = last;
          const dx = px - lx,
            dz = pz - lz;
          const d = Math.hypot(dx, dz);
          if (d > 0.013 && d < 5) {
            const index = this.index++ % this.capacity;
            this.matrix
              .makeScale(1, 1, d + 0.05)
              .premultiply(this.rotation.makeRotationY(Math.atan2(dx, dz)))
              .setPosition((px + lx) / 2, (ly + y) / 2 + 0.038, (pz + lz) / 2);
            this.marks.setMatrixAt(index, this.matrix);
            this.marks.count = Math.min(this.index, this.capacity);
            this.dots.setXYZ(index % this.dots.count, px, y + 0.23, pz);
            this.dirty = true;
          }
        }
        this.previous[k] = [px, y, pz];
      }
    } else this.previous.length = 0;
    this.elapsed += dt;
    if (this.dirty) {
      let show = false;
      for (let i = 0; i < this.dots.count; i++)
        if (this.dots.getY(i) > -100) {
          const dy = this.dots.getY(i) + dt * 1.55;
          this.dots.setXYZ(
            i,
            this.dots.getX(i) + Math.sin(i * 23.4) * dt * 0.73,
            dy > y + 1.1 ? -200 : dy,
            this.dots.getZ(i),
          );
          show = true;
        }
      this.marks.instanceMatrix.needsUpdate = true;
      this.dots.needsUpdate = true;
      this.dirty = show;
    }
  }
  private rotation = new T.Matrix4();
  destroy() {
    this.marks.dispose();
  }
}
