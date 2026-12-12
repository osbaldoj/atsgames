import * as T from "three";
import { Model } from "../kit/scene";
import { random, ships } from "./sim";
const blue = 0x253c65,
  white = 0xfff3d5,
  cyan = 0x52edff;
export function nebula() {
  return new T.Mesh(
    new T.PlaneGeometry(150, 150).rotateX(-Math.PI / 2).translate(0, -12, 0),
    new T.ShaderMaterial({
      uniforms: { sector: { value: 0 } },
      vertexShader:
        "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 p;uniform float sector;
 float hash(vec2 p){return fract(sin(dot(p,vec2(123.3,512.7)))*17382.713);}
 float haze(vec2 pt){
 vec2 uv=fract(pt),q=floor(pt);uv=uv*uv*(3.-2.*uv);
 return mix(mix(hash(q),hash(q+vec2(1.,0.)),uv.x),mix(hash(q+vec2(0.,1.)),hash(q+1.),uv.x),uv.y);}
 void main(){
 vec2 xz=p.xz*.083;
 float a=0.,w=.55;
 for(int i=0;i<6;i++){a+=w*haze(xz);w*=.5;xz=mat2(1.7,.96,-.96,1.7)*xz+3.7;}
 float g=exp(-abs(.069*p.x+.085*p.z+.44+a*1.6));
 vec3 tone=sector<.5?vec3(.026,.098,.29):sector<1.5?vec3(.33,.065,.026):vec3(.19,.032,.29);
 vec3 col=vec3(.003,.004,.027)+tone*a*a*1.6*g+vec3(.28,.015,.145)*pow(1.-a,3.)*g;
 vec2 grid=p.xz*2.;float spark=hash(floor(grid));
 if(spark>.923)col+=vec3(.44,.71,1.)*max(0.,1.-length(fract(grid)-.5)*9.)*spark;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
}
export function mothership() {
  const m = new Model();
  m.cylinder(blue, 0, -0.73, 0, 2.19, 1.95, 0.52, 16);
  m.cylinder(cyan, 0, -0.45, 0, 2.08, 2.08, 0.085, 16);
  m.cylinder(0x162239, 0, -0.34, 0, 1.85, 1.86, 0.2, 16);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const radial = (r: number) => [Math.sin(a) * r, Math.cos(a) * r];
    const [x, z] = radial(1.9);
    m.box(i % 4 === 0 ? 0xff8b25 : white, x, -0.22, z, 0.64, 0.34, 0.45, 0, a);
    m.box(blue, x, -0.038, z, 0.33, 0.05, 0.23, 0, a);
    if (i % 4 === 0) {
      const [u, v] = radial(2.32);
      m.box(blue, u, -0.44, v, 0.79, 0.71, 0.72, 0, a);
      m.box(cyan, u, -0.06, v, 0.58, 0.1, 0.41, 0, a);
    }
  }
  for (const side of [-1, 1]) {
    m.box(0x697799, side * 2.82, -0.76, 0, 1.3, 0.14, 0.23);
    for (let j = 0; j < 4; j++)
      m.box(0x347bc0, side * 3.25, -0.63, (j - 1.5) * 0.56, 0.96, 0.1, 0.48);
    m.box(white, side * 3.25, -0.54, 0, 0.044, 0.08, 2.17);
  }
  return m.mesh();
}
export function craft(n: number) {
  const m = new Model(),
    paint = ships[n].color;
  m.box(blue, 0, 0.03, 0.02, 0.57, 0.37, 1.57);
  m.cylinder(white, 0, 0.14, -0.38, 0.075, 0.46, 1.35, 6, 0, -Math.PI / 2);
  m.rock(0x43cde5, 0, 0.44, -0.18, 0.29, 0.19, 0.49);
  m.box(paint, 0, 0.36, 0.47, 0.53, 0.21, 0.58);
  for (const side of [-1, 1]) {
    m.box(white, side * 0.41, 0.1, 0.24, 0.32, 0.2, 0.86, 0, -side * 0.48);
    m.box(
      paint,
      side * 0.68,
      0.08,
      0.44,
      0.32,
      0.34,
      n === 1 ? 1.34 : 0.91,
      0,
      -side * 0.32,
    );
    m.box(blue, side * 0.66, 0.27, 0.49, 0.12, 0.06, 0.42, 0, -side * 0.32);
    m.cylinder(
      blue,
      side * 0.29,
      0.02,
      0.78,
      0.184,
      0.22,
      0.42,
      8,
      0,
      Math.PI / 2,
    );
    m.cylinder(
      cyan,
      side * 0.29,
      0.02,
      0.99,
      0.15,
      0.16,
      0.12,
      8,
      0,
      Math.PI / 2,
    );
    if (n === 1) m.box(0xff9821, side * 0.87, 0.2, 0.2, 0.36, 0.29, 0.79);
    if (n === 2)
      m.box(cyan, side * 0.87, 0.15, -0.32, 0.18, 0.24, 1.32, 0, side * 0.24);
  }
  return m.mesh();
}
export function crystal(seed: number, color: number, kind = 0) {
  const m = new Model(),
    rng = random(seed * 1979);
  m.rock(
    [0x424c7e, 0x895139, 0x472558, 0x196c75][kind],
    0,
    0,
    0,
    0.85 + 0.29 * rng(),
    0.64 + 0.29 * rng(),
    0.79 + 0.25 * rng(),
  );
  for (let j = 0; j < 6; j++) {
    const a = j * 1.04;
    m.rock(
      [0x292744, 0x8b7390, 0x66577b][j % 3],
      Math.cos(a) * 0.7,
      0.21,
      Math.sin(a) * 0.63,
      0.28 + rng() * 0.28,
      0.34 + rng() * 0.28,
      0.38,
    );
  }
  if (kind === 1) {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      m.add(
        new T.IcosahedronGeometry(0.36 + rng() * 0.15),
        i % 2 ? color : 0xffda72,
        Math.sin(a) * 0.51,
        0.64 + rng() * 0.42,
        Math.cos(a) * 0.45,
        0.24,
        a,
      );
    }
    m.rock(0xffe598, 0, 1.12, 0, 0.38, 0.36, 0.37);
    return m.mesh();
  }
  if (kind === 2 || kind === 3) {
    m.add(
      new T.OctahedronGeometry(0.68).scale(0.87, 1.6, 0.87),
      color,
      0,
      1.38,
      0,
      -0.28,
    );
    m.add(
      new T.TorusGeometry(0.93, 0.059, 5, 14),
      kind === 3 ? 0xffd042 : 0xff7bca,
      0,
      1.29,
      0,
      1.31,
      0.72,
    );
    return m.mesh();
  }
  for (let i = -1; i <= 1; i++) {
    const h = i === 0 ? 1.34 : 0.68 + rng() * 0.43;
    const stone = new T.CylinderGeometry(0.19, 0.24, h, 5).translate(
      0,
      h / 2,
      0,
    );
    const top = new T.CylinderGeometry(0.01, 0.19, 0.42, 5).translate(
      0,
      h + 0.21,
      0,
    );
    m.add(stone, color, i * 0.34, 0.63, -0.18, -0.62, 0, -i * 0.45);
    m.add(top, 0xf6ffe7, i * 0.34, 0.63, -0.18, -0.62, 0, -i * 0.45);
  }
  return m.mesh();
}
export function hazard() {
  const m = new Model();
  m.rock(0x821336, 0, 0, 0, 0.71, 0.68, 0.71);
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    m.add(
      new T.ConeGeometry(0.22, 0.77, 5)
        .rotateX(Math.PI / 2)
        .translate(0, 0, 0.8),
      0xf02d38,
      0,
      0.12,
      0,
      0,
      a,
    );
  }
  m.cylinder(0xff782c, 0, 0.61, 0, 0.45, 0.56, 0.28);
  m.cylinder(0xffdfb6, 0, 0.77, 0, 0.24, 0.26, 0.09);
  return m.mesh();
}
