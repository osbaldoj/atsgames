import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import { Round, W, H, type Touch } from "../quick/model";
import {
  line,
  label,
  colors,
  jewel,
  halo,
  ring,
  ship,
  type Pen,
} from "../quick/art";
export async function create(ctx: GameContext) {
  return mount(ctx, new Play(ctx.seed, ctx.t, colors[4]));
}
export class Play extends Round {
  planets = [
    { x: 90, y: 307, r: 28 },
    { x: 248, y: 168, r: 31 },
    { x: 87, y: 35, r: 23 },
  ];
  angle = -0.72;
  x = 90;
  y = 307;
  flying = false;
  vx = 0;
  vy = 0;
  combo = 0;
  drift = 0;
  controls: [string, string][] = [["boost", this.t("Launch", "Saltar")]];
  status = "0 ◆";
  hint = this.t(
    "Tap when the dotted line points at the next planet.",
    "Toca cuando la línea apunte al siguiente planeta.",
  );
  key(a: string) {
    if (this.flying || !["boost", "ok", "up"].includes(a)) return;
    this.active = true;
    this.flying = true;
    this.vx = 320 * Math.cos(this.angle);
    this.vy = 320 * Math.sin(this.angle);
    this.sound(540);
  }
  pointer(type: Touch) {
    if (type === "start") this.key("boost");
  }
  step(dt: number) {
    if (!this.flying) {
      if (this.drift > 0) {
        const d = Math.min(this.drift, dt * 310);
        for (const p of this.planets) p.y += d;
        this.drift -= d;
      }
      const p = this.planets[0];
      this.angle += dt * Math.min(3.7, 1.55 + this.combo * 0.12);
      this.x = p.x + (p.r + 17) * Math.cos(this.angle);
      this.y = p.y + (p.r + 17) * Math.sin(this.angle);
    } else {
      this.x += dt * this.vx;
      this.y += dt * this.vy;
      const p = this.planets[1];
      if (Math.hypot(this.x - p.x, this.y - p.y) <= p.r + 16) {
        this.flying = false;
        this.angle = Math.atan2(this.y - p.y, this.x - p.x);
        this.hit(50 + 5 * this.combo++, p.x, p.y);
        this.status = this.combo + " ◆";
        this.planets.shift();
        const prev = this.planets[1];
        this.drift = 307 - p.y;
        this.planets.push({
          x: prev.x > 180 ? 62 + this.pick(72) : 228 + this.pick(68),
          y: prev.y - 125 - this.pick(40),
          r: 17 + this.pick(15),
        });
      } else if (this.x < 0 || this.x > W || this.y < 0 || this.y > H)
        this.end();
    }
  }
  paint(c: Pen) {
    this.planets.forEach(({ x, y, r }, i) => {
      const hue = colors[(this.combo + i + 4) % 7];
      halo(c, x, y, r * 2, hue + "66");
      ring(c, x, y, r + 17, i === 1 ? "#fff" : "#ffffff50");
      jewel(c, x, y, r, hue);
      c.beginPath();
      c.ellipse(x, y, r * 1.5, r * 0.24, -0.33, 0, Math.PI);
      c.strokeStyle = hue;
      c.lineWidth = 4;
      c.stroke();
      if (i === 1) label(c, x, y, "◆", 19, "#141833");
    });
    if (!this.flying) {
      c.setLineDash([3, 7]);
      line(
        c,
        this.x,
        this.y,
        this.x + 220 * Math.cos(this.angle),
        this.y + 220 * Math.sin(this.angle),
        "#ffffffbb",
      );
      c.setLineDash([]);
    }
    ship(c, this.x, this.y, this.angle + Math.PI / 2, 0.75);
  }
  snapshot() {
    return {
      x: this.x,
      y: this.y,
      angle: this.angle,
      planets: this.planets,
      flying: this.flying,
    };
  }
}
