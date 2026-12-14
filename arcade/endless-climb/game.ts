import { random } from "../quick/model";
import { colors, tau, box, dot, jewel, tile, type Pen } from "../quick/art";
import { action, field, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  clock = 0;
  lift = 0;
  jump = 0;
  ledges = [
    { x: 180, phase: 0, s: 0 },
    { x: 128, phase: -1.8, s: 2.1 },
    { x: 229, phase: 1, s: 2.4 },
    { x: 89, phase: 4, s: 2.5 },
  ];
  size = 58;
  status = "0 m";
  controls = this.main("Jump", "Saltar");
  key(a: string) {
    if (action(a) && !this.jump) {
      this.play();
      this.jump = 0.68;
      this.sound(355);
    }
  }
  step(dt: number) {
    this.clock += dt;
    for (const l of this.ledges)
      if (l.s) l.x = 180 + Math.sin(this.clock * l.s + l.phase) * 104;
    if (!this.jump) return;
    this.jump = Math.max(0, this.jump - dt);
    const u = 1 - this.jump / 0.68;
    this.lift = 94 * u + 242 * u * (1 - u);
    if (!this.jump) {
      if (Math.abs(this.ledges[1].x - 180) > this.size) {
        this.end();
        return;
      }
      this.ledges.shift();
      this.ledges[0].s = 0;
      this.ledges.push({
        x: 180,
        s: Math.min(4, 2.1 + this.score * 0.002),
        phase: this.random() * tau,
      });
      this.hit(50, 180, 239);
      this.lift = 0;
      this.size = Math.max(29, this.size - 1);
      this.status = this.score / 10 + " m";
    }
  }
  paint(c: Pen) {
    field(c, "#092943", "#348886");
    for (let i = 0; i < 8; i++)
      dot(c, i % 2 ? 355 : 4, 39 + i * 50, 25 + i * 2, "#173656");
    this.ledges.forEach((p, i) => {
      const y = 346 - i * 94;
      tile(c, p.x - this.size, y, this.size * 2, 17, colors[i === 1 ? 3 : 0]);
      if (i) jewel(c, p.x, y - 16, 8, colors[3]);
    });
    const y = 330 - this.lift;
    box(c, 165, y - 15, 30, 30, 8, "#fff");
    box(c, 169, y - 9, 22, 13, 5, "#11213c");
    dot(c, 185, y - 3, 3, this.accent);
  }
}

export const create = entry(Play, 3, listing.controls);
