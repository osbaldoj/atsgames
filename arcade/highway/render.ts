import { bodies, buildCar, reflection } from "./body";
import { tint, type Design } from "./custom";
import { Skid } from "./trail";
import { segment, district, districts, span } from "./districts";
import * as T from "three";
import { Race, random, clamp, tune, pursuit, type Actor } from "./sim";
import { road, vehicle } from "./models";
import { light, dispose, resize, Model } from "../kit/scene";
function sky() {
  return new T.Mesh(
    new T.SphereGeometry(360, 24, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { night: { value: 0 } },
      depthWrite: false,
      vertexShader:
        "varying vec3 dir; void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 dir;uniform float night;
 void main(){
 vec3 p=normalize(dir);
 float h=p.y;
 vec3 c=mix(vec3(1.,.44,.20),vec3(.94,.18,.15),smoothstep(.01,.19,h));
 c=mix(c,vec3(.066,.22,.58),smoothstep(.125,.46,h));
 float d=length(p.xy-vec2(.093,.124));
 c+=vec3(.6,.28,.04)*exp(-d*7.);
 if(d<.098 && (h>.115 || mod(h,.017)>.003)) c=vec3(1.,.91,.48);
 float star=step(.996,fract(sin(dot(floor(p.xy*175.),vec2(73.15,98.87)))*7492.));
 c=mix(c,star>.5?vec3(.89,.92,.95):d<.05?vec3(.71,.89,1.):mix(vec3(.17,.055,.32),vec3(.006,.014,.064),smoothstep(.04,.32,h)),night);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
}
export class DriveView {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(60, 1, 0.12, 410);
  trail = new Skid(this.scene);
  smoke = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      size: 0.22,
      transparent: true,
      opacity: 0.43,
      depthWrite: false,
    }),
  );
  radius = 0.4;
  tailZ = 0;
  smokeColor = 0;
  tail!: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
  head = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    // Both light cones share one transparent quad.
    new T.ShaderMaterial({
      uniforms: { intensity: { value: 0 }, tint: { value: new T.Color() } },
      vertexShader: `varying vec2 roadUv;
        void main(){ roadUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 roadUv;
        uniform float intensity;uniform vec3 tint;
        void main(){
          float depth=roadUv.y;
          float beam=abs(abs(roadUv.x-.5)-.113);
          float falloff=(1.-smoothstep(.01,.078+.35*depth,beam))*(1.-smoothstep(.04,1.,depth));
          gl_FragColor=vec4(tint,intensity*falloff);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
    }),
  );
  hero = new T.Group();
  dome = sky();
  private patrolLights = [
    reflection(0xff1335, 0, 0, 3.8, 7),
    reflection(0x147cff, 0, 0, 3.8, 7),
  ];
  private reflectPatrol(r: Race) {
    const cop = r.chaser;
    const pos = cop?.body.translation();
    const gap = pos ? r.distance - pos.y : Infinity;
    // Spill light ahead of the unseen car, following its real lateral position.
    const power =
      clamp((pursuit.danger - gap) / 6, 0, 1) * clamp((gap + 3) / 5, 0, 1);
    for (let i = 0; i < this.patrolLights.length; i++) {
      const light = this.patrolLights[i];
      light.visible = power > 0;
      if (!light.visible || !pos) continue;
      const side = i === 0 ? -1 : 1;
      light.position.x = pos.x + side * 0.85;
      light.position.z = gap - 3;
      const pulse = this.reduced
        ? 0
        : Math.sin(this.elapsed * 11) * side * 0.16;
      light.material.uniforms.power.value = power * (0.31 + pulse);
    }
  }
  night = 0;
  fogTint = districts.map((d) => new T.Color(d.sky));
  road = Array.from({ length: districts.length * span }, (_, i) => road(i));
  models = new Map<string, T.Group[]>();
  sparks = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({ color: 0xffbe52, size: 0.14 }),
  );
  spin = 0;
  turn = 0;
  side = 1;
  force = 0;
  slip = 0;
  passSide = 1;
  streaks = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ transparent: true, depthWrite: false }),
  );
  pass(side: number) {
    this.passSide = side;
    this.slip = this.reduced ? 0 : 1;
  }
  impact(side: number, force: number) {
    this.side = side;
    this.force = force;
    this.shake = this.reduced ? 0 : force;
    this.flash = this.reduced ? 0 : 1;
    this.sparks.material.color.setHex(
      force > 0.8 ? 0xff9933 : force > 0.4 ? 0xffecac : 0xd98f50,
    );
  }
  // Reuse one line buffer for passing glints and high speed peripheral streaks.
  speedLines(r: Race, dt: number) {
    this.slip = Math.max(0, this.slip - dt * 2.7);
    const glint = this.slip > 0;
    const strength = glint
      ? this.slip
      : r.boost
        ? 0.78
        : clamp((r.speed - 43) / 32, 0, 0.44);
    this.streaks.visible = !this.reduced && strength > 0;
    if (!this.streaks.visible) return;
    const points = this.streaks.geometry.getAttribute("position");
    this.streaks.material.color.setHex(
      glint ? 0xffde68 : r.boost ? 0x92fcff : 0xffe4c1,
    );
    this.streaks.material.opacity = strength;
    for (let i = 0; i < points.count / 2; i++) {
      const x = glint
        ? r.x + this.passSide * (1.22 + (i % 5) * 0.16)
        : (i % 2 ? 1 : -1) * (5.45 + (i % 3) * 0.53);
      const y = 0.12 + ((i * 7) % 11) * 0.11;
      const z = glint
        ? (1 - strength) * 8 - 3 + (i % 4)
        : 6 - ((i * 11 - (r.distance % 33) + 33) % 33);
      points.setXYZ(i * 2, x, y, z);
      points.setXYZ(i * 2 + 1, x, y, z - (glint ? 1.4 : 2 + strength * 4));
    }
    points.needsUpdate = true;
  }
  flash = 0;
  shake = 0;
  camX = 0;
  jets = new T.Group();
  acceleration = 0;
  previousSpeed = 24;
  elapsed = 0;
  constructor(
    public renderer: T.WebGLRenderer,
    public reduced = false,
  ) {
    this.smoke.geometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(54), 3),
    );
    this.smoke.frustumCulled = false;
    this.scene.add(this.smoke);
    this.head.scale.set(3.3, 6, 1);
    this.head.rotation.x = -Math.PI / 2;
    this.head.position.set(0, 0.021, -7.8);
    this.hero.add(this.head);
    const { scene } = this;
    scene.fog = new T.Fog(0xffa384, 35, 193);
    light(scene, 0xfff3fc, 0xffe3b7);
    scene.add(
      this.dome,
      this.hero,
      ...this.road,
      this.sparks,
      ...this.patrolLights,
    );
    for (const side of [-1, 1]) {
      const plume = new T.Mesh(
        new T.ConeGeometry(0.142, 1.75, 10, 6, true),
        new T.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          depthWrite: false,
        }),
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
        h / 2 - 2,
        -142 - rng() * 16,
        8,
        h + 4,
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
    this.streaks.geometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(72), 3),
    );
    this.streaks.frustumCulled = false;
    scene.add(this.streaks);
  }
  customize(d: Design, car: number) {
    this.hero.remove(this.jets, this.head);
    this.scene.remove(this.hero);
    dispose(this.hero);
    this.hero = buildCar(car, d);
    this.tail = this.hero.getObjectByName("tail") as typeof this.tail;
    const body = bodies[car];
    this.radius = body.r;
    this.tailZ = body.length;
    this.head.material.uniforms.tint.value.setHex(tint(d, "lamp"));
    this.smokeColor = tint(d, "smoke");
    for (const plume of this.jets.children) {
      const geometry = (plume as T.Mesh<T.ConeGeometry>).geometry;
      const vertices = geometry.getAttribute("position");
      const colors = new T.BufferAttribute(
        new Float32Array(4 * vertices.count),
        4,
      );
      const hot = new T.Color(0xfffada),
        fuel = new T.Color(tint(d, "flame")),
        color = new T.Color();
      for (let i = 0; i < vertices.count; i++) {
        const fraction = vertices.getY(i) / geometry.parameters.height + 0.5;
        color.copy(hot).lerp(fuel, Math.min(1, fraction * 3.6));
        colors.setXYZW(i, color.r, color.g, color.b, 1 - fraction * fraction);
      }
      geometry.setAttribute("color", colors);
      plume.position.y = car === 2 ? 0.58 : 0.324;
      plume.position.z = body.length + 0.99;
    }
    this.hero.add(this.jets, this.head);
    this.scene.add(this.hero);
  }
  resize(dpr: number) {
    resize(this.renderer, this.camera, dpr);
  }
  drawCar(model: T.Group, spin: number, steer: number, lights = true) {
    model.children.forEach((o) => {
      if (o.name === "wheel") {
        o.rotation.order = "YXZ";
        o.rotation.x = spin;
        if (o.position.z < 0) o.rotation.y = -steer;
      }
      if (o.name === "body") {
        o.rotation.z = steer * 0.17;
        o.position.y = Math.sin(this.elapsed * 16) * 0.011;
      }
      if (o.name === "blue" || o.name === "red")
        o.visible =
          lights &&
          (this.reduced || this.elapsed % 0.3 < 0.15 === (o.name === "red"));
    });
  }
  actor(a: Actor, r: Race) {
    const pos = a.body.translation(),
      z = r.distance - pos.y;
    if (z > 16 || z < -176) return;
    const interceptor = a.kind === "cop" && r.distance >= 1000;
    const key =
      a.kind +
      (interceptor ? "fast" : "") +
      (a.kind === "car" || a.kind === "van" ? a.color : "");
    let pool = this.models.get(key);
    if (!pool) {
      pool = [];
      this.models.set(key, pool);
    }
    let group = pool.find((m) => !m.visible);
    if (!group) {
      group = pool[0]?.clone() ?? vehicle(a.kind, a.color, 0, interceptor);
      this.scene.add(group);
      pool.push(group);
    }
    group.visible = true;
    group.position.set(pos.x, 0, z);
    group.rotation.y =
      a.kind === "coin" ? this.elapsed * 3.5 : a.body.rotation();
    if (a.kind === "cone") {
      const age = a.hit ? clamp(r.time - a.hitAt, 0, 1) : 0;
      const body = group.getObjectByName("body")!;
      body.rotation.z = age * 9;
      body.position.y = age
        ? 0.42 + Math.abs(Math.sin(age * 10)) * (1 - age)
        : 0;
    }
    if (a.kind === "barrier") {
      group.getObjectByName("body")!.visible = !a.hit;
      let fragments = group.getObjectByName("pieces");
      if (a.hit && !fragments) {
        fragments = new T.Group();
        fragments.name = "pieces";
        group.add(fragments);
        const piece = new T.Mesh(
          new T.BoxGeometry(0.59, 0.48, 0.32),
          new T.MeshLambertMaterial({ color: 0xff8c41 }),
        );
        for (let i = 0; i < 5; i++) fragments.add(piece.clone());
      }
      if (fragments) {
        fragments.visible = a.hit;
        const spread = clamp((r.time - a.hitAt) * 1.85, 0, 1);
        fragments.children.forEach((o, i) => {
          o.position.set(
            (i - 2) * (0.55 + spread),
            0.34 +
              Math.abs(Math.sin(i * 11)) * Math.sin(spread * Math.PI) * 1.8,
            Math.cos(i) * spread,
          );
          o.rotation.z = spread * (i + 1) * 2;
        });
      }
    }
    const brake = group.getObjectByName("brake");
    if (brake)
      brake.visible = a.wreck || a.hit || a.body.linvel().y < a.speed - 1;
    const steer =
      a.kind === "cop" && !a.hit
        ? clamp(a.body.linvel().x / 40, -0.22, 0.22)
        : 0;
    group.rotation.y -= steer;
    this.drawCar(group, -pos.y / 0.365, steer, !a.passed && !a.hit);
    if (a.wreck && !this.reduced) {
      const elapsed = clamp((r.time - a.hitAt) * 3, 0, 1);
      group.rotation.x = Math.sin(elapsed * Math.PI) * 0.105;
    } else group.rotation.x = 0;
  }
  draw(r: Race, dt: number) {
    this.elapsed += dt;
    const cam = this.camera,
      portrait = cam.aspect < 0.9,
      boost = r.boost > 0;
    this.shake = Math.max(0, this.shake - dt * 2.8);
    this.flash = Math.max(0, this.flash - dt * 1.8);
    const steer = clamp(r.player.linvel().x / 50, -0.39, 0.39);
    this.spin = -(r.distance / this.radius) % (2 * Math.PI);
    const target = clamp(
      (r.lane * tune.width - r.x) * 0.15 + steer * 0.36,
      -0.52,
      0.52,
    );
    this.turn += (target - this.turn) * (1 - Math.exp(-dt * 25));
    this.speedLines(r, dt);
    this.reflectPatrol(r);
    this.hero.position.set(r.x, 0, 0);
    this.hero.rotation.y = r.player.rotation() - steer;
    const braking = r.braking || this.shake > 0.5;
    this.tail.material.emissive.setHex(braking ? 0xff6237 : 0xc0000c);
    const body = this.tail.parent!;
    body.rotation.x = this.reduced
      ? 0
      : braking
        ? -0.028
        : this.acceleration * 0.001;
    for (const part of this.hero.children)
      if (part.name === "reflection")
        (
          part as T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
        ).material.uniforms.power.value =
          (braking ? 0.62 : 0.055) + 0.26 * this.night;
    this.smoke.visible =
      !this.reduced && (braking || Math.abs(steer) > 0.24 || r.armor === 1);
    if (this.smoke.visible) {
      const pos = this.smoke.geometry.getAttribute("position"),
        broken = r.armor === 1 && !braking;
      this.smoke.material.color.setHex(broken ? 0x303245 : this.smokeColor);
      for (let i = 0; i < pos.count; i++) {
        const t = (this.elapsed * 1.86 + i / pos.count) % 1;
        pos.setXYZ(
          i,
          r.x +
            (broken ? 0.58 : i % 2 ? 0.9 : -0.9) +
            Math.sin(i * 17) * t * 0.38,
          (broken ? 1.02 : 0.16) + t * (broken ? 1.36 : 0.5),
          (broken ? -1.2 : 1.38) + 4.1 * t,
        );
      }
      pos.needsUpdate = true;
    }
    this.head.material.uniforms.intensity.value = 0.008 + 0.39 * this.night;
    if (dt > 0 && !this.reduced)
      this.trail.update(
        r.x,
        0,
        -r.distance,
        this.hero.rotation.y,
        r.braking || Math.abs(steer) > 0.259,
        dt,
        r.distance,
      );
    this.jets.visible = boost;
    if (boost && !this.reduced)
      for (const plume of this.jets.children) {
        const pulse = 0.09 * Math.sin(r.time * 57 + plume.position.x);
        plume.scale.y = 1 + pulse;
        plume.position.z = this.tailZ + 0.99 + pulse * 0.875;
      }
    this.acceleration +=
      (clamp((r.speed - this.previousSpeed) / Math.max(0.004, dt), -20, 20) -
        this.acceleration) *
      Math.min(1, dt * 9);
    this.previousSpeed = r.speed;
    this.hero.rotation.x =
      Math.sin(this.shake * 11) * this.shake * 0.1 + this.acceleration * 0.0018;
    this.drawCar(this.hero, this.spin, this.turn);
    for (const pool of this.models.values())
      for (const item of pool) item.visible = false;
    for (const a of r.actors) this.actor(a, r);
    const loop = segment * this.road.length,
      zone = district(r.distance);
    this.road.forEach((mesh, i) => {
      mesh.position.z =
        ((r.distance - i * segment + loop * 2 - 2 * segment) % loop) -
        loop +
        segment * 2;
      mesh.visible = mesh.position.z >= -240 && mesh.position.z < 64;
    });
    const fade = 1 - Math.exp(-dt * 2.1);
    this.night +=
      ((zone === 4 ? 1 : 0) - this.night) * (this.elapsed ? fade : 1);
    this.dome.material.uniforms.night.value = this.night;

    this.scene.fog?.color.lerp(this.fogTint[zone], this.elapsed ? fade : 1);
    this.camX += (r.x * 0.75 - this.camX) * (1 - Math.exp(-dt * 7));
    const sway = this.reduced
      ? 0
      : Math.sin(this.elapsed * 87) * this.shake * 0.12;
    cam.position.set(
      this.camX + sway,
      (portrait ? 5.75 : 4.9) + sway,
      portrait ? 9.35 : 8.85,
    );
    cam.rotation.order = "YXZ";
    cam.rotation.x = portrait ? -0.294 : -0.247;
    cam.rotation.z = this.reduced ? 0 : steer * 0.043 + sway * 0.07;
    const base = portrait ? 69 : 57;
    cam.fov +=
      (base +
        (this.reduced
          ? 0
          : clamp((r.speed - 36) / 4, -3, 6) + (boost ? 5 : 0)) -
        cam.fov) *
      (1 - Math.exp(-dt * 4));
    cam.updateProjectionMatrix();
    this.sparks.visible = this.flash > 0;
    if (this.flash) {
      const p = this.sparks.geometry.getAttribute("position");
      for (let i = 0; i < p.count; i++)
        p.setXYZ(
          i,
          r.x +
            this.side *
              (0.94 +
                (1.7 + Math.sin(i * 13) * 2.3) * (1 - this.flash) * this.force),
          0.31 +
            Math.abs(Math.sin(i * 76)) *
              Math.sin(this.flash * Math.PI) *
              2 *
              this.force,
          Math.sin(i) * 1.64 + 6 * (1 - this.flash),
        );
      p.needsUpdate = true;
    }
    this.renderer.render(this.scene, cam);
  }
  destroy() {
    this.streaks.geometry.dispose();
    this.streaks.material.dispose();
    this.trail.destroy();
    dispose(this.scene);
  }
}
