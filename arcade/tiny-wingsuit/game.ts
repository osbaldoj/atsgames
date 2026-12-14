import { clamp } from "../quick/model";
import { colors, tau, dot, line, halo, ship, type Pen } from "../quick/art";
import { action, field, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  y = 146;
  vy = 0;
  dive = false;
  gates = [
    { x: 270, y: 210 },
    { x: 495, y: 117 },
  ];
  lives = 3;
  status = "♥♥♥";
  controls = this.main("Dive", "Bajar");
  key(a: string) {
    if (!action(a)) return;
    this.play();
    this.dive = !this.dive;
    this.controls[0][1] = this.dive
      ? this.t("Glide", "Planear")
      : this.t("Dive", "Bajar");
    this.sound(this.dive ? 220 : 445);
  }
  step(dt: number) {
    if (!this.active) return;
    this.vy = clamp(this.vy + (this.dive ? 620 : -500) * dt, -173, 198);
    this.y = clamp(this.y + this.vy * dt, 21, 374);
    for (const g of this.gates) g.x -= dt * Math.min(238, 128 + this.time * 3);
    if (this.gates[0].x < 77) {
      const g = this.gates.shift()!;
      if (Math.abs(this.y - g.y) < 42) this.hit(100, 77, this.y);
      else {
        this.hit(0, 77, this.y, colors[5]);
        if (!--this.lives) this.end();
      }
      this.status = "♥".repeat(this.lives);
      this.gates.push({
        x: this.gates[0].x + 234,
        y: clamp(this.gates[0].y + this.pick(239) - 119, 66, 331),
      });
    }
  }
  paint(c: Pen) {
    field(c, "#255998", "#ffcf92");
    halo(c, 271, 84, 73, "#fff2bf");
    dot(c, 271, 84, 31, "#fff9cd");
    for (let j = 0; j < 3; j++) {
      c.fillStyle = ["#9a92ac", "#5e6a8c", "#253f62"][j];
      c.beginPath();
      c.moveTo(0, 408);
      for (let i = 0; i < 9; i++)
        c.lineTo(
          i * 89 - ((this.time * (12 + j * 12)) % 178),
          (i % 2 ? 173 : 277) + 48 * j,
        );
      c.lineTo(360, 408);
      c.fill();
    }
    for (const g of this.gates) {
      c.beginPath();
      c.ellipse(g.x, g.y, 16, 47, 0, 0, tau);
      c.lineWidth = 6;
      c.strokeStyle = "#ffce44";
      c.stroke();
    }
    line(c, 0, this.y - this.vy * 0.12, 76, this.y, "#fff9", 3);
    ship(c, 77, this.y, Math.PI / 2 + this.vy * 0.003, 1.35);
  }
}

export const create = entry(Play, 2, listing.controls);
