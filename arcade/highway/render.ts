import * as T from "three";
import { Race, random, clamp, type Actor } from "./sim";
import { road, segment, vehicle } from "./models";
import { light, dispose, resize, Model } from "../kit/scene";
function sky() {
  return new T.Mesh(
    new T.SphereGeometry(360, 24, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 dir; void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 dir;
 void main(){
 vec3 p=normalize(dir);
 float h=p.y;
 vec3 c=mix(vec3(1.,.44,.20),vec3(.94,.18,.15),smoothstep(.01,.19,h));
 c=mix(c,vec3(.066,.22,.58),smoothstep(.125,.46,h));
 float d=length(p.xy-vec2(.093,.124));
 c+=vec3(.6,.28,.04)*exp(-d*7.);
 if(d<.098 && (h>.115 || mod(h,.017)>.003)) c=vec3(1.,.91,.48);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
}
export class DriveView {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(60, 1, 0.12, 410);
  hero = vehicle("hero");
  road = Array.from({ length: 8 }, (_, i) => road(i));
  models = new Map<string, T.Group[]>();
  sparks = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({ color: 0xffbe52, size: 0.14 }),
  );
  flash = 0;
  shake = 0;
  camX = 0;
  jets = new T.Group();
  acceleration = 0;
  previousSpeed = 24;
  elapsed = 0;
  constructor(public renderer: T.WebGLRenderer) {
    const { scene } = this;
    scene.fog = new T.Fog(0xffa384, 35, 193);
    light(scene, 0xfff3fc, 0xffe3b7);
    scene.add(sky(), this.hero, ...this.road, this.sparks);
    for (const side of [-1, 1]) {
      const plume = new T.Mesh(
        new T.ConeGeometry(0.16, 1.8, 8),
        new T.MeshBasicMaterial({ color: 0x82edff }),
      );
      plume.rotation.x = Math.PI / 2;
      plume.position.set(0.62 * side, 0.34, 3.02);
      this.jets.add(plume);
    }
    this.hero.add(this.jets);
    const rng = random(11),
      city = new Model();
    for (let i = 0; i < 63; i++) {
      const h = 7 + rng() * 29;
      city.box(
        0x684d75,
        (rng() - 0.5) * 260,
        h / 2,
        -142 - rng() * 16,
        8,
        h,
        7,
      );
    }
    const skyline = city.mesh();
    scene.add(skyline);
    this.sparks.geometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(72), 3),
    );
    this.sparks.frustumCulled = false;
  }
  resize(dpr: number) {
    resize(this.renderer, this.camera, dpr);
  }
  drawCar(model: T.Group, speed: number, steer: number) {
    model.children.forEach((o) => {
      if (o.name === "wheel") {
        o.rotation.order = "YXZ";
        o.rotation.x = -speed / 0.365;
        if (o.position.z < 0) o.rotation.y = -steer;
      }
      if (o.name === "body") {
        o.rotation.z = steer * 0.17;
        o.position.y = Math.sin(this.elapsed * 16) * 0.011;
      }
      if (o.name === "blue" || o.name === "red")
        o.visible = this.elapsed % 0.3 < 0.15 === (o.name === "red");
    });
  }
  actor(a: Actor, r: Race) {
    const pos = a.body.translation(),
      z = r.distance - pos.y;
    if (z > 16 || z < -176) return;
    const key = a.kind + (a.kind === "car" || a.kind === "van" ? a.color : "");
    let pool = this.models.get(key);
    if (!pool) {
      pool = [];
      this.models.set(key, pool);
    }
    let group = pool.find((m) => !m.visible);
    if (!group) {
      group = pool[0]?.clone() ?? vehicle(a.kind, a.color);
      this.scene.add(group);
      pool.push(group);
    }
    group.visible = true;
    group.position.set(pos.x, 0, z);
    group.rotation.y =
      a.kind === "coin" ? this.elapsed * 3.5 : a.body.rotation();
    this.drawCar(group, pos.y, 0);
  }
  draw(r: Race, dt: number) {
    this.elapsed += dt;
    const cam = this.camera,
      portrait = cam.aspect < 0.9,
      boost = r.boost > 0;
    this.shake = Math.max(0, this.shake - dt * 2.8);
    this.flash = Math.max(0, this.flash - dt * 1.8);
    const steer = r.player.linvel().x / 46;
    this.hero.position.set(r.x, 0, 0);
    this.hero.rotation.y = r.player.rotation() - steer;
    this.jets.visible = boost;
    this.jets.scale.z = 1 + 0.06 * Math.sin(r.time * 73);
    this.acceleration +=
      (clamp((r.speed - this.previousSpeed) / Math.max(0.004, dt), -20, 20) -
        this.acceleration) *
      Math.min(1, dt * 9);
    this.previousSpeed = r.speed;
    this.hero.rotation.x =
      Math.sin(this.shake * 11) * this.shake * 0.1 + this.acceleration * 0.0018;
    this.drawCar(this.hero, r.distance, steer);
    for (const pool of this.models.values())
      for (const item of pool) item.visible = false;
    for (const a of r.actors) this.actor(a, r);
    this.road.forEach(
      (mesh, i) =>
        (mesh.position.z =
          ((r.distance - i * segment + segment * 14) % (segment * 8)) -
          segment * 6),
    );
    this.camX += (r.x * 0.75 - this.camX) * (1 - Math.exp(-dt * 7));
    const sway = Math.sin(this.elapsed * 87) * this.shake * 0.12;
    cam.position.set(
      this.camX + sway,
      (portrait ? 5.75 : 4.9) + sway,
      portrait ? 10 : 9.6,
    );
    cam.rotation.order = "YXZ";
    cam.rotation.x = portrait ? -0.274 : -0.224;
    cam.rotation.z = steer * 0.043 + sway * 0.07;
    const base = portrait ? 69 : 57;
    cam.fov +=
      (base + clamp((r.speed - 36) / 4, -3, 6) + (boost ? 5 : 0) - cam.fov) *
      (1 - Math.exp(-dt * 4));
    cam.updateProjectionMatrix();
    this.sparks.visible = this.flash > 0;
    if (this.flash) {
      const p = this.sparks.geometry.getAttribute("position");
      for (let i = 0; i < p.count; i++)
        p.setXYZ(
          i,
          r.x + Math.sin(i * 13) * (1 - this.flash) * 5,
          0.3 + Math.abs(Math.sin(i * 76)) * (1 - this.flash) * 3,
          2 + Math.sin(i) * 2 + 5 * (1 - this.flash),
        );
      p.needsUpdate = true;
    }
    this.renderer.render(this.scene, cam);
  }
  destroy() {
    dispose(this.scene);
  }
}
