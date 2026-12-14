import { type Touch, clamp, dirs, dx, dy, buttons } from "../quick/model";
import { colors, dot, ring, line, halo, jewel, type Pen } from "../quick/art";
import { pos, ball, move, bounce, field, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  p = ball(180, 204, 103, 161);
  player = ball(180, 340);
  bot = ball(180, 69);
  target = pos(180, 340);
  human = 0;
  cpu = 0;
  status = "0 / 0";
  controls = buttons;
  key(a: string) {
    this.play();
    const d = dirs.indexOf(a);
    if (d >= 0)
      this.target = pos(this.player.x + dx[d] * 26, this.player.y + dy[d] * 26);
  }
  pointer(k: Touch, x: number, y: number) {
    if (k === "start" || k === "move") {
      this.play();
      this.target = pos(x, y);
    }
  }
  step(dt: number, h: number, v: number) {
    if (!this.active) return;
    const p = this.p;
    if (h || v)
      this.target = pos(
        this.player.x + h * dt * 510,
        this.player.y + v * dt * 510,
      );
    for (let i = 0; i < 4; i++) {
      const d = dt / 4;
      for (const striker of [this.player, this.bot]) {
        const human = striker === this.player;
        const x = human
            ? this.target.x
            : p.y < 175
              ? p.x
              : 180 + (p.x - 180) * 0.6,
          y = human ? this.target.y : p.y < 160 ? Math.max(28, p.y - 18) : 65;
        const max = human ? 590 : 179 + this.human * 13;
        striker.vx = clamp((clamp(x, 45, 315) - striker.x) / d, -max, max);
        striker.vy = clamp(
          (clamp(y, human ? 226 : 45, human ? 363 : 181) - striker.y) / d,
          -max,
          max,
        );
        move(striker, d);
        if (bounce(p, striker.x, striker.y, 31, 0.91, striker.vx, striker.vy))
          this.sound(410);
      }
      const speed = Math.hypot(p.vx, p.vy) || 1,
        g = clamp(speed, 178, 570) / speed;
      p.vx *= g;
      p.vy *= g;
      move(p, d);
      if (p.x < 12 || p.x > 348) {
        p.x = clamp(p.x, 12, 348);
        p.vx = (p.x === 12 ? 1 : -1) * Math.max(50, Math.abs(p.vx));
      }
      if (p.y < 11 || p.y > 397) {
        if (Math.abs(p.x - 180) > 53) {
          p.vy = p.y < 11 ? Math.abs(p.vy) : -Math.abs(p.vy);
          p.y = clamp(p.y, 11, 397);
          if (p.x < 49 || p.x > 311)
            p.vx = (p.x < 49 ? 1 : -1) * Math.max(153, Math.abs(p.vx));
        } else {
          if (p.y < 11) {
            this.human++;
            this.hit(100, 180, 30);
          } else {
            this.cpu++;
            this.hit(0, 180, 380, colors[5]);
          }
          this.status = this.human + " / " + this.cpu;
          if (this.human === 5 || this.cpu === 5) this.end(this.human === 5);
          this.p = ball(180, 204, this.pick(230) - 115, p.y < 11 ? 188 : -188);
          return;
        }
      }
    }
  }
  paint(c: Pen) {
    field(c, "#321634", "#112e4c");
    ring(c, 180, 204, 57, "#b2c6e988", 2);
    line(c, 0, 204, 360, 204, "#b2c6e988");
    for (const y of [0, 408]) {
      const col = y ? this.accent : colors[5];
      ring(c, 180, y, 85, col, 2);
      line(c, 0, y, 120, y, col, 12);
      line(c, 240, y, 360, y, col, 12);
    }
    for (const s of [this.player, this.bot]) {
      const col = s === this.bot ? colors[5] : this.accent;
      halo(c, s.x, s.y, 45, col + "80");
      dot(c, s.x, s.y, 21, col);
      jewel(c, s.x, s.y, 15, col);
    }
    jewel(c, this.p.x, this.p.y, 10, "#fff");
  }
}

export const create = entry(Play, 2, listing.controls);
