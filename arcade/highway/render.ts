import { Exhaust, sprite } from "./exhaust";
import { bodies, buildCar, reflection } from "./body";
import { tint, type Design } from "./custom";
import { Skid } from "./trail";
import { segment, district, districts, routeIndex, scenery } from "./districts";
import * as T from "three";
import { Race, random, clamp, tune, pursuit, type Actor } from "./sim";
import { road, vehicle } from "./models";
import { light, dispose, resize, Model } from "../kit/scene";
function sky() {
  return new T.Mesh(
    new T.SphereGeometry(360, 24, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: {
        night: { value: 0 },
        horizon: { value: new T.Color() },
        aurora: { value: 0 },
        clock: { value: 0 },
      },
      depthWrite: false,
      vertexShader:
        "varying vec3 dir; void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 dir;uniform float night,aurora,clock;uniform vec3 horizon;
 void main(){
 vec3 p=normalize(dir);
 float h=p.y;
 vec3 c=mix(vec3(1.,.44,.20),vec3(.94,.18,.15),smoothstep(.01,.19,h));
 c=mix(c,vec3(.066,.22,.58),smoothstep(.125,.46,h));
 c=mix(c,horizon,.48*(1.-smoothstep(.02,.31,h)));
 float d=length(p.xy-vec2(.093,.124));
 c+=vec3(.6,.28,.04)*exp(-d*7.);
 if(d<.098 && (h>.115 || mod(h,.017)>.003)) c=vec3(1.,.91,.48);
 vec2 cells=p.xy*128.;
 float star=step(.989,fract(sin(dot(floor(cells),vec2(73.15,98.87)))*7492.))*(1.-smoothstep(.04,.238,length(fract(cells)-.5)));
 c+=vec3(.088,.031,.013)*smoothstep(.72,.96,.55+.22*sin(78.*h+p.x*4.)+.23*sin(165.*h-7.*p.x))*(1.-smoothstep(.2,.43,h));

 c=mix(c,d<.05?vec3(.71,.89,1.):mix(vec3(.17,.055,.32),vec3(.006,.014,.064),smoothstep(.04,.32,h))+vec3(star*.61),night);
 if(aurora>.001){
   float ridge=.155+.048*sin(12.*p.x+clock*.21)+.044*sin(7.*p.x-clock*.17);
   float veil=smoothstep(ridge-.09,ridge,h)*(1.-smoothstep(ridge,ridge+.22,h));
   c+=aurora*veil*(.61+.18*sin(71.*p.x+clock*.4)+.11*sin(113.*p.x))*mix(vec3(.08,.87,.69),vec3(.26,.19,.83),smoothstep(.1,.31,h));
 }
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
  smoke = sprite(true);
  radius = 0.4;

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
  private patrolLights = Array.from({ length: 2 }, () => [
    reflection(0xff1335, 0, 0, 3.8, 7),
    reflection(0x147cff, 0, 0, 3.8, 7),
  ]);
  private reflectPatrol(
    r: Race,
    lights: (typeof this.patrolLights)[number],
    cop?: Actor,
  ) {
    const pos = cop?.body.translation();
    const gap = pos ? r.distance - pos.y : Infinity;
    // Spill light ahead of the unseen car, following its real lateral position.
    const power =
      clamp((pursuit.danger - gap) / 6, 0, 1) * clamp((gap + 3) / 5, 0, 1);
    for (let i = 0; i < lights.length; i++) {
      const light = lights[i];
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
  // Build one strip as it enters the fog. Repeated route sections share
  // geometry and materials, and the scene owns disposal of all cached parts.
  private assets = new Map<number, ReturnType<typeof road>>();
  private strips = new Map<number, ReturnType<typeof road>>();
  private visibleRoad: ReturnType<typeof road>[] = [];
  private strip = NaN;
  private skyline!: T.Mesh;
  private drawRoad(distance: number, dt: number) {
    const strip = Math.floor((distance + segment / 2) / segment);
    if (this.strip !== strip) {
      this.strip = strip;
      for (const mesh of this.visibleRoad) mesh.visible = false;
      this.visibleRoad.length = 0;
      for (let i = -1; i <= 4; i++) {
        const id = routeIndex(strip + i);
        let mesh = this.strips.get(id);
        if (!mesh) {
          const key = scenery(id),
            asset = this.assets.get(key);
          mesh = asset ? asset.clone() : road(key);
          if (!asset) this.assets.set(key, mesh);
          this.scene.add(mesh);
          this.strips.set(id, mesh);
        }
        mesh.visible = true;
        this.visibleRoad.push(mesh);
      }
    }
    for (let i = 0; i < this.visibleRoad.length; i++) {
      const mesh = this.visibleRoad[i];
      mesh.position.z = distance - (strip + i - 1) * segment;
      if (!this.reduced && mesh.children.length)
        for (const part of mesh.children[0].children)
          part.rotation.z = this.elapsed * part.userData.spin;
    }
    const zone = district(distance),
      d = districts[zone],
      u = this.dome.material.uniforms;
    const fade = this.elapsed > dt ? 1 - Math.exp(-dt * 2.1) : 1;
    this.night += (d.night - this.night) * fade;
    const urban =
      d.name === "Midnight" ||
      d.name === "Marina" ||
      d.name === "Old Town" ||
      d.name === "Harbor";
    const backdrop = this.skyline.material as T.MeshLambertMaterial;
    backdrop.opacity += ((urban ? 1 : 0) - backdrop.opacity) * fade;
    this.skyline.visible = backdrop.opacity > 0.01;
    u.night.value = this.night;
    u.clock.value = this.reduced ? 0 : this.elapsed;
    u.aurora.value += ((d.name === "Fjord" ? 1 : 0) - u.aurora.value) * fade;
    u.horizon.value.lerp(this.fogTint[zone], fade);
    this.scene.fog?.color.copy(u.horizon.value);
  }
  models = new Map<string, T.Group[]>();
  sparks = sprite(false);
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
  jets = new Exhaust();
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

      this.sparks,
      ...this.patrolLights.flat(),
    );
    this.hero.add(this.jets);
    const rng = random(11),
      city = new Model();
    for (let i = 0; i < 63; i++) {
      const h = 7 + rng() * 29,
        x = (rng() - 0.5) * 260,
        z = -142 - rng() * 16;
      city.box(0x523e67, x, h + 0.3, z, 4.9, 1.8, 4.3);
      if (i % 3 === 0) {
        city.box(0x46315d, x, h + 2.5, z, 0.26, 4.9, 0.26);
        city.box(0xff534f, x, h + 4.95, z, 0.52, 0.52, 0.52);
      }
      for (let j = 0; j < 5; j++)
        city.box(
          j % 2 ? 0x985b75 : 0x573b62,
          x,
          h - 1.23 - j * 1.41,
          z + 3.57,
          7.49,
          0.29,
          0.14,
        );
      city.box(0x684d75, x, h / 2 - 2, z, 8, h + 4, 7);
    }
    const skyline = city.mesh();
    skyline.material.transparent = true;
    skyline.material.opacity = 0;
    skyline.material.depthWrite = false;
    this.skyline = skyline;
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

    this.head.material.uniforms.tint.value.setHex(tint(d, "lamp"));
    this.smokeColor = tint(d, "smoke");
    this.jets.setDesign(car, d);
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
    const first = r.chaser;
    this.reflectPatrol(r, this.patrolLights[0], first);
    this.reflectPatrol(r, this.patrolLights[1], first && r.partner(first));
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
      !this.reduced && (braking || Math.abs(steer) > 0.24 || r.armor <= 1);
    if (this.smoke.visible) {
      const pos = this.smoke.geometry.getAttribute("position"),
        broken = r.armor <= 1 && !braking;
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
    this.jets.step(dt, boost ? 1 : 0, this.reduced);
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
    this.drawRoad(r.distance, dt);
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
    cam.rotation.x = portrait ? (cam.aspect > 0.5 ? -0.345 : -0.294) : -0.247;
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
