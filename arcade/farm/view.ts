import * as T from "three";
import { dispose, Model } from "../kit/scene";
import { Farm, flowers, crops, grid, Action } from "./sim";
import { landscape, plot, rotor, seedling, bed, hen, basket } from "./art";
const shifts = [0xffefc1, 0xffdf92, 0xffbe84, 0xabaaf9];
export class Valley {
  scene = new T.Scene();
  camera = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 110);
  renderer: T.WebGLRenderer;
  sun = new T.DirectionalLight(0xffe8be, 2.2);
  sky = new T.HemisphereLight(0xfff6dd, 0xffbf92, 1.8);
  fog = new T.Fog(0xffecbf, 37, 54);
  fan = rotor();
  trees = landscape();
  wheel = rotor();
  lamp = new T.PointLight(0xff9836, 0, 8);
  palette = flowers.map(basket);
  chickens = Array.from({ length: 3 }, hen);
  templates = crops.map((_, i) => seedling(i));
  plots = Array.from({ length: grid.rows * grid.columns }, (_, i) => {
    const { x, z } = plot(i);
    const roots = [bed(false), bed(true), bed(false, true)];
    roots.forEach((m) => {
      m.position.set(x, 0, z);
      m.receiveShadow = true;
      this.scene.add(m);
    });
    const plants = this.templates.map((m) => {
      const node = m.clone();
      node.position.set(x, 0.21, z);
      this.scene.add(node);
      return node;
    });
    return { x, z, roots, plants };
  });
  focus = new T.Mesh(
    new T.RingGeometry(0.6, 0.71, 4).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffef93, side: T.DoubleSide }),
  );
  water = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader:
      "varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader: `varying vec3 p;uniform float time;
 void main(){
 float t=sin(p.x*1.7+time)+cos(p.z*11.+sin(p.x*2.-time)+time*1.9);
 vec3 c=mix(vec3(.035,.52,.65),vec3(.12,.8,.64),.32+.18*t);
 gl_FragColor=vec4(c+smoothstep(1.65,2.,t)*.4,1.);
 #include <colorspace_fragment>
 }`,
  });
  // Particles are recycled across all actions.
  sparks = new T.InstancedMesh(
    new T.BoxGeometry(0.085, 0.13, 0.085),
    new T.MeshBasicMaterial(),
    90,
  );
  dust = Array.from({ length: this.sparks.instanceMatrix.count }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    life: 0,
    color: new T.Color(),
  }));
  cursor = 0;
  transform = new T.Matrix4();
  point = new T.Vector3();
  shades = shifts.map((c) => new T.Color(c));
  constructor(
    public canvas: HTMLCanvasElement,
    public reduced: boolean,
  ) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.scene.fog = this.fog;
    this.scene.background = this.fog.color;
    this.camera.position.set(8, 24, 25);
    this.camera.lookAt(0, 0, 0);
    this.sun.position.set(9, 16, 6);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, {
      top: 11,
      bottom: -11,
      left: -11,
      right: 11,
      near: 1,
      far: 49,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.bias = -0.00055;
    this.trees[0].receiveShadow = true;
    this.trees[1].castShadow = true;
    this.trees[1].receiveShadow = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.fan.position.set(2.7, 2.49, -3.78);
    this.wheel.position.set(4.91, 0.39, 6.01);
    this.wheel.scale.setScalar(0.62);
    this.lamp.position.set(-2.4, 2, -2.03);
    const river = new T.Mesh(
      new T.PlaneGeometry(130, 130).rotateX(-Math.PI / 2),
      this.water,
    );
    river.position.y = -0.33;
    this.sparks.frustumCulled = false;
    this.sparks.count = 0;
    const dock = new Model();
    for (let i = 0; i < 4; i++) {
      dock.box(0x8e522b, 5.3, 0.18, 5.1 + i * 0.32, 2.9, 0.16, 0.29);
    }
    for (const x of [4.26, 6.28])
      dock.cylinder(0x73452c, x, 0.15, 5.98, 0.12, 0.15, 1.66);
    this.scene.add(
      this.sky,
      this.sun,
      ...this.trees,
      river,
      this.fan,
      this.wheel,
      this.focus,
      this.sparks,
      ...this.chickens,
      ...this.palette,
      this.lamp,
      dock.mesh(),
    );
  }
  resize(dpr: number) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight,
      aspect = w / h;
    const narrow = aspect < 0.94;
    const compact = h <= 530 && aspect > 1.24;
    const size = Math.max(
      narrow ? 16.8 : compact ? 13.3 : 14.4,
      (narrow ? 13.65 : 15) / aspect,
    );
    const c = this.camera;
    const dx = compact ? size * 0.32 : 0;
    const dy = narrow ? -0.78 : compact ? 0.15 : 0.18;
    c.left = (-size * aspect) / 2 + dx;
    c.right = -c.left + 2 * dx;
    c.top = size / 2 + dy;
    c.bottom = -size / 2 + dy;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, dpr));
    this.renderer.setSize(w, h, false);
  }
  pick(x: number, y: number) {
    const { width, height } = this.canvas.getBoundingClientRect();
    this.point
      .set((x * 2) / width - 1, 1 - (y * 2) / height, 0)
      .unproject(this.camera);
    const factor = (0.3 - this.point.y) / this.camera.position.y;
    const px = this.point.x + factor * this.camera.position.x;
    const pz = this.point.z + factor * this.camera.position.z;
    return this.plots.findIndex(
      (p) => Math.abs(p.x - px) < 1.3 && Math.abs(p.z - pz) < 1.175,
    );
  }
  burst(i: number, act: Action) {
    if (this.reduced) return;
    const { x, z } = this.plots[i];
    const wet = act === "water";
    for (let j = 0; j < 10; j++) {
      const s = this.dust[this.cursor++ % this.dust.length];
      s.life = 0.72;
      s.x = x + 0.72 * Math.sin(j * 5.33);
      s.z = z + 0.62 * Math.cos(j * 5.33);
      s.y = wet ? 2.12 : 0.67;
      s.vx = Math.sin(j) * 1.16;
      s.vz = Math.cos(j) * 1.16;
      s.vy = wet ? -1 : 1.55 + j * 0.37;
      s.color.set(
        wet
          ? 0x6eeeff
          : act === "plant"
            ? 0x92df4f
            : j % 2
              ? 0xffe239
              : 0xffffff,
      );
    }
  }
  draw(f: Farm, selected: number, dt: number) {
    const clock = this.reduced ? 0 : f.time;
    const phase = f.time / 55;
    this.sun.color
      .copy(this.shades[Math.floor(phase) % 4])
      .lerp(this.shades[(Math.floor(phase) + 1) % 4], phase % 1);
    const night = Math.max(0, -Math.sin((phase * Math.PI) / 2));
    this.sun.intensity = 2.16 - night * 1.34;
    this.sky.intensity = 1.84 - night * 0.6;
    this.lamp.intensity = night * 6;
    this.water.uniforms.time.value = clock;
    this.fan.rotation.z = clock * (f.stage >= 4 ? 0.86 : 0.4) + 0.32;
    this.wheel.visible = f.stage >= 5;
    this.wheel.rotation.z = -clock * 1.5;
    // Market flowers rotate with harvest seasons until the player customizes them.
    const palette =
      f.stage >= 6 ? f.decor : Math.floor(f.orders / 3) % flowers.length;
    this.palette.forEach((m, i) => (m.visible = f.stage >= 3 && i === palette));
    this.chickens.forEach((m, i) => {
      m.visible = i === 0 || f.stage >= 2;
      if (!m.visible) return;
      const a = clock * (f.timers[0] ? 1.4 : 0.85) + i * 2.5;
      m.position.set(
        5.28 + 0.47 * Math.sin(a),
        0.055 + 0.08 * Math.abs(Math.sin(a * 5)),
        0.92 + 1.45 * Math.cos(a),
      );
      m.rotation.y = Math.atan2(0.47 * Math.cos(a), -1.45 * Math.sin(a));
      m.rotation.x = f.timers[0] ? Math.max(0, Math.sin(a * 4)) * 0.4 : 0;
    });
    this.plots.forEach((p, i) => {
      const b = f.beds[i];
      p.roots.forEach((m, n) => (m.visible = n === (i >= f.size ? 2 : +b.wet)));
      p.plants.forEach((m, n) => {
        m.visible = b.crop === n;
        if (!m.visible) return;
        const s = 0.52 + b.growth * 0.48;
        m.scale.set(s, 0.21 + 0.79 * b.growth, s);
        m.rotation.z = 0.048 * Math.sin(clock * 2.2 + i);
      });
    });
    const p = this.plots[selected];
    this.focus.position.set(p.x, 0.26, p.z);
    this.focus.rotation.y = Math.PI / 4;
    this.focus.scale.set(2.45, 1, 2.2);
    this.focus.visible = selected < f.size;
    let n = 0;
    for (const s of this.dust)
      if (s.life > 0) {
        s.life -= dt;
        s.y += s.vy * dt;
        s.vy -= 12 * dt;
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        if (s.y < 0.23) continue;
        this.transform.makeRotationZ(s.life * 7).setPosition(s.x, s.y, s.z);
        this.sparks.setMatrixAt(n, this.transform);
        this.sparks.setColorAt(n++, s.color);
      }
    this.sparks.count = n;
    if (n) {
      this.sparks.instanceMatrix.needsUpdate = true;
      this.sparks.instanceColor!.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
  }
  destroy() {
    this.sparks.dispose();
    this.sun.shadow.dispose();
    dispose(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
