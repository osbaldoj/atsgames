import { lunarSky, colony } from "./sky";
import { plasma } from "./view";
import { dot, ring, halo, tau } from "../quick/art";
import { W, H } from "../quick/model";
import { rules } from "./balance";

export function cover() {
  const canvas = document.createElement("canvas");
  canvas.width = 1440;
  canvas.height = 600;
  const c = canvas.getContext("2d")!,
    sky = lunarSky();
  c.scale(2, 2);
  c.translate(W, -85);
  c.drawImage(sky, 0, 0, W, H);
  c.save();
  c.scale(-1, 1);
  c.drawImage(sky, 0, 0, W, H);
  c.restore();
  const shade = c.createLinearGradient(-360, 0, 50, 0);
  shade.addColorStop(0, "#050921de");
  shade.addColorStop(1, "#0e153b00");
  c.fillStyle = shade;
  c.fillRect(-360, 0, 410, H);
  for (let i = 0; i < rules.cities; i++) {
    c.save();
    c.translate(-22 + 136 * i, 370);
    c.scale(1.4, 1.4);
    c.translate(0, -370);
    colony(c, 0, i, rules.health, 0);
    c.restore();
  }
  const x = 74,
    y = 245,
    r = 75;
  halo(c, x, y, 120, "#50ffda7a");
  dot(c, x, y, r, "#44ffdf33");
  ring(c, x, y, r, "#64ffe1", 4);
  ring(c, x, y, r - 10, "#bdfff6ba", 2);
  for (let j = 0; j < 8; j++)
    dot(
      c,
      x + r * Math.cos((j * tau) / 8),
      y + r * Math.sin((j * tau) / 8),
      4,
      "#efffff",
    );
  for (const [u, v, vx, scale, kind] of [
    [-53, 153, 37, 1.5, "plasma"],
    [48, 158, -41, 2.1, "plasma"],
    [129, 181, -34, 1.35, "plasma"],
    [186, 127, -20, 1.5, "twin"],
    [224, 252, 26, 1.8, "plasma"],
    [-128, 233, 49, 1.4, "plasma"],
  ] as const) {
    c.save();
    c.translate(u, v);
    c.scale(scale, scale);
    plasma(c, { x: 0, y: 0, vx, vy: 100, kind, city: 0 }, false);
    c.restore();
  }
  return canvas.toDataURL("image/webp", 0.93);
}
