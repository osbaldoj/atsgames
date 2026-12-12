// World-space swells have opposing phases so highlights do not repeat in diagonal rows.
export const lagoon = `varying vec3 p;uniform float clock;
float hash(vec2 x){return fract(sin(dot(x,vec2(98.3,372.4)))*13842.912);}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
void main(){
 vec2 uv=p.xz;
 float a=noise(uv*.34+vec2(.04,-.16)*clock);
 float b=noise(uv*vec2(1.2,3.8)+vec2(clock*.25,a+clock*.31));
 float surf=sin(length(uv)*5.-clock*2.+a*4.);
 vec3 hue=mix(vec3(.012,.117,.335),vec3(.012,.725,.61),smoothstep(-20.,-5.,-length(uv)+a*1.8));
 float edge=1.-smoothstep(6.2,10.,length(uv));
 gl_FragColor=vec4(hue*(.87+a*.23)+.24*smoothstep(.72,.99,b)+edge*smoothstep(.85,1.,surf)*.12,1.);
 #include <colorspace_fragment>
}`;
import * as T from "three";
export function lantern() {
  const sweep = new T.Mesh(
    new T.ConeGeometry(1.14, 7, 16, 1, true)
      .translate(0, -3.5, 0)
      .rotateZ(Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0xffef85,
      depthWrite: false,
      transparent: true,
      opacity: 0.16,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  );
  sweep.position.set(4.4, 3.95, -1);
  return sweep;
}
