import * as T from "three";
import type { Model } from "../kit/scene";
// The same virtual strip lights follow the surface in the bay and on the
// highway. A procedural reflection avoids rendering six cube-map views.
export function lacquer(model: Model, finish: number, glass = false) {
  const source = model.mesh();
  source.material.dispose();
  const paint = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: glass ? 130 : [69, 8, 105, 40][finish],
    specular: glass
      ? 0x647895
      : [0x4d4d54, 0x131321, 0xaebdd0, 0xb38ccb][finish],
  });
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.uCoat = {
      value: glass ? 0.85 : [0.46, 0.06, 0.78, 0.58][finish],
    };
    shader.uniforms.uWindow = { value: glass ? 1 : 0 };
    shader.uniforms.uPearl = { value: finish === 3 && !glass ? 1 : 0 };
    shader.fragmentShader =
      "uniform float uCoat,uWindow,uPearl;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec3 eye=normalize(vViewPosition);
 vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
 float edge=pow(1.-max(dot(eye,normal),0.),3.);
 float sky=smoothstep(-.3,.94,ray.y);
 vec3 env=mix(vec3(.021,.025,.044),vec3(.18,.32,.56),sky);
 float band=abs(ray.y-.27+.16*ray.z);
 float soft=1.-smoothstep(.018,.14,band);
 float rail=1.-smoothstep(.01,.085,abs(ray.y-.51+.17*ray.x));
 float strip=1.-smoothstep(.01,.06,abs(ray.z+.36*ray.y+.32));
 float shine=pow(max(0.,dot(ray,normalize(vec3(.37,.5,.84)))),30.);
 env+=vec3(.69,.83,1.)*(soft*.58+rail*.3+strip*.57+shine);
 env+=vec3(1.,.28,.094)*pow(max(0.,dot(ray,normalize(vec3(-.72,.12,-.68)))),12.);
 float panel=abs(fract((ray.z+ray.x*.2)*2.4)-.47);
 env+=vec3(.24,.42,.69)*uWindow*(1.-smoothstep(.07,.15,panel))*.41;
 vec3 film=env*mix(.21+.13*uWindow,1.,edge)*uCoat;
 outgoingLight=outgoingLight*(.94-.74*uWindow)+film+edge*.12;
 outgoingLight+=uPearl*vec3(.21,.07,.3)*(.5+.5*sin(eye.y*8.+ray.y*6.));
 #include <opaque_fragment>
 `,
      );
  };
  return new T.Mesh(source.geometry, paint);
}
export function contactShadow(width: number, length: number) {
  const shadow = new T.Mesh(
    new T.PlaneGeometry(width * 2.94, length * 2.7),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;void main(){
 vec2 p=st*st;p*=p;
 float d=pow(dot(p,vec2(1.)),.25);
 gl_FragColor=vec4(.009,.01,.052,.86*(1.-smoothstep(.47,.99,d)));
 }`,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.017;
  shadow.renderOrder = -1;
  return shadow;
}
