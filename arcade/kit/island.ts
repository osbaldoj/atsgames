import * as T from "three";
import { Model, light, dispose } from "./scene";
export function pine(
  m: Model,
  x: number,
  y: number,
  z: number,
  h: number,
  palette = [0x12674f, 0x188957, 0x76bd37],
) {
  m.box(0x9c5035, x, y + h * 0.22, z, h * 0.14, h * 0.49, h * 0.14);
  for (let i = 0; i < 3; i++)
    m.box(
      palette[i],
      x,
      y + h * (0.45 + 0.22 * i),
      z,
      h * (0.65 - 0.15 * i),
      h * 0.32,
      h * (0.65 - 0.15 * i),
    );
}
export class Shore {
  scene = new T.Scene();
  camera = new T.OrthographicCamera(-5, 5, 8, -8, 0.1, 130);
  renderer: T.WebGLRenderer;
  foam: T.Mesh;
  constructor(
    public canvas: HTMLCanvasElement,
    public span: number,
    public width: number,
    public tilt = 0.88,
    public yaw = 0,
  ) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.scene.background = new T.Color(0x22bcca);
    light(this.scene, 0xd2f7ff, 0xfff4d1);
    const m = new Model();
    m.box(0x129eba, 0, -2, 0, 220, 0.2, 220);
    for (let i = -20; i < 20; i++)
      for (let j = -20; j < 20; j++) {
        const a = Math.sin(i * 712 + j * 811);
        if (a < 0.2) continue;
        m.box(
          a > 0.85 ? 0x75efea : 0x22b6c5,
          i * 1.5 + a,
          -1.85,
          j * 1.5 + a,
          0.2 + a * 0.75,
          0.01,
          0.08 + a * 0.16,
        );
      }
    this.foam = m.mesh();
    this.scene.add(this.foam);
    const d = 35;
    this.camera.position.set(
      d * Math.sin(yaw) * Math.cos(tilt),
      d * Math.sin(tilt),
      d * Math.cos(yaw) * Math.cos(tilt),
    );
    this.camera.lookAt(0, 0, 0);
  }
  resize(dpr: number) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight,
      a = w / h;
    const y = Math.max(this.span, this.width / a) / 2;
    const c = this.camera;
    c.top = y;
    c.bottom = -y;
    c.left = -y * a;
    c.right = y * a;
    c.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, dpr));
    this.renderer.setSize(w, h, false);
  }
  draw(t: number) {
    this.foam.position.x = Math.sin(t * 0.7) * 0.33;
    this.foam.position.y = Math.sin(t) * 0.055;
    this.renderer.render(this.scene, this.camera);
  }
  destroy() {
    dispose(this.scene);
    this.renderer.dispose();
  }
}
