import * as T from "three";
import { Model } from "../kit/scene";
import { Shore } from "../kit/island";
import { isles, nodes, plans, Castaway, dist, type Job } from "./sim";
import { thing, explorer, structure, ground, gull } from "./models";
export class Tropic extends Shore {
  items = nodes.map((o) => thing(o.kind, o.region));
  built = plans.map((_, i) => structure(i));
  hero = explorer();
  target = new T.Mesh(
    new T.RingGeometry(0.85, 0.935, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffffef }),
  );
  shadow = new T.Mesh(
    new T.CircleGeometry(0.46, 18).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.3,
      color: 0x193d3f,
    }),
  );
  shade = new T.InstancedMesh(
    this.shadow.geometry,
    this.shadow.material,
    nodes.length,
  );
  edge = new Model();
  shore!: T.Mesh;
  birds = [gull(), gull(), gull()];
  camp = new T.PointLight(0xff8a36, 0, 6, 1);
  sun!: T.DirectionalLight;
  sky!: T.HemisphereLight;
  fx = new T.InstancedMesh(
    new T.OctahedronGeometry(0.1),
    new T.MeshBasicMaterial(),
    24,
  );
  transform = new T.Object3D();
  sparkColor = new T.Color();
  burst?: { time: number; target: Job; kind: string; n: number };
  emit(action: string, n: number, target: Job, time: number) {
    this.burst = { time, target, kind: action, n };
  }
  spark(x: number, y: number, z: number, c: number, scale: number) {
    const m = this.transform;
    m.position.set(x, y, z);
    m.scale.setScalar(scale);
    m.updateMatrix();
    this.fx.setColorAt(this.fx.count, this.sparkColor.setHex(c));
    this.fx.setMatrixAt(this.fx.count++, m.matrix);
  }
  constructor(canvas: HTMLCanvasElement) {
    super(canvas, 11.64, 12.2, 0.77);
    const grass = ground();
    for (const { x, z, r } of isles)
      for (let j = 0; j < 74; j++) {
        const a = (j * 6.283) / 74,
          s = r + 1.04 + 0.19 * Math.sin(j * 3.6);
        this.edge.box(
          j % 2 ? 0xbbffff : 0x6aedf3,
          x + Math.cos(a) * s,
          -1.79,
          z + Math.sin(a) * s,
          0.24,
          0.06,
          0.3 + 0.25 * Math.sin(a * 8),
          0,
          -a,
        );
      }
    this.shore = this.edge.mesh();
    this.sun = this.scene.children.find(
      (o) => o instanceof T.DirectionalLight,
    ) as T.DirectionalLight;
    this.sky = this.scene.children.find(
      (o) => o instanceof T.HemisphereLight,
    ) as T.HemisphereLight;
    this.fx.frustumCulled = false;
    this.camp.position.set(0, 1.33, -1);
    this.waves.uniforms.dusk = { value: 0 };
    this.foam.visible = false;
    this.waves.fragmentShader = `varying vec3 p;
 uniform float clock;
 uniform float dusk;
 void main(){
 vec2 uv=p.xz;
 float wave=sin(.73*uv.x+.83*uv.y+clock*.78)+cos(.76*uv.x-.42*uv.y+clock*.5);
 float coast=min(length(uv),min(length(uv-vec2(12.,0.)),length(uv-vec2(12.,-11.))));
 vec3 c=mix(vec3(.02,.29,.62),vec3(.04,.75,.61),smoothstep(-12.,-5.,-coast+wave*.65));
 float glint=smoothstep(1.57,1.98,sin(uv.y*5.7+wave+clock)+sin(uv.x*1.8+wave+clock));
 gl_FragColor=vec4((c+glint*.14)*mix(vec3(1.),vec3(.19,.21,.45),dusk),1.);
 #include <colorspace_fragment>
 }`;
    this.scene.add(
      ...this.birds,
      this.shore,
      this.camp,
      this.fx,
      grass,
      this.shade,
      this.shadow,
      ...this.items,
      ...this.built,
      this.hero,
      this.target,
    );
    nodes.forEach((o, i) => this.items[i].position.set(o.x, 0, o.z));
    plans.forEach((o, i) => this.built[i].position.set(o.x, 0, o.z));
  }
  paint(g: Castaway, reduce = false) {
    const t = g.time;
    this.sky.intensity = 1.95 - g.night * 0.47;
    this.sun.intensity = 2.35 - g.night * 1.22;
    this.sun.color.setRGB(
      1 - 0.64 * g.night,
      0.94 - 0.39 * g.night,
      0.77 + 0.23 * g.night,
    );
    this.sky.color.setRGB(0.8 - 0.43 * g.night, 0.94 - 0.41 * g.night, 1);
    this.waves.uniforms.dusk.value = g.night;
    this.shore.position.y = 0.055 * Math.sin(t * 2);
    this.camp.intensity = g.stage ? 4 + g.night * 7 + Math.cos(t * 14) : 0;
    this.birds.forEach((bird, i) => {
      const a = t * 0.61 + 2 * i,
        isle = isles[i];
      bird.position.set(
        isle.x + Math.sin(a) * 5,
        1.8 + Math.sin(t * 2 + i) * 0.44,
        isle.z + Math.cos(a) * 5,
      );
      bird.rotation.y = a + 1.57;
      bird.scale.y = 1 + Math.sin(t * 11) * 0.61;
    });
    this.fx.count = 0;
    if (g.stage && !reduce)
      for (let j = 0; j < 8; j++) {
        const a = j * 1.42,
          b = (t + j * 0.124) % 1;
        this.spark(
          Math.sin(a) * b * 0.44,
          0.6 + 1.33 * b,
          -1 + Math.cos(a) * 0.29,
          j % 2 ? 0xffdc63 : 0xff5346,
          1 - b,
        );
      }
    const burst = this.burst;
    const u = burst ? Math.min(1, (t - burst.time) / 0.66) : 1;
    if (burst && u < 1 && !reduce) {
      for (let j = 0; j < 14; j++) {
        const a = j * 0.45,
          o = burst.target;
        this.spark(
          o.x + Math.sin(a) * u,
          0.35 + Math.sin(u * 3.14) * (1.4 + j * 0.046),
          o.z + Math.cos(a) * u,
          j % 2 ? 0xfff9be : 0xffb742,
          1.42 * (1 - u),
        );
      }
    }
    if (g.focus)
      this.spark(
        g.focus.x,
        0.7,
        g.focus.z,
        g.bite ? 0xffef54 : 0xffffff,
        g.bite ? 2.4 : 1,
      );
    this.fx.instanceMatrix.needsUpdate = true;
    if (this.fx.instanceColor) this.fx.instanceColor.needsUpdate = true;
    this.shade.count = 0;
    this.shade.frustumCulled = false;
    this.items.forEach((o, i) => {
      const node = nodes[i];
      o.visible =
        g.wait[i] <= 0 && !(node.kind === 5 && g.secrets & (1 << node.region));
      if (!o.visible) return;
      if (!node.kind) {
        o.rotation.z = 0.071 * Math.sin(g.time * 1.6 + i * 2);
        o.scale.setScalar(
          node.z > g.z && dist(node, g) < 2.1 && Math.abs(node.x - g.x) < 1
            ? 0.42
            : 1,
        );
      }
      if (node.kind === 3) o.position.y = 0.12 * Math.sin(g.time * 4);
      if (node.kind !== 5)
        this.shade.setMatrixAt(
          this.shade.count++,
          this.transform.matrix
            .makeScale(node.kind === 0 ? 2 : 1.48, 1, 1.15)
            .setPosition(node.x - 0.22, 0.032, node.z + 0.17),
        );
    });
    this.shade.instanceMatrix.needsUpdate = true;
    this.built.forEach((o, i) => {
      o.visible = i < g.stage;
      o.material.transparent = true;
      o.material.opacity =
        (i === 0 || i === 1 || i === 3 || i === 4 || i === 6) && dist(plans[i], g) < 1.4
          ? 0.34
          : 1;
      if (o.visible && burst?.kind === "build" && burst.n === i && !reduce) {
        const v = 1 - (1 - u) ** 3;
        o.scale.setScalar(v + 0.16 * Math.sin(u * 3.14));
      }
    });
    this.hero.scale.setScalar(1.12);
    this.hero.rotation.x = reduce
      ? 0
      : Math.max(0, g.busy) * Math.sin(t * 17) * 0.66;
    this.hero.rotation.z = g.focus ? -0.21 : Math.sin(g.walk) * 0.082;
    this.target.scale.setScalar(reduce ? 1 : 1 + 0.084 * Math.cos(t * 5));
    this.hero.position.set(g.x, Math.abs(Math.sin(g.walk)) * 0.105, g.z);
    this.hero.rotation.y = g.angle;
    this.shadow.position.set(g.x, 0.044, g.z);
    const target = g.goal;
    this.target.visible = !!target;
    if (target) this.target.position.set(target.x, 0.078, target.z);
    this.camera.position.x = g.x;
    this.camera.position.z = 35 * Math.cos(this.tilt) + g.z;
    this.draw(g.time);
  }
}
