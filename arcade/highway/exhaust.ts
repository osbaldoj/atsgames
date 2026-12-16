import * as T from "three";
import { bodies } from "./body";
import { tint, type Design } from "./custom";

const field = `
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float noiseAt(vec2 p){
 vec2 f=fract(p),i=floor(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
`;
// A ribbon aligned to each pipe turns about the exhaust axis to face the
// camera. Its footprint is a separate pass on the ground, never a cone.
export class Exhaust extends T.Group {
  private state = {
    time: { value: 0 },
    power: { value: 0 },
    fuel: { value: new T.Color() },
  };
  private age = 0;
  constructor() {
    super();
    const ribbon = new T.ShaderMaterial({
      uniforms: this.state,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 st;varying float seed;uniform float power;
 void main(){
  vec3 axis=normalize(modelViewMatrix[2].xyz);
  vec3 o=modelViewMatrix[3].xyz;
  vec3 right=normalize(cross(axis,o)+vec3(.0001,0.,0.));
  st=vec2(uv.x*2.-1.,uv.y);
  seed=modelMatrix[3].x;
  gl_Position=projectionMatrix*vec4(o+right*st.x*(.26+.22*st.y)+axis*st.y*(.31+1.85*power),1.);
 }`,
      fragmentShader: `varying vec2 st;varying float seed;uniform float time,power;uniform vec3 fuel;
 ${field}
 void main(){
  float y=st.y, t=time*4.8+seed;
  vec2 p=vec2(st.x*4.,y*5.-t);
  float curl=noiseAt(p*.64)-.5;
  float x=abs(st.x+curl*y*.58);
  float n=.69*noiseAt(p+curl)+.31*noiseAt(p*2.64);
  float jet=(.39+.17*sin(3.14*y))*(1.-y)+(.16+.55*y)*(n-.42)+.055*sin(y*33.-t*3.);
  float strand=noiseAt(vec2(st.x*11.,y*4.-t*1.5));
  jet+=.21*(strand-.5)*smoothstep(.03,.58,y);
  float edge=(1.-smoothstep(jet-.094,jet+.055,x))*(1.-smoothstep(.59,1.,y+.17*(1.-n)));
  float core=(1.-smoothstep(.0,.38,x+.41*y+.09*(strand-.5)))*(1.-y);
  float glow=exp(-x*x*5.-y*3.);
  vec3 color=mix(fuel,vec3(1.,.83,.58),core);
  color=mix(color,vec3(1.),smoothstep(.12,.45,core));
  float ember=step(.9,noiseAt(vec2(st.x*15.,y*9.-t*2.)))*sin(y*3.14);
  gl_FragColor=vec4(color,power*min(1.,edge+.4*glow+ember));
  #include <colorspace_fragment>
 }`,
    });
    ribbon.forceSinglePass = true;
    const spill = new T.ShaderMaterial({
      uniforms: this.state,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;uniform vec3 fuel;uniform float power;
 void main(){vec2 p=st-vec2(.5,.67);gl_FragColor=vec4(fuel,.48*power*exp(-dot(p,p)*21.));
 #include <colorspace_fragment>
 }`,
    });
    for (const s of [-1, 1]) {
      const flame = new T.Mesh(new T.PlaneGeometry(), ribbon),
        glow = new T.Mesh(new T.PlaneGeometry(1.27, 3.55), spill);
      flame.frustumCulled = false;
      flame.position.x = glow.position.x = s * 0.62;
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.033;
      this.add(flame, glow);
    }
    this.visible = false;
  }
  setDesign(car: number, d: Design) {
    this.state.fuel.value.setHex(tint(d, "flame"));
    this.children.forEach((m, i) => {
      m.position.z = bodies[car].length + (i % 2 ? 0.99 : 0.127);
      if (i % 2 === 0) m.position.y = car === 2 ? 0.579 : 0.324;
    });
  }
  step(dt: number, amount: number, reduced: boolean) {
    if (!reduced) this.age += dt;
    this.state.time.value = this.age;
    const u = this.state.power;
    u.value +=
      (amount - u.value) *
      (reduced ? 1 : 1 - Math.exp(-dt * (amount > u.value ? 34 : 12)));
    this.visible = u.value > 0.025;
  }
}

export function sprite(smoke: boolean) {
  const mat = new T.PointsMaterial({
    size: smoke ? 0.61 : 0.29,
    color: smoke ? 0xffffff : 0xffbe52,
    transparent: true,
    depthWrite: false,
    blending: smoke ? T.NormalBlending : T.AdditiveBlending,
  });
  mat.customProgramCacheKey = () => (smoke ? "dust" : "flecks");
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader =
      field +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        smoke
          ? `
 vec2 p=gl_PointCoord-.5;
 float billow=noiseAt(p*5.+gl_FragCoord.xy*.017);
 diffuseColor.a*=.45*(1.-smoothstep(.06,.49,length(p)+.13*billow));
 `
          : `
 vec2 p=gl_PointCoord-.5;
 p.x+=p.y*.64;
 diffuseColor.a*=1.-smoothstep(.04,.43,length(p*vec2(3.1,1.)));
 diffuseColor.rgb+=vec3(.65)*max(0.,1.-length(p)*8.);
 `,
      );
  };
  return new T.Points(new T.BufferGeometry(), mat);
}
