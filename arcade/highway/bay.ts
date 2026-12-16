import * as T from "three";
import { Model } from "../kit/scene";

// Bake the pit mural and the falloff from the light bars once. No per-frame
// shadow maps or additional lights for workshop props.
function surface(
  w: number,
  h: number,
  paint: (g: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function mural(warm: boolean) {
  return surface(1536, 576, (g) => {
    const accent = warm ? "#ff682e" : "#48f8fc",
      shadow = warm ? "#8e302b" : "#15527b";
    const bg = g.createLinearGradient(0, 50, 0, 575);
    ["#0c0e1b", "#242846", "#192036", "#070916"].forEach((c, i) =>
      bg.addColorStop(i / 3, c),
    );
    g.fillStyle = bg;
    g.fillRect(0, 0, 1536, 576);
    g.fillStyle = "#080b18";
    g.fillRect(372, 121, 792, 455);
    g.fillStyle = "#191d2e";
    g.fillRect(388, 142, 760, 428);
    for (let i = 0; i < 28; i++) {
      g.fillStyle = "#070913";
      g.fillRect(388, 145 + i * 15, 760, 2);
      g.fillStyle = "#ffffff0c";
      g.fillRect(388, 148 + i * 15, 760, 2);
    }
    for (const x of [222, 1314]) {
      const bloom = g.createRadialGradient(x, 360, 0, x, 360, 320);
      bloom.addColorStop(0, shadow);
      bloom.addColorStop(1, shadow + "00");
      g.fillStyle = bloom;
      g.fillRect(x - 310, 0, 620, 576);
      g.fillStyle = "#151623";
      g.fillRect(x - 78, 188, 156, 301);
      g.save();
      g.translate(x, 350);
      g.transform(1, 0, -0.24, 1, 0, 0);
      g.fillStyle = accent;
      g.font = "900 126px Race, sans-serif";
      g.textAlign = "center";
      g.fillText(warm ? "01" : "02", 0, 34, 145);
      g.restore();
    }
    g.save();
    g.translate(768, 353);
    g.transform(1, 0, -0.22, 1, 0, 0);
    g.textAlign = "center";
    g.fillStyle = "#080c17";
    g.font = "900 165px Race, sans-serif";
    g.fillText(warm ? "OUTLAWS" : "HIGHWAY", 7, 56, 560);
    g.fillStyle = warm ? "#ff9a46" : "#b0efff";
    g.fillText(warm ? "OUTLAWS" : "HIGHWAY", 0, 48, 560);
    g.fillStyle = accent;
    for (const i of [-1, 1])
      for (let j = 0; j < 3; j++)
        g.fillRect(i * (291 + j * 17) - 6, -65, 12, 111);
    g.font = "bold 21px sans-serif";
    g.fillText(warm ? "M O T O R   W O R K S" : "S P E E D   S H O P", 0, 84);
    for (const x of [-262, 165]) g.fillRect(x, 74, 97, 3);
    g.restore();
    for (const x of [115, 341, 1195, 1421]) {
      g.save();
      g.translate(x, 360);
      g.rotate(x < 768 ? 0.21 : -0.21);
      g.fillStyle = accent;
      g.shadowColor = accent;
      g.shadowBlur = 38;
      for (let i = 0; i < 3; i++) g.fillRect(-4, -155, 8, 310);
      g.fillStyle = "#eeffff";
      g.fillRect(-2, -153, 4, 306);
      g.restore();
    }
    g.fillStyle = accent;
    g.shadowBlur = 18;
    g.shadowColor = accent;
    for (const y of [124, 535]) g.fillRect(394, y, 748, 4);
    g.shadowBlur = 0;
    for (let j = 0; j < 10000; j++) {
      g.fillStyle = j % 2 ? "#FFFFFF09" : "#00000013";
      g.fillRect((j * 129.857) % 1536, (j * j * 1.566) % 576, 2, 2);
    }
  });
}
function turntable() {
  const floor = surface(1024, 1024, (g) => {
    const gradient = g.createRadialGradient(512, 512, 0, 512, 512, 514);
    gradient.addColorStop(0, "#101220");
    gradient.addColorStop(0.66, "#353c54");
    gradient.addColorStop(0.9, "#222639");
    gradient.addColorStop(1, "#080b16");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 31000; i++) {
      g.fillStyle = i % 2 ? "#00000012" : "#ffffff0c";
      g.fillRect((i * 17.32) % 1024, (i * i * 0.563) % 1024, 2, 1);
    }
    g.translate(512, 512);
    for (let j = 0; j < 4; j++) {
      g.rotate(Math.PI / 2);
      const tint = j % 2 ? "#ff752e" : "#69edff";
      g.shadowColor = tint;
      g.shadowBlur = 26;
      for (const [r, w, f] of [
        [499, 5, 0.96],
        [469, 1, 0.99],
        [445, 2, 0.93],
      ]) {
        g.strokeStyle = tint;
        g.lineWidth = w;
        g.beginPath();
        g.arc(0, 0, r, 0.02, (f * Math.PI) / 2);
        g.stroke();
      }
      g.shadowBlur = 0;
      for (let i = 0; i < 48; i++) {
        g.rotate(Math.PI / 96);
        g.fillStyle = i % 6 ? "#97a0bb" : "#ffffff";
        g.fillRect(-1, 470, i % 6 ? 2 : 4, i % 6 ? 9 : 19);
      }
      g.rotate(-Math.PI / 2);
      g.fillStyle = "#93a1bd";
      g.font = "bold 21px sans-serif";
      g.textAlign = "center";
      g.fillText("ATS  /  MOTORSPORT", 0, -405);
    }
  });
  const disk = new T.Mesh(
    new T.CircleGeometry(3.55, 96),
    new T.MeshBasicMaterial({
      map: floor,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
  );
  disk.rotation.x = -Math.PI / 2;
  disk.renderOrder = -2;
  return disk;
}
function cabinet(m: Model, x: number) {
  for (const i of [-1, 1])
    m.cylinder(
      0x0a0a16,
      x + i * 0.58,
      0.1,
      -6.51,
      0.1,
      0.1,
      0.13,
      12,
      0,
      Math.PI / 2,
    );
  m.box(0x181b28, x, 0.603, -6.82, 1.56, 0.95, 0.65);
  for (let i = 0; i < 6; i++) {
    m.box(0xb33424, x, 0.24 + i * 0.141, -6.47, 1.48, 0.119, 0.078);
    m.box(0x5f687b, x, 0.279 + i * 0.141, -6.421, 1.32, 0.015, 0.032);
  }
  m.box(0x474f63, x, 1.09, -6.82, 1.61, 0.065, 0.71);
  for (let i = 0; i < 4; i++) {
    const at = x - 0.63 + 0.14 * i;
    m.cylinder(
      i % 2 ? 0x8493b5 : 0xea5c2c,
      at,
      1.234,
      -6.63,
      0.053,
      0.053,
      0.223,
    );
    m.cylinder(0x0e0e1d, at, 1.358, -6.63, 0.048, 0.048, 0.044);
  }
  m.box(0x0b0d19, x + 0.35, 1.37, -6.92, 0.65, 0.43, 0.051, -0.13);
  m.box(0x417891, x + 0.35, 1.37, -6.889, 0.59, 0.365, 0.02, -0.13);
  for (let i = 0; i < 4; i++)
    m.box(
      0x9eeaf4,
      x + 0.32,
      1.322 + i * 0.036,
      -6.85,
      0.42 - i * 0.05,
      0.012,
      0.012,
    );
}
export function workshop(scene: T.Scene) {
  const apron = new T.Mesh(
    new T.RingGeometry(3.53, 16, 96),
    new T.MeshPhongMaterial({ color: 0x12172a, shininess: 23 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.019;
  scene.add(apron, turntable());
  const maps = [mural(false), mural(true)];
  for (let j = 0; j < 4; j++) {
    const bank = new T.Group(),
      m = new Model(),
      strip = new Model();
    bank.rotation.y = (j * Math.PI) / 2;
    const wall = new T.Mesh(
      new T.PlaneGeometry(16, 6),
      new T.MeshBasicMaterial({ map: maps[j % 2] }),
    );
    wall.position.set(0, 3, -8);
    bank.add(wall);
    const warm = j % 2,
      tone = warm ? 0xff6f21 : 0x37d7ff;
    for (const s of [-1, 1]) {
      const x = s * 4.12;
      m.box(0x0e1021, x, 2.67, -7.79, 0.29, 5.4, 0.42);
      m.box(0x28314a, x, 2.38, -7.5, 0.18, 4.76, 0.22);
      strip.box(tone, x, 2.73, -7.376, 0.064, 3.76, 0.06);
      m.box(0x080b18, s * 5.4, 4.65, -6.8, 2.9, 0.34, 1.09);
      strip.box(0xb3e9ff, s * 5.4, 4.469, -6.52, 2.79, 0.046, 0.43);
      m.box(0x15172a, s * 5.54, 0.05, -6.53, 3.33, 0.1, 1.43);
      if ((s === 1) === !!warm) cabinet(m, s * 5.31);
      else {
        const x = s * 5.32;
        for (let k = 0; k < 4; k++) {
          const y = 0.24 + k * 0.263;
          m.cylinder(0x0b0d1b, x, y, -6.43, 0.521, 0.521, 0.259, 28);
          for (const d of [-1, 1])
            m.cylinder(
              0x202234,
              x,
              y + 0.097 * d,
              -6.43,
              0.522,
              0.522,
              0.018,
              28,
            );
        }
        m.cylinder(
          0x0b0c17,
          x - s * 0.68,
          0.51,
          -6,
          0.481,
          0.481,
          0.313,
          28,
          0,
          1.34,
        );
        m.cylinder(
          0x596077,
          x - s * 0.68,
          0.56,
          -5.84,
          0.336,
          0.336,
          0.035,
          28,
          0,
          1.34,
        );
        m.cylinder(
          0x151728,
          x - s * 0.68,
          0.565,
          -5.819,
          0.286,
          0.286,
          0.04,
          28,
          0,
          1.34,
        );
      }
      for (let i = 0; i < 9; i++)
        m.box(
          i % 2 ? 0xff8026 : 0x111327,
          s * (3.995 + i * 0.334),
          0.009,
          -4.72,
          0.24,
          0.012,
          0.85,
          0,
          s * 0.64,
        );
      for (let i = 0; i < 3; i++)
        m.box(0x26324b, s * (2 + i * 0.82), 0.006, -6, 0.014, 0.013, 3.77);
    }
    m.box(0x101320, 0, 5.14, -7.49, 15.55, 0.36, 0.49);
    m.box(0x131525, 0, 4.3, -5.5, 6.56, 0.16, 0.52);
    strip.box(0xfff1e6, 0, 4.205, -5.5, 6.3, 0.031, 0.36);
    for (const s of [-1, 1])
      m.box(0x151627, s * 2.86, 5, -5.5, 0.035, 1.5, 0.035);
    const lights = strip.mesh();
    lights.material.emissive.setHex(0x243250);
    bank.add(m.mesh(), lights);
    scene.add(bank);
  }
}
