export const places = [
  ["Sunset park", "Parque sol"],
  ["Metro line", "Avenida metro"],
  ["Boardwalk", "Malecón"],
  ["Sky roofs", "Azoteas"],
];
export const tricks = [
  ["Ollie", "Ollie"],
  ["Kickflip", "Kickflip"],
  ["Shove-it", "Shove-it"],
  ["Backside 360", "Backside 360"],
  ["Grind", "Grind"],
  ["Clean!", "¡Limpio!"],
  ["Bail", "Caída"],
  ["High line", "Ruta alta"],
];
export const colors = ["#ff543c", "#4cd9fa", "#ffdf39", "#dc84ff", "#88f9ad"];
export type Prop = {
  kind: "ramp" | "rail" | "cone" | "high" | "box" | "ribbon";
  x: number;
  w: number;
  h: number;
};
export const tuning = {
  gravity: 18.8,
  jump: 7.4,
  boost: 1.6,
  cruise: 8.65,
  buffer: 0.15,
  grace: 0.145,
  flip: 0.37,
  landingWindow: 0.15,
  railSnap: 0.12,
  approach: 0.86,
};
const tracks = [
  "r c p h q b h p d r t v p q",
  "c q b p r h b r q v d p t q v h",
  "p r h b q c r h p t v h d t p r h",
  "h b q p h q b h r q v t d v q p t d h",
];
export const challenges = [
  { score: 11500, combo: 5, rail: 20, clean: 0, ribbons: 0 },
  { score: 15800, combo: 6, rail: 0, clean: 2, ribbons: 0 },
  { score: 18500, combo: 0, rail: 27, clean: 0, ribbons: 3 },
  { score: 20000, combo: 0, rail: 0, clean: 3, ribbons: 4 },
];
export function course(route: number) {
  const items: Prop[] = [];
  let start = 8;
  for (const name of tracks[route].split(" ")) {
    const add = (kind: Prop["kind"], x: number, w: number, h: number) =>
      items.push({ kind, x: start + x, w, h });
    if (name === "d") {
      add("cone", 2, 0.64, 0.68);
      add("box", 13, 1.66, 0.78);
      start += 23;
      continue;
    }
    if (name === "v") {
      add("ramp", 0, 5, 1.55);
      add("box", 7, 1.21, 0.54);
      add("ribbon", 10, 0.68, 3.34);
      start += 19;
      continue;
    }
    if (name === "t") {
      add("ramp", 0, 4, 1.39);
      add("high", 7, 6, 2.09);
      add("rail", 15, 7, 1.1);
      add("ribbon", 11, 0.56, 2.74);
      start += 29;
      continue;
    }
    if (name === "r" || name === "q") {
      add("rail", 2, 9, 0.91);
      if (name === "q") add("cone", 6, 0.56, 0.77);
    }
    if (name === "c" || name === "b") {
      add(
        name === "c" ? "cone" : "box",
        4,
        name === "c" ? 0.54 : 1.7,
        name === "c" ? 0.68 : 0.83,
      );
    }
    if (name === "h" || name === "p") {
      add("ramp", 0, 4, 1.32);
      if (name === "h") {
        add("high", 7, 10, 2.04);
        add("ribbon", 11, 0.55, 2.62);
      } else add("rail", 7, 6, 1.15);
    }
    start +=
      name === "h"
        ? 26
        : name === "p"
          ? 22
          : name === "b" || name === "c"
            ? 14
            : 18;
  }
  return { items, length: start + 6 };
}
export class Ride {
  awards = 0;
  x = 0;
  y = 0;
  vel = 0;
  speed = 7;
  time = 0;
  on = true;
  grind?: Prop;
  surface?: Prop;
  track: ReturnType<typeof course>;
  score = 0;
  streak = 0;
  best = 0;
  hearts = 3;
  railMeters = 0;
  clean = 0;
  bestAir = 0;
  flips = 0;
  air = 0;
  spin = 0;
  trick = 0;
  chain = 0;
  buffer = 0;
  recover = 0;
  flash = 0;
  grindHeld = false;
  stomp = 0;
  lastGround = 0;
  launch = 0;
  held = 0;
  used = new Set<Prop>();
  constructor(
    public route = 0,
    public skin = 0,
    public cue: (i: number, n: number) => void = () => {},
    public cfg = tuning,
  ) {
    this.track = course(route);
  }
  get approaching() {
    if (!this.on || this.grind || this.recover > 1.06) return;
    const o = this.track.items.find(
      (item) =>
        item.x > this.x && (item.kind === "cone" || item.kind === "box"),
    );
    if (!o) return;
    const time = (o.x - this.x) / this.speed;
    if (time > this.cfg.approach) return;
    return { o, time, ready: time < 0.47 && time > 0.125 };
  }
  // Project a descending board using the same semi-implicit 60 Hz gravity
  // step as gameplay. Re-evaluate each frame as the skater accelerates.
  get forecast() {
    if (this.on || this.vel >= 0) return;
    const gravity = this.cfg.gravity,
      b = this.vel - gravity / 120;
    const eta = (y: number) =>
      (b + Math.sqrt(b * b + 2 * gravity * Math.max(0, this.y - y))) / gravity;
    let seconds = eta(0),
      height = 0,
      rail = false;
    for (const o of this.track.items) {
      if (o.x > this.x + this.speed * seconds) break;
      if (o.x + o.w < this.x) continue;
      if ((o.kind === "high" || o.kind === "rail") && this.y >= o.h - 0.15) {
        const lead = eta(o.h + this.cfg.railSnap),
          at = this.x + lead * this.speed;
        if (at >= o.x && at <= o.x + o.w && lead <= seconds) {
          seconds = lead;
          height = o.h;
          rail = true;
        }
      }
      if (o.kind === "ramp") {
        const slope = o.h / o.w;
        const speed = b - this.speed * slope;
        const lead =
          (speed +
            Math.sqrt(
              speed * speed +
                2 * gravity * Math.max(0, this.y - (this.x - o.x) * slope),
            )) /
          gravity;
        const at = this.x + lead * this.speed;
        if (at >= o.x && at <= o.x + o.w && lead <= seconds) {
          seconds = lead;
          height = (at - o.x) * slope;
          rail = false;
        }
      }
    }
    const safe = this.spin <= seconds + this.cfg.grace;
    return {
      seconds,
      height,
      rail,
      x: this.x + seconds * this.speed,
      safe,
      ready: safe && seconds <= this.cfg.landingWindow,
    };
  }
  get won() {
    return this.x >= this.track.length && this.hearts > 0;
  }
  get done() {
    return this.won || !this.hearts;
  }
  get objectives() {
    const c = challenges[this.route];
    return [
      { target: c.score, value: this.score, label: ["pts", "pts"] },
      { target: c.combo, value: this.best, label: ["combo", "combo"] },
      {
        target: c.rail,
        value: Math.floor(this.railMeters),
        label: ["m grind", "m riel"],
      },
      { target: c.clean, value: this.clean, label: ["clean", "limpios"] },
      {
        target: c.ribbons,
        value: this.used.size,
        label: ["stars", "estrellas"],
      },
    ].filter((o) => o.target > 0);
  }
  get goals() {
    return this.objectives.map((o) => o.value >= o.target);
  }
  gain(i: number, base: number) {
    this.streak = Math.min(8, this.streak + 1);
    this.best = Math.max(this.best, this.streak);
    this.chain = 2.2;
    const points = base * this.streak;
    this.score += points;
    this.cue(i, points);
  }
  bail() {
    if (this.recover > 0) return;
    this.hearts--;
    this.recover = 1.45;
    this.streak = this.chain = this.spin = this.flips = 0;
    this.speed = this.cfg.cruise * 0.55;
    this.cue(6, 0);
  }
  jump() {
    this.vel =
      this.cfg.jump + (this.surface?.kind === "ramp" ? this.cfg.boost : 0);
    this.on = false;
    this.grind = undefined;
    this.surface = undefined;
    this.buffer = 0;
    this.held = 0;
    this.launch = this.time;
    this.air = 0;
    this.lastGround = -10;
    this.cue(0, 0);
  }
  land(rail?: Prop) {
    this.on = true;
    this.vel = 0;
    this.grind = rail;
    this.flash = 0.2;
    if (this.spin > this.cfg.grace) this.bail();
    else if (this.air > 0.18) {
      this.bestAir = Math.max(this.bestAir, this.flips);
      if (rail) this.gain(4, 120);
      if (this.flips > 0) this.gain(this.trick, 125 * this.flips);
      if (this.stomp > 0) {
        this.gain(5, 85);
        this.clean++;
        this.speed += 1.2;
      } else if (!rail && !this.flips) this.gain(0, 40);
    }
    this.spin = this.air = this.flips = this.stomp = 0;
  }
  step(jump = false, hold = false, flip = false, grind = false, push = 0) {
    if (this.done) return;
    const dt = 1 / 60,
      c = this.cfg;
    this.time += dt;
    this.chain -= dt;
    this.flash -= dt;
    this.recover -= dt;
    this.stomp -= dt;
    this.buffer -= dt;
    if (this.chain <= 0) this.streak = 0;
    this.speed += (c.cruise + push * 1.94 - this.speed) * dt * 0.87;
    if (this.grind) {
      this.railMeters += this.speed * dt;
      this.score += 1 + this.streak;
      this.speed += 0.67 * dt;
      this.chain = 2.2;
    }
    if (jump) this.buffer = c.buffer;
    if (this.on) this.lastGround = this.time;
    if (this.recover > 1.06) this.buffer = 0;
    if (this.buffer > 0 && (this.on || this.time - this.lastGround < 0.085))
      this.jump();
    if (flip && !this.on && this.spin <= 0) {
      this.trick = 1 + ((this.flips + this.route) % 3);
      this.spin = c.flip;
      this.flips++;
    }
    if (grind && !this.grindHeld && !this.on)
      this.stomp = this.cfg.landingWindow;
    this.grindHeld = grind;
    this.spin -= dt;
    this.x += this.speed * dt;
    const prior = this.y;
    if (this.grind && this.x > this.grind.x + this.grind.w) {
      this.on = false;
      this.grind = undefined;
      this.vel = 1.42;
    }
    const old = this.surface;
    this.surface = undefined;
    let ground = 0,
      rail: Prop | undefined;
    for (const o of this.track.items) {
      if (o.x > this.x || this.x > o.x + o.w) continue;
      if (o.kind === "ramp") {
        this.surface = o;
        ground = ((this.x - o.x) * o.h) / o.w;
      }
      if (o.kind === "rail" || o.kind === "high") rail = o;
      if (o.kind === "cone" || o.kind === "box") {
        if (this.y < o.h - 0.12) this.bail();
      }
      if (
        o.kind === "ribbon" &&
        !this.used.has(o) &&
        Math.abs(this.y + 0.6 - o.h) < 0.86
      ) {
        this.used.add(o);
        this.gain(7, 180);
      }
    }
    if (old?.kind === "ramp" && !this.surface && this.on) {
      this.on = false;
      this.vel = 3.2;
    }
    if (this.grind) ground = this.grind.h;
    if (this.on) this.y = ground;
    else {
      this.air += dt;
      this.vel -=
        dt * c.gravity * (this.vel > 0 && !hold && this.held < 0.23 ? 1.24 : 1);
      this.held += dt;
      this.y += this.vel * dt;
      if (
        rail &&
        grind &&
        this.vel < 0 &&
        prior >= rail.h - 0.15 &&
        this.y <= rail.h + this.cfg.railSnap
      ) {
        this.y = rail.h;
        this.land(rail);
      } else if (this.y <= ground) {
        this.y = ground;
        this.land();
      }
    }
  }
}
