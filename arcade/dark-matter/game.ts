import { colors, tau, ring, line, label, halo, type Pen } from "../quick/art";
import { polar, action, stars, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  polarity = 0;
  health = 3;
  particles = [{ a: 0.5, r: 147, k: 1 }];
  wait = 0.65;
  combo = 0;
  status = "♥♥♥";
  controls = this.main("Switch", "Cambiar");
  key(a: string) {
    if (action(a)) {
      this.play();
      this.polarity = 1 - this.polarity;
      this.sound(this.polarity ? 395 : 240);
    }
  }
  step(dt: number) {
    if (!this.active) return;
    const speed = Math.min(209, 99 + 2 * this.time);
    if ((this.wait -= dt) <= 0) {
      this.wait = Math.max(0.51, 1.15 - this.time * 0.014);
      this.particles.push({ a: this.random() * tau, r: 177, k: this.pick(2) });
    }
    this.particles = this.particles.filter((p) => {
      p.r -= dt * speed;
      p.a += dt * 0.32;
      if (p.r > 40) return true;
      if (p.k === this.polarity) {
        this.combo++;
        this.hit(25 * Math.min(5, this.combo), 180, 186, this.hue(p.k));
      } else {
        this.combo = 0;
        this.hit(0, 180, 204, colors[5]);
        if (!--this.health) this.end();
      }
      return false;
    });
    this.status =
      "♥".repeat(this.health) + " · ×" + Math.min(5, Math.max(1, this.combo));
  }
  hue(k: number) {
    return k ? colors[1] : colors[2];
  }
  paint(c: Pen) {
    stars(c, this.time, this.hue(this.polarity));
    for (let i = 0; i < 6; i++) ring(c, 180, 204, 41 + 24 * i, "#aacbfa32");
    const core = this.hue(this.polarity);
    halo(c, 180, 204, 83, core + "99");
    ring(c, 180, 204, 35, core, 5);
    label(c, 180, 204, this.polarity ? "◆" : "●", 31, core);
    for (const a of this.particles) {
      const p = polar(180, 204, a.r, a.a),
        hue = this.hue(a.k);
      line(c, p.x, p.y, 180, 204, hue + "56");
      halo(c, p.x, p.y, 27, hue + "88");
      label(c, p.x, p.y, a.k ? "◆" : "●", 24, hue);
    }
  }
}

export const create = entry(Play, 4, listing.controls);
