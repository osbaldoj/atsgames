import { colors, dot, ring, label, hole, ship, type Pen } from "../quick/art";
import { polar, action, stars, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  angle = -1.57;
  index = 0;
  cursorAngle = -1.35;
  shield = 3;
  cool = 0;
  phase = 0;
  status = "♥♥♥ · 0 / 6";
  controls = this.main("Jump", "Saltar");
  get radius() {
    return 49 + this.index * 20;
  }
  key(a: string) {
    if (!action(a) || this.cool > 0) return;
    this.play();
    this.cool = 0.32;
    if (
      Math.cos(this.angle - this.cursorAngle) >
      Math.cos(0.68 - this.index * 0.052)
    ) {
      const p = polar(180, 201, this.radius, this.angle);
      this.hit(100 + 25 * this.index, p.x, p.y);
      this.index++;
      this.phase = 1;
      this.cursorAngle = this.angle + 1.1 + this.random() * 3;
      if (this.index === 6) this.end(true);
    } else {
      this.hit(0, 180, 201, colors[5]);
      if (!--this.shield) this.end();
    }
    this.status = "♥".repeat(this.shield) + " · " + this.index + " / 6";
  }
  step(dt: number) {
    this.cool -= dt;
    this.phase = Math.max(0, this.phase - dt * 3.7);
    this.angle += dt * (1.22 + 0.36 * this.index);
    this.cursorAngle -= dt * (0.3 + 0.04 * this.index);
  }
  paint(c: Pen) {
    stars(c, this.time, colors[1]);
    hole(c, 180, 201, 26);
    for (let j = 0; j <= 6; j++)
      ring(
        c,
        180,
        201,
        49 + j * 20,
        j === this.index ? "#ffcc91" : "#ec9c774d",
        1.5,
      );
    const g = 0.68 - this.index * 0.052,
      r = this.radius - 20 * this.phase;
    c.beginPath();
    c.arc(
      180,
      201,
      this.radius + 12,
      this.cursorAngle - g,
      this.cursorAngle + g,
    );
    c.strokeStyle = colors[0];
    c.lineWidth = 6;
    c.stroke();
    for (let i = 1; i <= 9; i++) {
      const p = polar(180, 201, r, this.angle - i * 0.065);
      dot(c, p.x, p.y, 4 - i * 0.38, "#ffab5499");
    }
    const p = polar(180, 201, r, this.angle);
    ship(c, p.x, p.y, this.angle + Math.PI, 0.78);
    label(
      c,
      180,
      392,
      this.t("Escape", "Escape") + " · " + this.index + "/6",
      13,
      this.accent,
    );
  }
}

export const create = entry(Play, 1, listing.controls);
