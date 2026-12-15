import * as T from "three";
import { dispose, Model } from "../kit/scene";
import { buildCar } from "./body";
import { tint, type Design } from "./custom";

function sign(text: string, color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 176;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#111933";
  g.fillRect(0, 0, 768, 176);
  g.fillStyle = color;
  g.font = "italic 1000 101px sans-serif";
  g.textAlign = "center";
  g.fillText(text, 384, 120, 692);
  for (const y of [6, 162]) g.fillRect(0, y, 768, 5);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(
    new T.PlaneGeometry(5, 1.14),
    new T.MeshBasicMaterial({ map }),
  );
}
function workshop(scene: T.Scene) {
  const walls = new Model(),
    neon = new Model(),
    steel = 0x242941;
  walls.box(0x14172b, 0, -1.5, 0, 28, 0.32, 28);
  walls.cylinder(0x292e49, 0, -1.22, 0, 3.48, 3.56, 0.19, 80);
  const apron = new T.Mesh(
    new T.RingGeometry(3.31, 15, 80),
    new T.MeshLambertMaterial({ color: 0x15192e }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.024;
  scene.add(apron);
  for (let i = 0; i < 4; i++) {
    const bank = new T.Group();
    bank.rotation.y = (i * Math.PI) / 2;
    const wall = new Model(),
      strip = new Model();
    wall.box(steel, 0, 3, -8, 16, 7, 0.3);
    for (let j = -3; j <= 3; j++) {
      const x = j * 2.45;
      wall.box(0x12192e, x, 3, -7.74, 0.24, 7, 0.35);
      wall.box(0x393c57, x + 1.22, 1.27, -7.74, 2.17, 2.8, 0.18);
      for (let r = 0; r < 8; r++)
        wall.box(
          0x222739,
          x + 1.22,
          0.41 + r * 0.273,
          -7.615,
          2.16,
          0.038,
          0.039,
        );
      strip.box(
        i % 2 ? 0xff7242 : 0x5defff,
        x,
        1.74,
        -7.544,
        0.056,
        2.44,
        0.067,
      );
      wall.box(steel, x, 5.4, -7, 0.22, 0.19, 2.18, 0.72);
    }
    for (let j = 0; j < 2; j++)
      strip.box(
        i % 2 ? 0xff6729 : 0x62efff,
        0,
        2.98 + j * 0.118,
        -7.46,
        16,
        0.047,
        0.12,
      );
    for (const s of [-1, 1]) {
      const x = s * 4.22;
      for (let k = 0; k < 4; k++)
        wall.cylinder(
          0x0d1120,
          x,
          0.012 + 0.235 * k,
          -5.85,
          0.48,
          0.48,
          0.216,
          20,
        );
      wall.box(0xa53932, x - s, 0.343, -6.45, 1.31, 1.06, 0.58);
      for (let k = 0; k < 5; k++)
        wall.box(0xa2b1d1, x - s, 0.016 + 0.179 * k, -6.14, 1.02, 0.03, 0.042);
      wall.box(0x171e2d, x - s, 0.933, -6.45, 1.48, 0.13, 0.74);
      strip.box(0xd6f4ff, x, 4.33, -6.3, 3, 0.088, 0.18);
    }
    const poster = sign(
      ["OUTLAWS", "ATS   //   01", "REDLINE", "ATS   //   02"][i],
      i % 2 ? "#ff8849" : "#bbf6ff",
    );
    poster.position.set(0, 1.86, -7.36);
    bank.add(poster, wall.mesh(), lit(strip));
    scene.add(bank);
  }
  function lit(m: Model) {
    const mesh = m.mesh();
    mesh.material.dispose();
    return new T.Mesh(
      mesh.geometry,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
  }
  for (let j = 0; j < 80; j++) {
    const a = (2 * Math.PI * j) / 80;
    neon.box(
      j % 20 < 4 ? 0xff7836 : 0x47eeff,
      Math.sin(a) * 3.35,
      -0.007,
      Math.cos(a) * 3.35,
      0.252,
      0.025,
      0.043,
      0,
      a,
    );
    walls.box(
      0x56607c,
      Math.sin(a) * 3.08,
      -0.012,
      Math.cos(a) * 3.08,
      0.031,
      0.021,
      j % 5 ? 0.059 : 0.18,
      0,
      a,
    );
  }
  const floor = new T.Mesh(
    new T.CircleGeometry(3.31, 80),
    new T.MeshPhongMaterial({
      color: 0x495572,
      shininess: 11,
      transparent: true,
      opacity: 0.835,
      depthWrite: false,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -2;
  scene.add(floor, walls.mesh(), lit(neon));
}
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
    if (effects) {
      const fx = new Model();
      for (const s of [-1, 1]) {
        fx.cylinder(
          tint(d, "flame"),
          s * 0.62,
          car === 2 ? 0.58 : 0.32,
          2.58,
          0,
          0.13,
          0.86,
          10,
          0,
          Math.PI / 2,
        );
        for (let j = 0; j < 4; j++)
          fx.rock(
            tint(d, "smoke"),
            s * (1.02 + j * 0.047),
            0.11 + j * 0.045,
            1.87 + j * 0.24,
            0.095 + j * 0.024,
            0.079 + j * 0.02,
            0.15,
          );
      }
      this.hero.add(fx.mesh());
    }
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
  draw(dt: number) {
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
      Math.max(h < 250 ? 7.5 : 6.07, 8.95 / this.cam.aspect) / this.zoom;
    const distance = Math.min(5.28, fit);
    this.cam.fov = T.MathUtils.radToDeg(
      2 * Math.atan((Math.tan(T.MathUtils.degToRad(19)) * fit) / distance),
    );
    this.cam.position.set(
      Math.sin(this.yaw) * distance,
      0.69 + distance * 0.328,
      Math.cos(this.yaw) * distance,
    );
    this.cam.lookAt(0, 0.72, 0);
    this.cam.updateProjectionMatrix();
    r.setViewport(left - box.left, box.bottom - top - h, w, h);
    r.render(this.scene, this.cam);
    r.setViewport(0, 0, box.width, box.height);
  }
  destroy() {
    dispose(this.scene);
  }
}
