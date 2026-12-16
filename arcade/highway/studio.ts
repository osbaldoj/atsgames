import { Exhaust, sprite } from "./exhaust";
import * as T from "three";
import { dispose } from "../kit/scene";
import { buildCar } from "./body";
import { tint, type Design } from "./custom";

import { workshop } from "./bay";
const lights = [
  [0xf7fbff, 0xfffaf3, 0x87caff, 1.88],
  [0xffd8ca, 0xff9652, 0xf25aff, 1.53],
  [0x8798ea, 0x89e4ff, 0xff3782, 0.96],
];
export class Studio {
  scene = new T.Scene();
  cam = new T.PerspectiveCamera(38, 1, 0.1, 60);
  sky = new T.HemisphereLight(0xffffff, 0x978eca);
  key = new T.DirectionalLight(0xffffff, 2);
  rim = new T.DirectionalLight(0xffffff, 2.5);
  jets = new Exhaust();
  vapor = sprite(true);
  preview = false;
  clock = 0;
  hero = new T.Group();
  mirror = new T.Group();
  signature = "";
  yaw = 0.85;
  target = 0.85;
  zoom = 1;
  light = 0;
  dirty = true;
  pointers = new Map<number, [number, number]>();
  constructor(
    private renderer: T.WebGLRenderer,
    private el: HTMLElement,
    private reduced: boolean,
  ) {
    this.scene.background = new T.Color(0x101523);
    this.key.position.set(4, 7, 4);
    this.rim.position.set(-5, 3, -5);
    this.scene.add(this.key, this.sky, this.rim);
    this.vapor.geometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(54), 3),
    );
    this.vapor.frustumCulled = false;
    this.scene.add(this.jets, this.vapor);
    workshop(this.scene);
    this.lighting(0);
    el.onpointerdown = (e) => {
      if ((e.target as Element).closest("button")) return;
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
    };
    el.onlostpointercapture =
      el.onpointercancel =
      el.onpointerup =
        (e) => {
          this.pointers.delete(e.pointerId);
        };
    const span = () => {
      const [a, b] = Array.from(this.pointers.values());
      return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
    };
    el.onpointermove = (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const prev = span(),
        dx = e.clientX - p[0];
      p[0] = e.clientX;
      p[1] = e.clientY;
      if (prev) this.scale(span() / prev);
      else this.target = this.yaw -= dx * 0.011;
      this.dirty = true;
    };
    el.onwheel = (e) => {
      e.preventDefault();
      this.scale(Math.exp(-e.deltaY * 0.001));
    };
  }
  scale(factor: number) {
    this.zoom = T.MathUtils.clamp(this.zoom * factor, 0.83, 1.72);
    this.dirty = true;
  }
  lighting(i: number) {
    for (const child of this.hero.children)
      if (child.name === "reflection")
        (
          child as T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
        ).material.uniforms.power.value = [0.08, 0.19, 0.44][i];
    this.light = i;
    const [sky, key, rim, intensity] = lights[i];
    this.sky.color.setHex(sky);
    this.sky.intensity = intensity;
    this.key.color.setHex(key);
    this.key.intensity = intensity * 1.24;
    this.rim.color.setHex(rim);
    this.dirty = true;
  }
  focus(angle: number) {
    this.target = angle;
    this.zoom = angle === 1.33 ? 1.22 : 1;
    this.dirty = true;
  }
  show(car: number, d: Design, effects: boolean) {
    const key = [car, +effects, ...Object.values(d)].join("-");
    if (this.signature === key) return;
    this.signature = key;
    this.scene.remove(this.hero, this.mirror);
    dispose(this.hero);
    this.hero = buildCar(car, d);
    this.preview = effects;
    this.jets.setDesign(car, d);
    this.vapor.material.color.setHex(tint(d, "smoke"));
    this.mirror = this.hero.clone();
    this.mirror.scale.y = -0.51;
    this.mirror.position.y = -0.01;
    this.mirror.traverse((o) => {
      if (o instanceof T.Mesh && o.material.transparent) o.visible = false;
    });
    this.scene.add(this.hero, this.mirror);
    this.lighting(this.light);
    this.dirty = true;
  }
  draw(dt: number, rev: number) {
    const anim = this.preview || rev > 0 || this.jets.visible;
    if (anim || this.vapor.visible) this.dirty = true;
    this.jets.step(dt, this.preview ? 0.85 : rev, this.reduced);
    this.vapor.visible = this.preview;
    if (this.preview) {
      if (!this.reduced) this.clock += dt;
      const points = this.vapor.geometry.getAttribute("position");
      for (let i = 0; i < points.count; i++) {
        const age = (this.clock * 0.86 + i / points.count) % 1;
        points.setXYZ(
          i,
          (i % 2 ? 1 : -1) * (1 + age * 0.29),
          0.16 + age * age * 0.39,
          1.5 + age * 1.83,
        );
      }
      points.needsUpdate = true;
    }
    const delta = Math.atan2(
      Math.sin(this.target - this.yaw),
      Math.cos(this.target - this.yaw),
    );
    if (!this.dirty && Math.abs(delta) < 0.001) return;
    this.yaw += delta * (this.reduced ? 1 : 1 - Math.exp(-dt * 11));
    this.dirty = false;
    const { width: w, height: h, left, top } = this.el.getBoundingClientRect(),
      r = this.renderer;
    if (!w || !h) return;
    const box = r.domElement.getBoundingClientRect();
    this.cam.aspect = w / h;
    // Fit a narrow viewport optically so the camera always remains inside the bay.
    const fit =
      Math.max(h < 250 ? 8.25 : 6.02, 9.28 / this.cam.aspect) / this.zoom;
    const fx = this.el.parentElement?.classList.contains("fxTab");
    const distance = Math.min(fx ? 6.57 : 5.58, fit * (fx ? 1.17 : 1));
    this.cam.fov = T.MathUtils.radToDeg(
      2 *
        Math.atan(
          (Math.tan(T.MathUtils.degToRad(19)) * fit * (fx ? 1.14 : 1)) /
            distance,
        ),
    );
    this.cam.position.set(
      Math.sin(this.yaw) * distance,
      0.72 + distance * 0.253,
      Math.cos(this.yaw) * distance,
    );
    // Frame the tailpipes and the burning plume above the bottom toolbar.
    this.cam.lookAt(0, fx ? 0.35 : 0.76, fx ? 0.7 : 0);
    this.cam.updateProjectionMatrix();
    r.setViewport(left - box.left, box.bottom - top - h, w, h);
    r.render(this.scene, this.cam);
    r.setViewport(0, 0, box.width, box.height);
  }
  destroy() {
    dispose(this.scene);
  }
}
