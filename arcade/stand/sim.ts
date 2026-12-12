export const spells = ["Blossom", "Frost", "Storm", "Echo", "Nova", "Sunray"];
export const casters = ["Briar", "Rime", "Ember", "Halo", "Aster"];
export const schools = [
  0xffd55b, 0x64eaff, 0xff9b72, 0xc69fff, 0x88ffb3, 0xfffa9d,
];
export const upgrades = [
  ["Petal volley", "Pétalos"],
  ["Frost pulse", "Pulso helado"],
  ["Chain light", "Relámpago"],
  ["Orbiting wisps", "Órbitas"],
  ["Nova field", "Nova"],
  ["Solar beam", "Rayo solar"],
  ["Power +18%", "Poder +18%"],
  ["Haste +12%", "Prisa +12%"],
  ["Long reach", "Alcance"],
  ["Stride +12%", "Paso +12%"],
  ["Vitality +24", "Vitalidad +24"],
  ["Gem magnet", "Imán"],
  ["Restore 40", "Sanar 40"],
  ["Long frost", "Hielo duradero"],
  ["Critical chance", "Crítico"],
  ["Spiked cloak", "Capa espinosa"],
  ["Siphon life", "Drenaje"],
  ["Shatter ice", "Rompehielo"],
  ["Armor +12%", "Armadura +12%"],
  ["Quick study", "Aprendizaje"],
];
export const maps = [
  ["Jade grove", "Jardín de jade"],
  ["Glacier", "Glaciar"],
  ["Ash crater", "Cráter"],
];
const guardians = [50, 112, 180];
const runeSequence = [13, 31, 42, 66, 84, 104, 128, 149, 172];
const tau = Math.PI * 2;
export type Spot = { x: number; z: number };
type Foe = Spot & {
  id: number;
  kind: number;
  elite: boolean;
  hp: number;
  max: number;
  age: number;
  slow: number;
  flash: number;
  telegraph: number;
  prepare: number;
  aim: Spot;
};
type Circle = Spot & { radius: number; wait: number; active: number };
type Fx = Spot & { target: Spot; spell: number; remaining: number };
const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
export const tuning = { speed: 6.35, friction: 16, grace: 0.91, damage: 9 };
export class Grove {
  time = 0;
  x = 0;
  z = 0;
  dx = 0;
  dz = 0;
  level = 1;
  xp = 0;
  hp = 100;
  max = 100;
  ko = 0;
  bosses = 0;
  score = 0;
  shield = 0;
  spawn = 0;
  next = 0;
  nextBoss = 0;
  nextRune = 0;
  runes = 0;
  rune?: Spot & { expires: number };
  get countdown() {
    return Math.ceil((guardians[this.nextBoss] ?? Infinity) - this.time);
  }
  get warning() {
    return this.countdown <= 8;
  }
  runeStep() {
    if (this.time >= runeSequence[this.nextRune]) {
      // Send players sideways relative to their current heading. The arc
      // changes by stage so a single orbit cannot harvest every rune.
      const phase = (this.nextRune + this.map) % 3;
      const angle = Math.atan2(this.dz, this.dx) + [-1.42, 1.6, -2.4][phase];
      this.rune = {
        x: this.x + Math.cos(angle) * 4.85,
        z: this.z + Math.sin(angle) * 4.85,
        expires: this.time + 6.8,
      };
      this.nextRune++;
      this.cue("rune", this.nextRune);
    }
    if (!this.rune) return;
    if (this.time >= this.rune.expires) {
      this.rune = undefined;
      return;
    }
    if (distance(this, this.rune) < 1.2) {
      this.runes++;
      this.hp = Math.min(this.max, this.hp + 14);
      this.score += 250;
      this.shield = 3.2;
      this.fx(this, this.rune, 4);
      this.rune = undefined;
      this.cue("ward", this.runes);
    }
  }
  zone = 0;
  foes: Foe[] = [];
  gems: Spot[] = [];
  effects: Fx[] = [];
  hazards: Circle[] = [];
  choices: number[] = [];
  spells = Array(20).fill(0) as number[];
  cooldown = Array(6).fill(0) as number[];
  constructor(
    public seed: number,
    public hero = 0,
    public map = 0,
    public cue: (type: string, n: number) => void = () => {},
    public cfg = tuning,
  ) {
    this.spells[hero] = 1;
    this.spells[0] = Math.max(1, this.spells[0]);
    if (!hero) this.spells[0] = 2;
  }
  random() {
    return (this.seed = (1664525 * this.seed + 1013904223) >>> 0) / 4294967296;
  }
  get threshold() {
    return Math.min(65, 3 + this.level * 2.1);
  }
  get won() {
    return this.bosses === 3;
  }
  get over() {
    return this.hp <= 0 || this.won;
  }
  enemy(kind: number, a = this.random() * tau, range = 11) {
    const elite = kind < 8 && this.time > 25 && this.random() < 0.12;
    const max =
      kind >= 8
        ? 182 + 220 * (kind - 8)
        : [11, 7, 20, 22, 14, 13, 36, 12][kind] *
          (elite ? 2 : 1) *
          (1 + this.time * 0.004);
    const e = {
      id: this.next++,
      kind,
      x: this.x + Math.cos(a) * range,
      z: this.z + Math.sin(a) * range,
      hp: max,
      max,
      elite,
      age: 0,
      slow: 0,
      flash: 0,
      telegraph: 0,
      prepare: 1.5 + this.random(),
      aim: { x: 0, z: 0 },
    };
    this.foes.push(e);
    return e;
  }
  fx(o: Spot, target: Spot, spell: number) {
    if (this.effects.length < 72)
      this.effects.push({
        x: o.x,
        z: o.z,
        target: { x: target.x, z: target.z },
        spell,
        remaining: 0.21,
      });
  }
  damage(e: Foe, power: number, spell: number) {
    e.hp -=
      power *
      (1 + 0.045 * this.level) *
      (1 + 0.18 * this.spells[6]) *
      (this.random() < 0.09 * this.spells[14] ? 2 : 1) *
      (e.slow > 0 ? 1 + 0.4 * this.spells[17] : 1);
    e.flash = 0.11;
    this.fx(this, e, spell);
  }
  cast(i: number) {
    const rank = this.spells[i],
      reach = 7 + this.spells[8];
    if (!rank || this.cooldown[i] > 0) return;
    const near = this.foes
      .filter((e) => e.hp > 0 && distance(this, e) < reach)
      .sort((a, b) => distance(a, this) - distance(b, this));
    if (!near.length) return;
    let hit = 0,
      last = near[0];
    const angle = Math.atan2(last.z - this.z, last.x - this.x);
    for (const e of near) {
      const d = distance(e, this),
        phase = Math.atan2(e.z - this.z, e.x - this.x);
      if (i === 0 && hit >= rank) break;
      if (i === 1 && d > 4 + rank) break;
      if (i === 2 && (distance(e, last) > 4 || hit >= rank + 2)) continue;
      if (i === 3 && (d > 3.3 || Math.cos((phase - this.time * 3) * 3) < 0.25))
        continue;
      if (i === 4 && d > 3 + rank) break;
      if (i === 5 && Math.cos(angle - phase) < 0.965) continue;
      if (i === 1) e.slow = 1 + this.spells[13] * 0.6;
      this.damage(e, [10, 4, 6, 8, 15, 15][i] * (1 + rank * 0.22), i);
      last = e;
      hit++;
    }
    if (hit) {
      this.cooldown[i] =
        [0.65, 2.2, 1.75, 0.3, 2.8, 1.4][i] / (1 + 0.12 * this.spells[7]);
      this.cue("spell", i);
    }
  }
  hurt(amount: number, e?: Foe) {
    if (this.shield > 0) return;
    this.hp = Math.max(0, this.hp - amount / (1 + 0.12 * this.spells[18]));
    this.shield = this.cfg.grace;
    if (e && this.spells[15]) this.damage(e, this.spells[15] * 20, 4);
    this.cue("hurt", 0);
  }
  choose(slot: number) {
    const u = this.choices[slot];
    if (u === undefined) return;
    this.spells[u]++;
    this.choices = [];
    if (u === 10) {
      this.hp += 24;
      this.max += 24;
    }
    if (u === 12) this.hp = Math.min(this.hp + 40, this.max);
    this.cue("pick", u);
  }
  levelup() {
    this.xp -= this.threshold;
    this.level++;
    // After the opening choices, alternate drafts with free rank-ups.
    // Strengthen a spell already selected by the player.
    if (this.level >= 5 && this.level % 2 === 1) {
      const first = Math.floor(this.level / 2) % schools.length;
      for (let j = 0; j < schools.length; j++) {
        const k = (first + j) % schools.length;
        if (this.spells[k] > 0 && this.spells[k] < 5) {
          this.spells[k]++;
          this.cue("mastery", k);
          return;
        }
      }
    }
    const pool = this.spells
      .map((_, k) => k)
      .filter(
        (k) =>
          this.spells[k] < 5 &&
          (k !== 12 || this.hp < this.max - 12) &&
          (![13, 17].includes(k) || this.spells[1]),
      );
    for (let i = 0; i < 3; i++) {
      const choices =
        i === 0 && pool.some((k) => k < 6) ? pool.filter((k) => k < 6) : pool;
      const u = choices[Math.floor(this.random() * choices.length)];
      this.choices.push(u);
      pool.splice(pool.indexOf(u), 1);
    }
    this.cue("level", this.level);
  }
  step(x: number, z: number) {
    if (this.over || this.choices.length) return;
    const dt = 1 / 60;
    this.time += dt;
    this.spawn -= dt;
    this.zone -= dt;
    this.shield -= dt;
    const v =
      (this.cfg.speed * (1 + 0.12 * this.spells[9])) /
      Math.max(1, Math.hypot(x, z));
    const f = 1 - Math.exp(-dt * (this.map === 1 ? 5 : this.cfg.friction));
    this.dx += (x * v - this.dx) * f;
    this.dz += (z * v - this.dz) * f;
    this.x += this.dx * dt;
    this.z += this.dz * dt;
    if (this.spawn <= 0 && this.foes.length < 72) {
      const qty = this.foes.some((e) => e.kind >= 8)
        ? 2
        : Math.min(4, 1 + Math.floor(this.time / 38));
      const a = this.random() * tau;
      for (let i = 0; i < qty && this.foes.length < 84; i++)
        this.enemy(
          Math.floor(
            this.random() * Math.min(8, 1 + Math.floor(this.time / 9)),
          ),
          a + i * 2.4,
          9 + this.random() * 2,
        );
      this.spawn = Math.max(0.46, 0.76 - this.time * 0.0018);
    }
    this.runeStep();
    if (
      this.nextBoss < guardians.length &&
      this.time >= guardians[this.nextBoss]
    ) {
      this.enemy(8 + this.nextBoss++, 0, 8);
      this.cue("boss", this.nextBoss);
    }
    if (this.zone <= 0 && this.time > 8) {
      this.hazards.push({
        x: this.x,
        z: this.z,
        radius: this.map === 2 ? 3.3 : 2.6,
        wait: 1.65,
        active: 1.2,
      });
      this.zone = this.map === 2 ? 4 : 8;
    }
    for (let k = 0; k < 6; k++) {
      this.cooldown[k] -= dt;
      this.cast(k);
    }
    for (let i = this.effects.length - 1; i >= 0; i--)
      if ((this.effects[i].remaining -= dt) <= 0) this.effects.splice(i, 1);
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.wait -= dt;
      if (h.wait > 0) continue;
      if (distance(h, this) < h.radius) this.hurt(this.cfg.damage);
      if ((h.active -= dt) <= 0) this.hazards.splice(i, 1);
    }
    for (let i = this.foes.length - 1; i >= 0; i--) {
      const e = this.foes[i],
        k = e.kind;
      if (e.hp <= 0) {
        this.ko++;
        this.score += k >= 8 ? 500 : e.elite ? 90 : 15;
        if (k >= 8) {
          this.bosses++;
          this.hp = Math.min(this.max, this.hp + 20);
        }
        if (k === 5 && this.foes.length < 83) {
          this.enemy(1, 2, 4);
          this.enemy(1, 5, 4);
        }
        this.hp = Math.min(this.max, this.hp + 0.33 * this.spells[16]);
        this.gems.push({ x: e.x, z: e.z });
        this.foes.splice(i, 1);
        continue;
      }
      e.age += dt;
      e.slow -= dt;
      e.flash -= dt;
      e.prepare -= dt;
      const d = distance(e, this);
      if (d > 16 && k < 8) {
        this.foes.splice(i, 1);
        continue;
      }
      let a = Math.atan2(this.z - e.z, this.x - e.x);
      let speed =
        [1.5, 3.5, 2.25, 1.4, 1.8, 1.5, 1, 2.7, 2.5, 2.1, 3.4][k] *
        (e.elite ? 1.24 : 1) *
        (e.slow > 0 ? 0.4 : 1);
      if (k >= 8 && d > 6) speed = Math.max(speed, d * 1.18);
      if (k === 2) a += Math.sin(e.age * 4) * 0.93;
      if (k === 7) a += 0.9 * Math.cos(e.age);
      if (this.map === 2 && k === 1) speed *= 1.16;
      if (this.map === 0 && k === 5) e.slow = Math.max(e.slow, 0.15);
      if (k === 3 && d < 6) speed = 0;
      if ((k === 4 || k === 3 || k >= 8) && e.prepare <= 0) {
        if (e.telegraph === 0) {
          e.telegraph = 0.94;
          e.aim = { x: this.x, z: this.z };
        }
        if (e.telegraph > 0) {
          e.telegraph -= dt;
          speed = 0;
          if (e.telegraph <= 0 && (k === 3 || k === 9 || k === 10)) {
            for (let n = 0; n <= (k === 9 ? 4 : 0); n++)
              this.hazards.push({
                ...e.aim,
                x: e.aim.x + Math.sin(n * 2) * 3,
                radius: 1.65,
                wait: 0.35,
                active: 0.42,
              });
          }
        } else {
          if (k !== 3 && k !== 9) {
            speed = 8;
            a = Math.atan2(e.aim.z - e.z, e.aim.x - e.x);
          }
          e.telegraph -= dt;
          if (e.telegraph < -0.55) {
            e.telegraph = 0;
            e.prepare = 2.1;
          }
        }
      }
      e.x += Math.cos(a) * speed * dt;
      e.z += Math.sin(a) * speed * dt;
      if (d < (k >= 8 ? 1.45 : 0.78))
        this.hurt(k >= 8 ? 20 : this.cfg.damage, e);
    }
    while (this.gems.length > 150) this.gems.shift();
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i],
        d = distance(g, this);
      if (d > 18) {
        this.gems.splice(i, 1);
        continue;
      }
      if (d < 5.6 + this.spells[11] * 1.4) {
        g.x += (this.x - g.x) * 0.26;
        g.z += (this.z - g.z) * 0.26;
      }
      if (d < 0.55) {
        this.xp += 1.55 + this.spells[19] * 0.15;
        this.gems.splice(i, 1);
        this.cue("gem", 0);
      }
    }
    if (this.xp >= this.threshold && !this.over) this.levelup();
  }
}
