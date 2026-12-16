import * as T from "three";
import { light, dispose, Model } from "../kit/scene";
import { Stack, districts, height } from "./sim";
import { Debris } from "./dust";
import { floor } from "./facade";
import { podium, balloon } from "./city";
import { skyline } from "./landmarks";

function sky() {
  const material = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      zenith: { value: new T.Color() },
      horizon: { value: new T.Color() },
      aspect: { value: 1 },
      night: { value: 0 },
    },
    vertexShader: `varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `uniform vec3 zenith,horizon;uniform float aspect,night;varying vec2 p;
 void main(){
 vec2 delta=(p-vec2(.792,.735))*vec2(aspect,1.);
 float r=length(delta)/min(aspect,1.);
 vec3 c=mix(horizon,zenith,smoothstep(.24,1.02,p.y));
 vec3 disc=mix(vec3(1.,.82,.32),vec3(.92,.98,1.),night);
 c+=disc*.37*exp(-11.*r);
 c=mix(c,disc,1.-smoothstep(.085,.087,r));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return mesh;
}
function hoist() {
  const m = new Model();
  for (const side of [-1, 1]) {
    m.box(0x24324c, side * 0.86, 11, 0, 0.058, 22, 0.058);
    m.box(0x244461, side * 1.12, 0.28, 0, 0.23, 0.64, 0.65);
    m.cylinder(
      0xf9d44a,
      side * 1.12,
      0.36,
      0.36,
      0.123,
      0.123,
      0.084,
      10,
      0,
      Math.PI / 2,
    );
    m.box(0x27314b, side * 1.6, 0.08, 0.98, 0.087, 0.22, 1.78);
    m.box(0xe94928, side * 1.6, 0.11, 1.78, 0.32, 0.31, 0.25);
  }
  m.box(0xffb533, 0, 0.23, 0, 3.54, 0.39, 0.52);
  for (let i = -4; i <= 4; i++)
    m.box(0x3a3444, i * 0.386, 0.235, 0.27, 0.172, 0.355, 0.032, 0, 0, -0.41);
  m.box(0xffe69d, 0, 0.455, 0, 3.5, 0.065, 0.48);
  return m.mesh();
}
const bar = (w: number, h: number, d: number, color: number) =>
  new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color }));
