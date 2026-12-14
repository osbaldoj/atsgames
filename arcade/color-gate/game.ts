import { colors, dot, ring, label, halo, tile, type Pen } from "../quick/art";
import { action, stars, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  k = 0;
  icons = ["◆", "●", "▲"];
  gates = [
    { y: 184, k: 2 },
    { y: 35, k: 0 },
  ];
  controls = this.main("Switch", "Cambiar");
  status = "◆ → ● → ▲";
  key(a: string) {
    if (action(a)) {
      this.play();
      this.k = (this.k + 1) % 3;
      this.sound(260 + this.k * 120);
    }
  }
  step(dt: number) {
    if (!this.active) return;
    for (const g of this.gates) g.y += dt * Math.min(206, 82 + this.time * 3.6);
    if (this.gates[0].y >= 325) {
      const g = this.gates.shift()!;
      if (g.k !== this.k) {
        this.end();
        return;
      }
      this.hit(50, 180, 325, colors[this.k]);
      this.gates.push({
        y: this.gates[0].y - 149,
        k: (this.gates[0].k + 1 + this.pick(2)) % 3,
      });
    }
  }
  paint(c: Pen) {
    stars(c, this.time, colors[this.k]);
    for (const g of this.gates) {
      const hue = colors[g.k];
      halo(c, 180, g.y, 85, hue + "79");
      for (const x of [0, 216]) tile(c, x, g.y - 12, 144, 24, hue);
      ring(c, 180, g.y, 32, hue, 3);
      label(c, 180, g.y, this.icons[g.k], 29, hue);
    }
    halo(c, 180, 325, 73, colors[this.k] + "88");
    dot(c, 180, 325, 29, colors[this.k]);
    label(c, 180, 325, this.icons[this.k], 25, "#0a1122");
    this.icons.forEach((v, i) =>
      label(c, 139 + i * 41, 386, v, this.k === i ? 22 : 15, colors[i]),
    );
  }
}

export const create = entry(Play, 5, listing.controls);
