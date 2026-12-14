import { random } from "../quick/model";
import { colors, tau, halo, jewel, type Pen } from "../quick/art";
import { action, aim, arrow, stars, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  angle = -0.55;
  speed = 1.53;
  r = 0;
  gap = 0.58;
  status = "01";
  controls = this.main("Release", "Soltar");
  key(a: string) {
    if (action(a) && !this.r) {
      this.play();
      this.r = 1;
      this.sound(460);
    }
  }
  step(dt: number) {
    this.angle += this.speed * dt;
    if (!this.r) return;
    this.r += dt * 420;
    if (this.r >= 114) {
      if (Math.cos(this.angle) < Math.cos(this.gap)) {
        this.end();
        return;
      }
      this.hit(50, 180, 89);
      this.round++;
      this.r = 0;
      this.status = String(this.round).padStart(2, "0");
      this.gap = Math.max(0.31, this.gap * 0.96);
      this.angle = 1 + this.random() * 4;
      this.speed =
        -Math.sign(this.speed) * Math.min(4, Math.abs(this.speed) + 0.19);
    }
  }
  paint(c: Pen) {
    stars(c, this.time, this.accent);
    for (let i = 0; i < 3; i++) {
      const r = 122 + i * 27,
        a = this.angle * (i % 2 ? -1 : 1) - Math.PI / 2;
      c.beginPath();
      c.arc(180, 204, r, a + this.gap, a + tau - this.gap);
      c.strokeStyle = i ? this.accent + "45" : this.accent;
      c.lineWidth = i ? 6 : 14;
      c.lineCap = "round";
      c.stroke();
    }
    aim(c, 180, 204, -Math.PI / 2, 109);
    halo(c, 180, 204 - this.r, 44, this.accent);
    jewel(c, 180, 204 - this.r, 14, "#fff");
    arrow(c, 180, 64, -Math.PI / 2, colors[0]);
  }
}

export const create = entry(Play, 4, listing.controls);
