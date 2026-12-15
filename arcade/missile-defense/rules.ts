import { Stage, pos, action, dist, type Point } from "../quick/series";
import { W, H, clamp, dirs, dx, dy, type Touch } from "../quick/model";
import {
  rules as r,
  waves,
  survival,
  makeWave,
  cityX,
  choices,
  opening,
  prompt,
  tint,
  size,
  type Kind,
} from "./balance";

type Drop = Point & { kind: Kind; city: number; vx: number; vy: number };
type Field = Point & {
  age: number;
  duration: number;
  radius: number;
  echo: boolean;
  chain: { count: number };
};
export function extent(f: Field) {
  const t = f.age / f.duration;
  return 9 + (f.radius - 9) * Math.min(1, t * 2.6, (1 - t) * 4);
}
export abstract class Defense extends Stage {
  endless = false;
  rngState = this.seed >>> 0;
  starTime = 0;
  transition = 0;
  repaired = -1;
  private generated?: { round: number; data: ReturnType<typeof makeWave> };
  get started() {
    return this.phase !== "ready";
  }
  get record() {
    return this.endless ? "survivalBest" : "best";
  }
  get sector() {
    return this.endless
      ? 1 + (Math.floor((this.round - 1) / survival.chapter) % 3)
      : Math.floor((this.round - 1) / 2);
  }
  get progress() {
    return (
      this.t("Wave ", "Oleada ") +
      this.round +
      (this.endless ? "  ∞" : "/" + waves.length)
    );
  }
  pick(n: number) {
    const roll = this.random();
    this.rngState = roll * 2 ** 32;
    return Math.floor(roll * n);
  }
  cursor = { ...opening };
  keyboard = false;
  cities = Array<number>(r.cities).fill(r.health);
  drops: Drop[] = [];
  fields: Field[] = [];
  energy = r.capacity;
  upgrades = { width: 0, power: 0, bonus: 0 };
  get radius() {
    return r.shield.radius + r.shield.growth * this.upgrades.width;
  }
  get rate() {
    return r.recharge + r.rechargeBoost * this.upgrades.power;
  }
  get wave() {
    if (!this.endless) return waves[this.round - 1];
    if (this.generated?.round !== this.round)
      this.generated = {
        round: this.round,
        data: makeWave(this.seed, this.round),
      };
    return this.generated.data;
  }
  get alive() {
    return this.cities.filter(Boolean).length;
  }
  get damaged() {
    return this.cities.indexOf(Math.min(...this.cities));
  }
  makeRewards() {
    const index = this.damaged,
      repair = this.cities[index] < r.health;
    return [
      {
        title: this.t("Wide shield", "Escudo amplio"),
        desc:
          this.t("Radius", "Radio") +
          " +" +
          r.shield.growth +
          " · " +
          this.radius +
          " → " +
          (this.radius + r.shield.growth),
        icon: "◎",
      },
      {
        title: this.t("Fast charge", "Carga rápida"),
        desc:
          this.t("One charge", "Una carga") +
          " · " +
          (1 / this.rate).toFixed(2) +
          " → " +
          (1 / (this.rate + r.rechargeBoost)).toFixed(2) +
          " s",
        icon: "ϟ",
      },
      repair
        ? {
            title:
              this.t("Repair ", "Reparar ") +
              [
                this.t("left city", "la izquierda"),
                this.t("center city", "el centro"),
                this.t("right city", "la derecha"),
              ][index],
            desc:
              this.t("Health", "Vidas") +
              " · " +
              this.cities[index] +
              " → " +
              Math.min(r.health, this.cities[index] + r.repair),
            icon: "+",
          }
        : {
            title: this.t("Chain bonus", "Bono de cadena"),
            desc:
              this.t("From the second catch", "Desde el segundo acierto") +
              "  +" +
              r.chainBonus,
            icon: "×",
          },
    ];
  }
  rewards = this.makeRewards();
  phase: "ready" | "playing" | "choice" | "done" = "ready";
  elapsed = 0;
  beat = 0;
  choice = 0;
  delay = 0;
  chill = 0;
  empty = 0;
  combo = 0;
  comboTime = 0;
  bestChain = 0;
  hits = 0;
  bonus = 0;
  damage = Array<number>(r.cities).fill(0);
  constructor(...args: ConstructorParameters<typeof Stage>) {
    super(...args);
    this.drop("plasma", opening.x - 18, opening.y - 11, 0);
    this.drop("plasma", opening.x + 21, opening.y - 34, 1);
    this.refresh();
  }
  refresh() {
    this.status = this.progress;
    this.hint =
      this.phase === "ready" && this.endless
        ? this.t(
            "Catch stars to repair a city. Survive as long as you can.",
            "Atrapa estrellas para reparar ciudades. Resiste todo lo que puedas.",
          )
        : this.phase === "ready"
          ? this.t(
              "Keep one city alive. Tap the plasma or use arrows and Space.",
              "Salva al menos una ciudad. Toca el plasma o usa flechas y Espacio.",
            )
          : this.phase === "choice"
            ? this.t(
                "Pick one upgrade. Tap it or use arrows and Space.",
                "Elige una mejora. Tócala o usa flechas y Espacio.",
              )
            : this.t(...this.wave.tip);
  }
  key(a: string) {
    if (this.over || this.transition) return;
    const d = dirs.indexOf(a);
    if (this.phase === "choice") {
      if (d >= 0)
        this.choice =
          (this.choice + dx[d] + dy[d] + this.rewards.length) %
          this.rewards.length;
      if (action(a)) this.choose(this.choice);
      return;
    }
    if (d < 0 && !action(a)) return;
    this.keyboard = true;
    if (d >= 0) this.move(dx[d] * r.moveStep, dy[d] * r.moveStep);
    if (action(a)) this.protect(this.cursor.x, this.cursor.y);
  }
  move(x: number, y: number) {
    this.cursor.x = clamp(this.cursor.x + x, 5, W - 5);
    this.cursor.y = clamp(this.cursor.y + y, r.ceiling, r.floor);
  }
  pointer(k: Touch, x: number, y: number) {
    if (this.over || this.transition || x < 0 || x > W || y < 0 || y > H)
      return;
    if (this.phase === "choice") {
      const i = Math.floor((y - choices.top) / choices.stride);
      if (
        i < 0 ||
        i >= this.rewards.length ||
        y - choices.top - i * choices.stride > choices.height ||
        x < choices.x ||
        x > choices.x + choices.width
      )
        return;
      if (k === "hover") this.choice = i;
      if (k === "start") this.choose(i);
      return;
    }
    if (k !== "start" || y < r.ceiling - 12) return;
    const tutorial =
      this.phase === "ready" &&
      !this.keyboard &&
      ((x >= prompt.x - 6 &&
        x <= prompt.x + prompt.width + 6 &&
        y >= prompt.y - 6 &&
        y <= prompt.y + prompt.height + 6) ||
        Math.hypot(x - opening.x, y - opening.y) <= r.shield.radius + 8);
    this.keyboard = false;
    this.cursor = tutorial ? { ...opening } : pos(x, Math.min(r.floor, y));
    this.protect(this.cursor.x, this.cursor.y);
  }
  choose(i: number) {
    if (this.phase !== "choice" || this.delay > 0) return;
    if (i === 0) this.upgrades.width++;
    else if (i === 1) this.upgrades.power++;
    else if (i === 2) {
      const j = this.damaged;
      if (this.cities[j] < r.health)
        this.cities[j] = Math.min(r.health, this.cities[j] + r.repair);
      else this.upgrades.bonus += r.chainBonus;
    } else return;
    this.round++;
    this.beat = this.elapsed = this.chill = this.comboTime = this.empty = 0;
    this.energy = r.capacity;
    this.damage.fill(0);
    this.phase = "playing";
    this.play();
    this.refresh();
    this.sound(800);
  }
  protect(x: number, y: number) {
    if (this.energy < 1) {
      this.empty = 0.46;
      this.sound(155);
      return;
    }
    this.play();
    if (this.phase === "ready") {
      this.phase = "playing";
      this.refresh();
    }
    this.empty = 0;
    this.energy--;
    this.fields.push({
      x,
      y,
      age: 0,
      duration: r.shield.duration,
      radius: this.radius,
      echo: false,
      chain: { count: 0 },
    });
    this.sound(395);
  }
  private target(except = -1) {
    const available = this.cities.flatMap((n, i) =>
      n && i !== except ? [i] : [],
    );
    return available.length ? available[this.pick(available.length)] : except;
  }
  private drop(kind: Kind, x: number, y: number, city = this.target()) {
    const friendly = kind === "ice" || kind === "star";
    const vy =
      this.wave.speed * (friendly ? 0.75 : kind === "shard" ? 1.12 : 1);
    const vx = friendly ? 0 : ((cityX(city) - x) * vy) / (r.floor - y);
    this.drops.push({ kind, x, y, city, vx, vy });
  }
  private spawn() {
    const group = this.wave.groups[this.beat++];
    const x = 60 + this.pick(W - 120),
      y = r.ceiling;
    if (group === "scatter") {
      this.drop("plasma", 32 + this.pick(64), y);
      this.drop("plasma", W - 32 - this.pick(64), y);
    } else if (group === "pair" || group === "trio") {
      const target = this.target();
      this.drop("plasma", x - 21, y, target);
      this.drop("plasma", x + 21, y + 14, target);
      if (group === "trio") this.drop("plasma", x + 50, y, this.target(target));
    } else this.drop(group === "solo" ? "plasma" : group, x, y);
  }
  private catchDrop(b: Drop, f: Field) {
    const { x, y, kind } = b;
    if (kind === "star") {
      this.repaired = this.cities[this.damaged] < r.health ? this.damaged : -1;
      if (this.repaired >= 0) this.cities[this.repaired]++;
      else this.energy = r.capacity;
      this.starTime = survival.feedback;
      this.hit(r.score.star, x, y, tint.star);
      this.sound(980);
      return;
    }
    if (kind === "ice") {
      this.chill = r.chill;
      this.hit(r.score.ice, x, y, tint.ice);
      return;
    }
    const count = ++f.chain.count;
    const mult =
      Math.min(count, r.chainCap) + (count > 1 ? this.upgrades.bonus : 0);
    this.hits++;
    this.bestChain = Math.max(this.bestChain, count);
    if (count > 1) {
      this.combo = mult;
      this.comboTime = 0.95;
    }
    this.hit(r.score[kind] * mult, x, y, tint[kind]);
    this.fields.push({ x, y, age: 0, ...r.echo, echo: true, chain: f.chain });
  }
  private advance(dt: number) {
    this.elapsed += dt;
    if (
      this.beat < this.wave.groups.length &&
      this.elapsed >=
        (this.beat + (this.round === 1 ? 0.65 : 0)) * this.wave.beat
    )
      this.spawn();
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const b = this.drops[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const field = this.fields.find(
        (f) => dist(b, f) <= extent(f) + size[b.kind],
      );
      if (field) this.catchDrop(b, field);
      else if (b.kind === "twin" && b.y >= r.splitY) {
        this.drop("shard", b.x - 8, b.y, b.city);
        this.drop("shard", b.x + 8, b.y, this.target(b.city));
        this.sound(245);
      } else if (b.y < r.floor) continue;
      else if (b.kind !== "ice" && b.kind !== "star" && this.cities[b.city]) {
        this.cities[b.city]--;
        this.damage[b.city] = 0.55;
        this.hit(0, cityX(b.city), r.floor, tint.plasma);
      }
      this.drops.splice(i, 1);
    }
  }
  private complete() {
    this.bonus = this.alive * r.cityBonus;
    this.score += this.bonus;
    this.fields.length = this.drops.length = 0;
    this.active = false;
    if (this.alive && this.endless) {
      this.round++;
      this.elapsed =
        this.beat =
        this.comboTime =
        this.empty =
        this.chill =
        this.starTime =
          0;
      this.damage.fill(0);
      this.energy = r.capacity;
      this.transition = survival.intermission;
      this.active = true;
      this.refresh();
      this.sound(720);
      return;
    }
    if (!this.alive || this.round === waves.length) {
      this.phase = "done";
      this.status =
        this.progress +
        " · " +
        this.t("Cities ", "Ciudades ") +
        this.alive +
        "/" +
        r.cities +
        " · " +
        this.t("Best chain ", "Mejor cadena ") +
        this.bestChain;
      this.end(this.alive > 0);
    } else {
      this.phase = "choice";
      this.rewards = this.makeRewards();
      this.delay = r.choiceDelay;
      this.choice = 0;
      this.refresh();
      this.sound(720);
    }
  }
  step(dt: number, h = 0, v = 0) {
    if (this.over) return;
    if (this.transition) {
      this.transition = Math.max(0, this.transition - dt);
      return;
    }
    this.starTime = Math.max(0, this.starTime - dt);
    if (this.phase === "choice") {
      this.delay = Math.max(0, this.delay - dt);
      if (!this.delay && this.damage.some(Boolean)) this.damage.fill(0);
      return;
    }
    if (h || v) {
      this.keyboard = true;
      this.move(h * r.moveSpeed * dt, v * r.moveSpeed * dt);
    }
    if (!this.active) return;
    this.energy = Math.min(r.capacity, this.energy + this.rate * dt);
    this.chill = Math.max(0, this.chill - dt);
    this.comboTime = Math.max(0, this.comboTime - dt);
    this.empty = Math.max(0, this.empty - dt);
    for (let i = 0; i < this.damage.length; i++)
      this.damage[i] = Math.max(0, this.damage[i] - dt);
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i];
      f.age += dt;
      if (f.age >= f.duration) this.fields.splice(i, 1);
    }
    this.advance(dt * (this.chill ? r.slowRate : 1));
    if (
      !this.alive ||
      (this.beat === this.wave.groups.length &&
        !this.drops.some((b) => b.kind !== "ice"))
    )
      this.complete();
  }
  snapshot() {
    return {
      ...super.snapshot(),
      endless: this.endless,
      transition: this.transition,
      starTime: this.starTime,
      phase: this.phase,
      energy: this.energy,
      cities: this.cities,
      drops: this.drops,
      beat: this.beat,
      choice: this.choice,
      upgrades: this.upgrades,
      bestChain: this.bestChain,
      hits: this.hits,
      chill: this.chill,
      cursor: this.cursor,
    };
  }
}
