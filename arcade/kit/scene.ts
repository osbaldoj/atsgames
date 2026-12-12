import * as T from "three";
export const ink = 0x15162a;
// Bake static parts once into one flat-shaded vertex-colored mesh.
export class Model {
  coords: number[] = [];
  colors: number[] = [];
  add(
    geo: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const color = new T.Color(c),
      pos = geo.getAttribute("position");
    const m = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(rx, ry, rz, "YXZ"))
      .setPosition(x, y, z);
    const p = new T.Vector3();
    for (let i = 0, n = geo.index?.count ?? pos.count; i < n; i++) {
      p.fromBufferAttribute(
        pos,
        geo.index ? geo.index.getX(i) : i,
      ).applyMatrix4(m);
      this.coords.push(p.x, p.y, p.z);
      this.colors.push(color.r, color.g, color.b);
    }
    geo.dispose();
  }
  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    this.add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
  }
  cylinder(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    b: number,
    h: number,
    n = 8,
    rz = 0,
    rx = 0,
  ) {
    this.add(new T.CylinderGeometry(r, b, h, n), c, x, y, z, rx, 0, rz);
  }
  rock(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    this.add(new T.DodecahedronGeometry(1).scale(w, h, d), c, x, y, z, 0, x, 0);
  }
  mesh() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.coords, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    g.computeVertexNormals();
    return new T.Mesh(
      g,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
  }
}
export function dispose(root: T.Object3D) {
  const resources = new Set<T.Material | T.BufferGeometry | T.Texture>();
  root.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Sprite) {
      resources.add(o.geometry);
      for (const mat of [o.material].flat()) {
        resources.add(mat);
        if (mat.map) resources.add(mat.map);
      }
    }
  });
  resources.forEach((item) => item.dispose());
}
export function light(scene: T.Scene, sky: number, sun: number) {
  scene.add(new T.HemisphereLight(sky, 0xffac91, 1.7));
  const key = new T.DirectionalLight(sun, 2.15);
  key.position.set(6, 9, -5);
  scene.add(key);
}
export function resize(
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  quality: number,
) {
  const { clientWidth: w, clientHeight: h } = renderer.domElement;
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, quality, Math.sqrt(2800000 / (w * h))),
  );
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
