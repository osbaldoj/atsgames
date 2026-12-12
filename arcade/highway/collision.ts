import * as T from "three";
import type { Race } from "./sim";
/** Thin floor footprints use Rapier's live line vertices, including yaw. */
export function footprints(scene: T.Scene) {
  const geometry = new T.BufferGeometry();
  const lines = new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({ color: 0x28ff66, depthTest: false }),
  );
  lines.renderOrder = 999;
  lines.frustumCulled = false;
  scene.add(lines);
  let capacity = 0;
  return {
    draw(r: Race) {
      const data = r.world.debugRender().vertices;
      if (data.length > capacity) {
        geometry.dispose();
        capacity = data.length * 2;
        geometry.setAttribute(
          "position",
          new T.BufferAttribute(new Float32Array(capacity), 3),
        );
      }
      const attr = geometry.getAttribute("position");
      for (let i = 0; i < data.length; i += 2)
        attr.setXYZ(i / 2, data[i], 0.11, r.distance - data[i + 1]);
      attr.needsUpdate = true;
      geometry.setDrawRange(0, data.length / 2);
    },
    destroy() {
      scene.remove(lines);
      lines.material.dispose();
      geometry.dispose();
    },
  };
}
