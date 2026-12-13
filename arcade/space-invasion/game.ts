import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import { Round, clamp, H, type Touch } from "../quick/model";
import {
  box,
  line,
  dot,
  colors,
  halo,
  ring,
  ship,
  type Pen,
} from "../quick/art";
export async function create(ctx: GameContext) {
  return mount(ctx, new Play(ctx.seed, ctx.t, colors[5]));
}
export class Play extends Round {
  x = 180;
  target = 180;
  wave = 1;
  life = 3;
  cool = 0;
  next = 1.1;
  safe = 0;
  shift = 0;
  dir = 1;
  drop = 0;
  foes = Array.from({ length: 24 }, (_, i) => i);
  shots: { x: number; y: number; vy: number }[] = [];
  controls: [string, string][] = [
    ["left", "←"],
    ["boost", this.t("Start", "Iniciar")],
    ["right", "→"],
  ];
  hint = this.t(
    "Drag or use arrows. Auto-fire clears the sky. Dodge the pink sparks.",
    "Arrastra o usa las flechas. Disparo automático. Evita las chispas rosas.",
  );
  key(a: string) {
    this.active = true;
    this.controls[1][1] = this.t("Burst", "Ráfaga");
    if (a === "boost" && this.burst <= 0) {
      this.burst = 5;
      this.sound(440);
    }
    if (a === "left" || a === "right") this.target += a === "left" ? -14 : 14;
  }
  burst = 0;
  pointer(type: Touch, x: number) {
    if (type === "start" || type === "move") {
      this.key("ok");
      this.target = x;
    }
  }
  pos(i: number) {
    return {
      x: 54 + (i % 6) * 50 + this.shift,
      y: 49 + Math.floor(i / 6) * 38 + this.drop,
    };
  }
  step(dt: number, h: number) {
    this.status =
      "♥".repeat(this.life) +
      " · " +
      this.t("Wave ", "Ronda ") +
      this.wave +
      (this.burst <= 0 ? " ⚡" : "");
    if (!this.active) return;
    this.safe -= dt;
    this.cool -= dt;
    this.next -= dt;
    this.burst -= dt;
    if (h) this.target = this.x + dt * 295 * h;
    this.x = clamp(
      this.x + clamp(this.target - this.x, -dt * 405, dt * 405),
      16,
      344,
    );
    this.shift +=
      dt * this.dir * (23 + this.wave * 5 + (24 - this.foes.length) * 0.8);
    if (Math.abs(this.shift) >= 34) {
      this.shift = 34 * this.dir;
      this.dir *= -1;
      this.drop += 9;
    }
    if (this.cool <= 0) {
      this.cool = this.burst > 3.7 ? 0.082 : 0.245;
      this.shots.push({ x: this.x, y: 352, vy: -370 });
    }
    if (this.next <= 0) {
      this.next = Math.max(0.32, 1 - this.wave * 0.066);
      this.shots.push({
        ...this.pos(this.foes[this.pick(this.foes.length)]),
        vy: 124 + this.wave * 13,
      });
    }
    for (let j = this.shots.length - 1; j >= 0; j--) {
      const b = this.shots[j];
      b.y += dt * b.vy;
      if (b.y < 0 || b.y > H) {
        this.shots.splice(j, 1);
        continue;
      }
      if (b.vy < 0) {
        const k = this.foes.findIndex((i) => {
          const { x, y } = this.pos(i);
          return Math.abs(x - b.x) < 17 && Math.abs(y - b.y) < 11;
        });
        if (k >= 0) {
          this.foes.splice(k, 1);
          this.shots.splice(j, 1);
          this.hit(25, b.x, b.y);
        }
      } else if (
        this.safe <= 0 &&
        Math.abs(b.y - 367) < 12 &&
        Math.abs(b.x - this.x) < 14
      ) {
        this.shots.splice(j, 1);
        this.safe = 1.5;
        this.hit(0, this.x, 360);
        if (--this.life <= 0) {
          this.end();
          return;
        }
      }
    }
    if (!this.foes.length) {
      this.wave++;
      this.drop = this.shift = 0;
      this.foes = Array.from({ length: 24 }, (_, i) => i);
      this.shots = [];
    }
    if (this.foes.some((i) => this.pos(i).y > 345)) this.end();
  }
  paint(c: Pen) {
    for (const i of this.foes) {
      const { x, y } = this.pos(i),
        hue = colors[2 + Math.floor(i / 6)];
      halo(c, x, y, 22, hue + "4a");
      box(c, x - 12, y - 10, 24, 21, 8, hue);
      box(c, x - 9, y - 5, 18, 10, 4, "#0c1930");
      for (const s of [-1, 1]) {
        dot(c, x + s * 4, y, 2.4, "#fff");
        line(
          c,
          x + s * 10,
          y + 3,
          x + s * 17,
          y + Math.cos(this.time * 6 + i) * 7,
          hue,
          4,
        );
      }
    }
    for (const b of this.shots)
      line(
        c,
        b.x,
        b.y,
        b.x,
        b.y + (b.vy > 0 ? -10 : 10),
        b.vy > 0 ? colors[5] : colors[0],
        4,
      );
    ship(c, this.x, 367);
    if (this.safe > 0) ring(c, this.x, 367, 23, colors[0]);
  }
  snapshot() {
    return {
      x: this.x,
      life: this.life,
      foes: this.foes.length,
      wave: this.wave,
    };
  }
}
