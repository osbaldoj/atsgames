import { Stage, action } from "../quick/series";
import { type Touch } from "../quick/model";
import { table, rules, posts, letters, colors, eclipse } from "./table";
import {
  advance,
  collidePair,
  marble,
  Flipper,
  type Impact,
  type Marble,
} from "./physics";
import type { Pen } from "../quick/art";
import { paint } from "./view";

const bank = (1 << posts.length) - 1;
export class Play extends Stage {
  rush = false;
  remaining = eclipse.seconds;
  stars = 0;
  launchState = this.seed >>> 0;
  get record() {
    return this.rush ? "eclipseBest" : "best";
  }
  get bonusPost() {
    return this.rush ? eclipse.route[this.stars % eclipse.route.length] : -1;
  }
  get started() {
    return this.active || this.balls < rules.lives || this.extra;
  }
  balls = rules.lives;
  live: Marble[] = [];
  bats = [new Flipper(1), new Flipper(-1)];
  mult = 1;
  lit = 0;
  charge = 0;
  charging = false;
  shield = 0;
  cooldown = 0;
  combo = 0;
  comboTime = 0;
  jackpot = 0;
  jackpots = 0;
  armed = false;
  extra = false;
  event = "";
  eventTime = 0;
  postFlash = posts.map(() => 0);
  sideFlash = [0, 0];
  slingFlash = [0, 0];
  lastHit = "";
  get multi() {
    return this.live.length > 1;
  }
  get ready() {
    return this.lit === bank;
  }
  get power() {
    const phase = (this.charge / table.launch.cycle) % 2;
    return phase <= 1 ? phase : 2 - phase;
  }
  get precision() {
    return (
      this.power >= table.launch.sweet[0] && this.power <= table.launch.sweet[1]
    );
  }
  get missing() {
    return [...letters].filter((_, i) => !(this.lit & (1 << i))).join(" · ");
  }
  get goal() {
    if (this.multi && !this.armed)
      return this.t(
        "Multiball · Return a ball",
        "Multibola · Devuelve una bola",
      );
    if (this.multi)
      return (
        this.t("Jackpot", "Premio mayor") + " " + (this.jackpot ? "◆ →" : "← ◆")
      );
    if (this.ready)
      return this.t(
        "Hit either diamond for multiball",
        "Golpea un rombo para la multibola",
      );
    if (this.rush)
      return (
        this.t("Hit ", "Acierta en ") +
        letters[this.bonusPost] +
        " ★ +" +
        eclipse.bonus
      );
    return this.t("Light up ", "Enciende ") + this.missing;
  }
  get guide() {
    if (this.over) return this.t("Game over", "Fin de la partida");
    if (this.charging)
      return this.t(
        "Release in the gold zone for +" + rules.points.skill,
        "Suelta en la zona dorada para ganar " + rules.points.skill,
      );
    if (this.rush && !this.active)
      return (
        this.t(
          "Launch to start. Each drain costs ",
          "Lanza para empezar. Cada pérdida resta ",
        ) +
        eclipse.penalty +
        " s."
      );
    if (!this.active)
      return this.t(
        "Tap to launch or hold to aim for gold.",
        "Toca para lanzar o mantén para cargar.",
      );
    if (this.multi && !this.armed)
      return this.t(
        "Flip a ball to light the jackpot.",
        "Golpea con la paleta para activar el premio.",
      );
    if (this.multi)
      return this.t(
        "Hit the gold diamond with either ball.",
        "Acierta en el rombo dorado con cualquier bola.",
      );
    if (this.ready)
      return this.t(
        "Aim for the flashing side targets.",
        "Apunta a los laterales que parpadean.",
      );
    if (this.bats.some((b) => b.held && b.height === 1))
      return this.t(
        "Release, then flip to aim.",
        "Suelta y vuelve a pulsar para apuntar.",
      );
    if (this.rush)
      return this.t(
        "Light A, B and C for multiball.",
        "Enciende A, B y C para la multibola.",
      );
    return this.t(
      "Hold a side to catch. Tap to flip.",
      "Mantén un lado para atrapar. Toca para golpear.",
    );
  }
  announce(message: string) {
    this.event = message;
    this.eventTime = rules.eventTime;
  }
  private serve(power: number) {
    const launch = table.launch;
    const roll = this.random();
    // Quick's generator returns the unsigned state normalized to [0,1).
    this.launchState = roll * 2 ** 32;
    const variation = (roll - 0.5) * launch.variation;
    this.live.push(marble(launch.min + power * launch.span + variation));
  }
  beginCharge() {
    if (this.active || this.over || this.charging) return;
    this.charging = true;
    this.charge = 0;
  }
  release() {
    if (!this.charging || this.over) return;
    const skill = this.precision;
    const power =
      this.charge < table.launch.tap ? table.launch.quick : this.power;
    this.charging = false;
    this.charge = 0;
    this.play();
    this.shield = rules.save;
    this.cooldown = 0;
    this.serve(power);
    this.sound(415);
    if (skill) {
      this.hit(
        rules.points.skill,
        table.launchX - 28,
        table.launchY,
        colors.gold,
      );
      this.announce(
        this.t("Skill shot", "Saque preciso") + " +" + rules.points.skill,
      );
    }
  }
  cancel() {
    this.charging = false;
    this.charge = 0;
    for (const b of this.bats) {
      b.held = false;
      b.pulse = 0;
    }
  }
  nudge() {
    if (!this.active || this.cooldown > 0) return;
    let used = false;
    for (const p of this.live) {
      if (p.inLane || p.y > table.bat.y + 42) continue;
      p.vy -= rules.nudgeLift;
      p.vx += p.x < table.center ? rules.nudgeAcross : -rules.nudgeAcross;
      used = true;
    }
    if (used) {
      this.cooldown = rules.nudgeDelay;
      this.sound(190);
    }
  }
  key(a: string) {
    if (this.over) return;
    if (!this.active) {
      if (action(a) || a === "left" || a === "right") {
        this.beginCharge();
        this.release();
      }
      return;
    }
    if (a === "left" || a === "right")
      this.bats[a === "left" ? 0 : 1].pulse = table.bat.tap;
    else if (action(a) || a === "secondary") this.nudge();
  }
  pointer(k: Touch, x: number) {
    if (k === "start") this.key(x < table.center ? "left" : "right");
    if (k === "cancel") this.cancel();
  }
  private award(base: number, p: Marble, id: string, color: string) {
    this.combo =
      this.comboTime > 0 && this.lastHit !== id
        ? Math.min(this.combo + 1, rules.maxCombo)
        : 1;
    this.lastHit = id;
    this.comboTime = rules.comboWindow;
    this.hit(
      (base + (this.combo - 1) * rules.points.combo) * this.mult,
      p.x,
      p.y,
      color,
    );
  }
  contact: Impact = (kind, i, p) => {
    if (kind === "bat") {
      if (this.multi && !this.armed) {
        this.armed = true;
        this.announce(this.t("Aim for gold!", "¡Apunta al rombo dorado!"));
      }
      this.sound(275);
      return;
    }
    if (kind === "sling") {
      this.slingFlash[i] = 0.18;
      this.hit(rules.points.sling * this.mult, p.x, p.y, colors.pink);
      return;
    }
    if (kind === "post") {
      if (this.postFlash[i] > 0) return;
      this.postFlash[i] = 0.14;
      this.award(rules.points.post, p, kind + i, colors.mint);
      if (i === this.bonusPost) {
        this.stars++;
        this.hit(eclipse.bonus, p.x, p.y - 30, colors.gold);
        this.announce("★ " + letters[i] + "  +" + eclipse.bonus);
      }
      if (this.multi || this.ready) return;
      this.lit |= 1 << i;
      if (this.ready) {
        this.mult = Math.min(rules.maxMultiplier, this.mult + 1);
        this.hit(rules.points.bank, p.x, p.y + 34, colors.gold);
        this.announce(this.t("Multiplier", "Multiplicador") + " ×" + this.mult);
      }
      return;
    }
    if (this.sideFlash[i] > 0) return;
    this.sideFlash[i] = 0.18;
    if (this.multi && this.armed && i === this.jackpot) {
      this.armed = false;
      this.jackpots++;
      this.jackpot = 1 - i;
      this.hit(rules.points.jackpot * this.mult, p.x, p.y, colors.gold);
      if (!this.extra && !this.rush) {
        this.extra = true;
        this.balls++;
        this.announce(
          this.t("Jackpot · Extra ball!", "¡Premio mayor · Bola extra!"),
        );
      } else this.announce(this.t("Jackpot!", "¡Premio mayor!"));
    } else if (!this.multi && this.ready) {
      this.lit = 0;
      this.jackpot = 1 - i;
      this.serve(0.6);
      this.hit(rules.points.multi * this.mult, p.x, p.y, colors.gold);
      this.announce(this.t("Multiball!", "¡Multibola!"));
    } else this.award(rules.points.side, p, kind + i, colors.violet);
  };
  private drain() {
    this.armed = false;
    if (this.live.length) {
      this.announce(this.t("Single ball", "Una bola en juego"));
      return;
    }
    if (this.shield > 0) {
      this.shield = 0;
      this.serve(table.launch.quick);
      this.announce(this.t("Ball saved!", "¡Bola salvada!"));
      this.sound(560);
      return;
    }
    if (this.rush) {
      this.combo = this.comboTime = 0;
      this.chargeTime(eclipse.penalty);
      if (!this.over) {
        this.serve(table.launch.quick);
        this.announce(
          this.t("Relaunch", "Relanzamiento") + "  −" + eclipse.penalty + " s",
        );
        this.sound(165);
      }
      return;
    }
    this.active = false;
    this.cancel();
    this.comboTime = 0;
    this.combo = 0;
    this.balls--;
    this.sound(145);
    if (this.balls === 0) {
      this.status =
        this.t("Multiplier", "Multiplicador") +
        " ×" +
        this.mult +
        " · " +
        this.t("Jackpots ", "Premios mayores ") +
        this.jackpots;
      this.end();
    } else this.announce(this.t("Ball lost", "Bola perdida"));
  }
  private chargeTime(seconds: number) {
    this.remaining = Math.max(0, this.remaining - seconds);
    if (this.remaining < 1e-8) {
      this.remaining = 0;
      this.active = false;
      this.cancel();
      this.status =
        this.t("Time up", "Tiempo agotado") +
        " · ★ " +
        this.stars +
        " · ×" +
        this.mult;
      this.end();
    }
  }
  step(dt: number) {
    if (this.rush && this.active && !this.over) this.chargeTime(dt);
    if (this.over) return;
    this.eventTime = Math.max(0, this.eventTime - dt);
    if (this.charging) this.charge += dt;
    this.shield = Math.max(0, this.shield - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.comboTime = Math.max(0, this.comboTime - dt);
    for (const flashes of [this.postFlash, this.sideFlash, this.slingFlash]) {
      for (let i = 0; i < flashes.length; i++)
        flashes[i] = Math.max(0, flashes[i] - dt);
    }
    const h = dt / table.substeps;
    for (let sub = 0; sub < table.substeps; sub++) {
      for (const bat of this.bats) bat.step(h);
      if (!this.active) continue;
      for (let i = this.live.length - 1; i >= 0; i--) {
        const p = this.live[i];
        advance(p, h, this.bats, this.contact);
        // Below the flippers a fast ball can leave through either side first.
        if (
          p.y > table.height + table.radius ||
          p.x < -table.radius ||
          p.x > table.width + table.radius
        ) {
          this.live.splice(i, 1);
          this.drain();
        }
      }
      if (this.multi) collidePair(this.live[0], this.live[1]);
    }
    for (const p of this.live) {
      // A ball resting in a held flipper is intentional. Free a stalled ball elsewhere.
      const held = this.bats.some(
        (b) =>
          b.held &&
          Math.abs(p.x - b.a.x) < table.bat.length &&
          Math.abs(p.y - b.a.y) < 48,
      );
      p.stalled = !held && Math.hypot(p.vx, p.vy) < 24 ? p.stalled + dt : 0;
      if (p.stalled > 1.3) {
        p.vy = -330;
        p.vx = p.x < table.center ? 145 : -145;
        p.stalled = 0;
      }
      const point = p.trail.length < 7 ? { x: 0, y: 0 } : p.trail.shift()!;
      point.x = p.x;
      point.y = p.y;
      p.trail.push(point);
    }
  }
  paint(c: Pen) {
    paint(c, this);
  }
  snapshot() {
    return {
      ...super.snapshot(),
      rush: this.rush,
      remaining: this.remaining,
      stars: this.stars,
      balls: this.balls,
      live: this.live.map(({ x, y, vx, vy }) => ({ x, y, vx, vy })),
      lit: this.lit,
      mult: this.mult,
      combo: this.combo,
      shield: this.shield,
      jackpots: this.jackpots,
      armed: this.armed,
      jackpot: this.jackpot,
      power: this.power,
      flips: this.bats.map((b) => b.height),
    };
  }
}
