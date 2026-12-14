import * as T from "three";
import type { Shore } from "../kit/island";
import { dispose } from "../kit/scene";
import { limit } from "./sim";
import { collection } from "./progress";
import type { GameContext } from "../kit/core";

// Reuse the one WebGL context. The collection renders only inside its preview window.
export class GolfCamera {
  top = false;
  zoom = 1;
  orbit = 0;
  clock = 0;
  private ball = new T.Mesh(
    new T.SphereGeometry(1, 36, 24),
    new T.MeshStandardMaterial({ roughness: 0.38 }),
  );
  private scene = new T.Scene();
  private camera = new T.OrthographicCamera(-1.27, 1.27, 1.27, -1.27, 0.1, 10);
  private band = new T.Mesh(
    new T.TorusGeometry(0.986, 0.054, 8, 48),
    new T.MeshBasicMaterial(),
  );
  private preview = -1;
  constructor(
    public view: Shore,
    public ctx: GameContext,
  ) {
    this.scene.background = new T.Color(0x16485b);
    this.camera.position.z = 4;
    this.ball.add(this.band);
    const lamp = new T.DirectionalLight(0xffefcf, 2.8);
    lamp.position.set(-3, 6, 4);
    this.scene.add(
      this.ball,
      lamp,
      new T.HemisphereLight(0xeefbff, 0xffa36d, 1.8),
    );
  }
  frame(dt: number, home: boolean, reduced: boolean, celebration: number) {
    const { camera: c, canvas } = this.view,
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    this.clock += dt;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 7);
    this.orbit += ((home ? 1 : 0) - this.orbit) * k;
    if (!home && this.orbit < 0.002) this.orbit = 0;
    const a =
      this.orbit * (0.57 + (reduced ? 0 : 0.12 * Math.sin(this.clock * 0.35)));
    const tilt = home ? 0.91 : this.top ? 1.53 : 0.91;
    this.view.tilt = tilt;
    const pitch = tilt - (tilt - 0.66) * this.orbit;
    c.position.set(
      35 * Math.sin(a) * Math.cos(pitch),
      35 * Math.sin(pitch),
      35 * Math.cos(a) * Math.cos(pitch),
    );
    c.lookAt(0, 0, 0);
    const wide = w / h > 1.14;
    const offsetX = wide ? -0.197 * w * this.orbit : 0,
      offsetY = wide ? 0 : 0.16 * h * this.orbit;
    const zoom =
      (home ? (wide ? 1.03 : 0.78) : this.zoom * (this.top ? 0.82 : 1)) *
      (1 + celebration);
    if (c.zoom !== zoom || this.orbit || c.view?.offsetX || c.view?.offsetY) {
      c.zoom = zoom;
      c.setViewOffset(w, h, offsetX, offsetY, w, h);
    }
  }
  renderBall(index: number, reduced: boolean) {
    const box = document.querySelector<HTMLCanvasElement>("#ballPreview");
    if (!box || index < 0) return;
    const { renderer, canvas } = this.view;
    const r = box.getBoundingClientRect(),
      size = Math.min(r.width, r.height);
    if (r.bottom < 0 || r.top > canvas.clientHeight) return;
    if (this.preview !== index) {
      const item = collection(this.ctx.saved, this.ctx.t)[index];
      this.ball.material.color.setHex(item.color);
      this.band.material.color.setHex(item.band);
      this.preview = index;
    }
    this.ball.rotation.set(0.55, reduced ? 0.68 : this.clock * 1.3, 0.24);

    renderer.setViewport(0, 0, size, size);
    renderer.render(this.scene, this.camera);
    const px = Math.floor(size * renderer.getPixelRatio());
    box
      .getContext("2d")
      ?.drawImage(
        canvas,
        0,
        canvas.height - px,
        px,
        px,
        0,
        0,
        box.width,
        box.height,
      );
    renderer.setViewport(0, 0, canvas.clientWidth, canvas.clientHeight);
    renderer.autoClear = true;
  }
  magnify(scale: number) {
    this.zoom = limit(scale, 0.8, 1.35);
  }
  reset() {
    this.zoom = 1;
    this.top = false;
  }
  destroy() {
    dispose(this.scene);
  }
}
