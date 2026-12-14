import { colors, box, line, tile, type Pen } from "../quick/art";
import { action, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  n = 0;
  x = 180;
  row = 0;
  clock = 0;
  status = "0 m";
  controls = this.main("Hop", "Saltar");
  water(i: number) {
    return i % 7 === 4 || i % 7 === 5;
  }
  speed(i: number) {
    return (i % 2 ? 1 : -1) * (62 + (i % 5) * 14 + Math.min(90, this.n));
  }
  objects(i: number) {
    const lane = i % 7;
    const phase = lane <= 2 ? 28 : i * 83;
    const x = (((phase + this.clock * this.speed(i)) % 308) + 308) % 308;
    return [x - 308, x, x + 308];
  }
  key(a: string) {
    if (!action(a)) return;
    this.play();
    this.row++;
    this.sound(470);
    if (!this.safe()) return;
    this.hit(20, this.x, 338 - this.row * 48);
    this.n++;
    this.status = this.n + " m";
    if (this.row === 7) {
      this.row = 0;
      this.x = 180;
    }
  }
  safe() {
    const i = this.n - (this.n % 7) + this.row;
    if (i % 7 === 0) return true;
    const raft = this.water(i),
      on = this.objects(i).some((x) => Math.abs(x - this.x) < (raft ? 76 : 41));
    if (raft !== on || this.x < 10 || this.x > 350) {
      this.end();
      return false;
    }
    return true;
  }
  step(dt: number) {
    this.clock += dt;
    if (this.row) {
      if (this.water(this.n)) this.x += this.speed(this.n) * dt;
      this.safe();
    }
  }
  paint(c: Pen) {
    for (let j = 0; j <= 7; j++) {
      const i = this.n - (this.n % 7) + j,
        y = 372 - j * 48,
        water = this.water(i);
      box(
        c,
        0,
        y - 24,
        360,
        47,
        0,
        j % 7 === 0 ? "#25694c" : water ? "#185486" : "#283348",
      );
      if (j % 7 === 0) continue;
      for (const x of this.objects(i)) {
        if (water) {
          tile(c, x - 80, y - 17, 160, 34, "#be7842");
          for (let k = -3; k <= 3; k++)
            line(c, x + 20 * k, y - 15, x + 20 * k, y + 15, "#753c28");
        } else {
          tile(c, x - 32, y - 15, 64, 30, colors[i % 6]);
          box(c, x - 15, y - 12, 30, 24, 6, "#172338");
          box(
            c,
            x + Math.sign(this.speed(i)) * 26 - 2,
            y - 10,
            5,
            20,
            2,
            "#fff",
          );
        }
      }
    }
    const y = 372 - this.row * 48;
    box(c, this.x - 13, y - 14, 26, 28, 7, "#ffe060");
    box(c, this.x - 9, y - 9, 18, 8, 4, "#17314a");
  }
}

export const create = entry(Play, 3, listing.controls);