export class Skyline {
  renderer: T.WebGLRenderer;
  camera = new T.OrthographicCamera(-6, 6, 9, -9, 0.1, 140);
  scene = new T.Scene();
  templates = new Map<number, T.Mesh>();
  city = new Map<number, T.Mesh>();
  building = new T.Group();
  cable = hoist();
  marker = bar(0.12, 0.058, 3.43, 0xffffff);
  goal = bar(0.25, 0.062, 3.5, 0xffda41);
  ghost = bar(1, 0.041, 3.38, 0x04142b);
  beacon = new T.Mesh(
    new T.OctahedronGeometry(0.2),
    new T.MeshBasicMaterial({ color: 0xffda42 }),
  );
  focus = 2.8;
  models = new Map<number, T.Mesh>();
  time = 0;
  dust = new Debris();
  aerostat = balloon();
  sky = sky();
  lastZone = -1;
  constructor(
    public canvas: HTMLCanvasElement,
    public sim: Stack,
    public reduced = false,
  ) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    light(this.scene, 0xfcffff, 0xfff3d8);
    this.scene.fog = new T.Fog(0xd8e8fa, 35, 53);
    this.scene.add(this.sky, this.building, this.aerostat);
    this.ghost.material.transparent = true;
    this.ghost.material.opacity = 0.26;
    this.building.add(
      podium(),
      this.dust.group,
      this.marker,
      this.goal,
      this.ghost,
      this.beacon,
    );
    this.scene.add(this.cable);
    this.camera.position.set(7, 7.8, 32);
    this.camera.lookAt(0, 0, 0);
    this.reset(sim);
  }
  reset(sim: Stack) {
    this.sim = sim;
    this.focus = sim.count * height + 2.8;
    for (const obj of this.models.values()) this.building.remove(obj);
    this.models.clear();
    for (const p of this.dust.pool) p.mesh.visible = false;
  }
  zone(index: number) {
    if (this.lastZone === index) return;
    if (!this.city.has(index)) {
      const model = skyline(index);
      this.scene.add(model);
      this.city.set(index, model);
    }
    for (const [n, model] of this.city) model.visible = n === index;
    this.lastZone = index;
    const d = districts[index],
      u = this.sky.material.uniforms;
    u.zenith.value.set(d.sky);
    u.horizon.value.set(d.horizon);
    u.night.value = index === 2 || index === 5 ? 1 : 0;
    this.scene.fog!.color.set(d.horizon);
  }
  resize(dpr: number) {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight,
      a = w / h;
    if (!w || !h) return;
    const size = Math.max(h < 490 ? 17.6 : 15.7, 13.6 / a);
    this.sky.material.uniforms.aspect.value = a;
    this.camera.left = (-size * a) / 2;
    this.camera.right = (size * a) / 2;
    this.camera.top = size / 2;
    this.camera.bottom = -size / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, dpr, Math.sqrt(2600000 / (w * h))),
    );
    this.renderer.setSize(w, h, false);
  }
  draw(dt: number, fall: number) {
    const s = this.sim,
      n = s.count;
    this.zone(s.district);
    if (!this.reduced) this.time += dt;
    this.dust.tick(dt);
    this.aerostat.position.set(
      -Math.min(11, this.camera.right * 0.69) -
        1.6 +
        Math.sin(this.time * 0.11) * 1.2,
      2.25 + Math.sin(this.time * 0.55) * 1.05,
      -5,
    );
    this.city.get(s.district)!.position.y = this.reduced
      ? 0
      : -Math.min(1.45, n * 0.071);
    const target = n * height + 2.8;
    this.focus +=
      (target - this.focus) * (this.reduced ? 1 : Math.min(1, dt * 8));
    const lean = this.reduced ? 0 : s.lean;
    this.building.position.set(-Math.sin(lean) * n * height, -this.focus, 0);
    this.building.rotation.z = -lean;
    for (const [i, model] of this.models)
      if (i < n - 18) {
        this.building.remove(model);
        this.models.delete(i);
      }
    for (let i = Math.max(0, n - 18); i <= n + 1; i++) {
      const piece = s.pieces[i],
        kind = piece?.kind ?? s.kind;
      if (!this.models.has(i)) {
        const zone =
          s.plan?.district ??
          Math.floor(Math.max(0, i - 1) / 8) % districts.length;
        const variant = i % 3,
          key = zone * 9 + kind * 3 + variant;
        if (!this.templates.has(key))
          this.templates.set(key, floor(zone, kind, variant));
        const obj = this.templates.get(key)!.clone();
        this.building.add(obj);
        this.models.set(i, obj);
      }
      const obj = this.models.get(i)!,
        d = Math.max(0, s.flight);
      obj.visible = !!piece || !s.done;
      obj.scale.x = (piece?.width ?? s.width) / 4.2;
      obj.position.set(
        piece?.x ??
          (s.flight < 0 ? s.x : s.dropX + (s.landing - s.dropX) * d * d),
        i * height + (piece ? 0 : 4 * (1 - d * d)),
        0,
      );
      if (s.failed && fall && !this.reduced && i >= s.failed && piece) {
        const direction = s.top.x >= s.pieces[s.failed - 1].x ? 1 : -1;
        obj.rotation.z = -direction * fall * (1.1 + (i % 3) * 0.6);
        obj.position.x += direction * fall * (1.1 + (i % 4));
        obj.position.y -= fall * fall * 7;
      }
    }
    const hook = this.models.get(n + 1)!,
      y = (n + 1) * height;
    this.cable.visible =
      this.marker.visible =
      this.ghost.visible =
      this.goal.visible =
      this.beacon.visible =
        !s.done && s.flight < 0;
    this.cable.position.set(
      hook.position.x,
      hook.position.y + height - this.focus,
      0,
    );
    this.ghost.position.set(s.landing, y + 0.029, 0);
    this.ghost.scale.x = s.width;
    this.goal.position.set(s.target, y + 0.067, 0);
    this.beacon.position.set(
      s.target,
      y + 0.43 + Math.cos(this.time * 3) * 0.055,
      0,
    );
    this.beacon.rotation.y = this.time * 1.8;
    this.marker.position.set(s.predicted, y + 0.113, 0);
    this.marker.material.color.set(
      !s.stable ? 0xff5260 : s.aligned ? 0x4bffc1 : 0xffffff,
    );
    this.beacon.material.color.set(s.aligned && s.stable ? 0x39ffc0 : 0xffdc44);
    this.renderer.render(this.scene, this.camera);
  }
  destroy() {
    this.scene.add(...this.templates.values());
    dispose(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
