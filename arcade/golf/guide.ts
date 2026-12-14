import * as T from "three";
import { advance, height, hit, shotLimit, type Ball, type Hole } from "./sim";

const colors = {
  direct: 0xfff9df,
  bank: 0xffcf51,
  portal: 0xf4afff,
  water: 0xff6530,
  cup: 0xbbff7c,
};
type Landing = "water" | "cup" | "rest" | "unknown";
const circle = (inner: number, outer: number, color: number) =>
  new T.Mesh(
    new T.RingGeometry(inner, outer, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    }),
  );

// Use the exact fixed-step solver. A still fairway needs no new simulation until aim changes.
export class Guide {
  group = new T.Group();
  dots = new T.InstancedMesh(
    new T.SphereGeometry(0.084, 8, 6),
    new T.MeshBasicMaterial(),
    96,
  );
  start = circle(0.32, 0.38, 0xfffbe6);
  end = circle(0.28, 0.38, colors.direct);
  pulse = circle(0.64, 0.72, colors.cup);
  arrow = new T.Mesh(
    new T.ConeGeometry(0.21, 0.42, 4).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffeb91 }),
  );
  color = new T.Color();
  transform = new T.Matrix4();
  landing: Landing = "unknown";
  lights = false;
  banks = 0;
  last?: {
    hole: Hole;
    x: number;
    z: number;
    angle: number;
    power: number;
    lit: boolean;
    moving: boolean;
  };
  constructor(public reduced: boolean) {
    this.dots.frustumCulled = false;
    this.group.add(this.dots, this.start, this.end, this.arrow);
    this.pulse.visible = false;
  }
  showWin(x: number, y: number, z: number, progress: number) {
    this.pulse.visible = progress > 0 && progress < 1 && !this.reduced;
    if (!this.pulse.visible) return;
    this.pulse.position.set(x, y + 0.08, z);
    this.pulse.scale.setScalar(0.86 + progress * 2);
    this.pulse.material.opacity = 1 - progress;
  }
  show(h: Hole, b: Ball, angle: number, power: number, time: number) {
    this.group.visible = true;
    this.start.position.set(b.x, height(h, b.z) + 0.081, b.z);
    this.start.scale.setScalar(
      this.reduced ? 1 : 1 + 0.095 * Math.sin(time * 5),
    );
    const last = this.last;
    if (
      last &&
      !last.moving &&
      last.lit === b.lit &&
      last.hole === h &&
      last.x === b.x &&
      last.z === b.z &&
      last.angle === angle &&
      last.power === power
    )
      return;
    this.last = {
      hole: h,
      x: b.x,
      z: b.z,
      angle,
      power,
      lit: b.lit,
      moving:
        !!h.ferry ||
        h.barriers.some((o) => o[4] === "slide" || o[4] === "spin"),
    };
    this.landing = "unknown";
    this.banks = 0;
    const preview = { ...b },
      path = this.dots;
    hit(preview, angle, power);
    path.count = 0;
    this.end.visible = this.arrow.visible = false;
    let x = b.x,
      z = b.z,
      shade = colors.direct;
    for (let i = 1; i <= shotLimit * 60 && power >= 0.6; i++) {
      const warp = preview.warp;
      const result = advance(h, preview, time + i / 60);
      if (result === "water" || result === "cup" || result === "rest") {
        this.landing = result;
        const cup = result === "cup";
        const px = cup ? h.goal[0] : preview.x,
          pz = cup ? h.goal[1] : preview.z;
        this.end.position.set(px, height(h, pz) + 0.11, pz);
        this.end.scale.setScalar(cup ? 2 : 1);
        this.end.material.color.set(
          cup ? colors.cup : result === "water" ? colors.water : shade,
        );
        this.end.visible = true;
        break;
      }
      if (result === "bounce") {
        shade = colors.bank;
        this.banks++;
      }
      if (preview.warp !== warp) shade = colors.portal;
      // Once the instanced dot budget is exhausted, still predict the landing.
      if (
        path.count >= path.instanceMatrix.count ||
        Math.hypot(preview.x - x, preview.z - z) < 0.39
      )
        continue;
      x = preview.x;
      z = preview.z;
      const y = height(h, z) + 0.14;
      if (path.count === 1 && !this.banks && preview.warp === b.warp) {
        this.arrow.visible = true;
        this.arrow.position.set(x, y, z);
        this.arrow.rotation.y = -angle;
      }
      path.setColorAt(path.count, this.color.set(shade));
      path.setMatrixAt(path.count++, this.transform.makeTranslation(x, y, z));
    }
    this.lights = preview.lit && !b.lit;
    path.instanceMatrix.needsUpdate = true;
    if (path.instanceColor) path.instanceColor.needsUpdate = true;
  }
}
