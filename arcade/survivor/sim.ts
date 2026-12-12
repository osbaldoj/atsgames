export type Point = { x: number; z: number };
export type Label = [string, string];
export const materials: Label[] = [
  ["Wood", "Madera"],
  ["Stone", "Roca"],
  ["Jade", "Jade"],
  ["Fish", "Pez"],
];
export const isles = [
  { x: 0, z: 0, r: 5.3, name: ["Palm cay", "Isla Palma"] },
  { x: 12, z: 0, r: 4.7, name: ["Jade reef", "Bahía jade"] },
  { x: 12, z: -11, r: 4.8, name: ["Orchid cove", "Cala orquídea"] },
];
export type Job = Point & { kind: number; unlock: number; region: number };
export type Plan = Job & { name: Label; need: number[] };
function plan(
  name: Label,
  x: number,
  z: number,
  need: number[],
  region = 0,
): Plan {
  return { name, x, z, need, region, kind: 4, unlock: 0 };
}
export const plans = [
  plan(["Light a fire", "Enciende la fogata"], 0, -1, [2, 2]),
  plan(["Craft hatchet", "Crea hacha"], -2, 1, [2, 1]),
  plan(["Bridge east", "Puente al este"], 4, 0, [4, 1]),
  plan(["Craft pick", "Crea pico"], 11, 1.8, [2, 3], 1),
  plan(["Make rod", "Crea caña"], 13.8, 0.55, [1, 0, 1], 1),
  plan(["Bridge north", "Puente al norte"], 12, -3.4, [2, 0, 2], 1),
  plan(["Raise shelter", "Arma refugio"], 11, -12.35, [3, 1, 0, 1], 2),
  plan(["Launch sailboat", "Zarpa en velero"], 15.6, -10.7, [4, 1, 2, 3], 2),
];
const node = (
  kind: number,
  x: number,
  z: number,
  region = 0,
  unlock = [0, 0, 4, 5][kind] || 0,
): Job => ({ kind, x, z, unlock, region });
export const nodes = [
  node(0, -1.5, -2.8),
  node(0, 2.85, -1.7),
  node(0, -3.55, 0.1),
  node(0, 2, 2.55),
  node(1, 1.35, 1),
  node(1, -2.5, 2.65),
  node(1, 1.25, -3.35),
  node(0, 9.3, -1.6, 1),
  node(1, 10.75, -2.12, 1),
  node(1, 14, -2.15, 1),
  node(2, 14.85, -0.9, 1),
  node(2, 13, 2.6, 1),
  node(3, 12, 4.28, 1),
  node(0, 9.28, -10, 2),
  node(0, 13.5, -13.58, 2),
  node(0, 10, -13.65, 2),
  node(1, 12.75, -9.14, 2),
  node(2, 14.25, -11.99, 2),
  node(3, 8.16, -12.4, 2),
  node(5, -3.66, -1.95),
  node(5, 14.89, 1.92, 1),
  node(5, 12, -14.8, 2),
];
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const tuning = { speed: 4.6, friction: 22, reach: 1.85, regen: 8 };
export const gates = [0, 3, 6];
export class Castaway {
  x = 0;
  z = 0;
  vx = 0;
  vz = 0;
  time = 0;
  stage = 0;
  secrets = 0;
  stamina = 100;
  perfect = 0;
  angle = 0;
  walk = 0;
  catchTime = 0;
  busy = 0;
  stock = [0, 0, 0, 0];
  runs = 0;
  wait = nodes.map(() => 0);
  focus: Job | null = null;
  destination?: Job;
  via: Point[] = [];
  guide() {
    const o = this.goal;
    if (!o || this.focus) return;
    this.destination = o;
    this.via = [];
    // Classify the departure island before selecting bridge waypoints.
    // North of the first camp is still Palm Cay, despite sharing the
    // vertical coordinate of the second bridge.
    const onCay = this.x < (isles[0].x + isles[1].x) / 2;
    const onNorth = !onCay && this.z < (isles[1].z + isles[2].z) / 2;
    if (o.region > 0 && (onCay || (!onNorth && this.x < 8))) {
      if (this.x < 4) this.via.push({ x: 4, z: 0 });
      this.via.push({ x: 9, z: 0 });
    }
    if (o.region < 2 && !onCay && this.z < -3.5) {
      if (this.z < -7) this.via.push({ x: 12, z: -7.7 });
      this.via.push({ x: 12, z: -2.5 });
    }
    if (o.region === 2 && this.z > -7) {
      if (onCay || this.z > -3) this.via.push({ x: 12, z: -3 });
      this.via.push({ x: 12, z: -8 });
    }
    if (o.region === 0 && this.x > 4) {
      if (this.x > 8) this.via.push({ x: 8.5, z: 0 });
      this.via.push({ x: 3.5, z: 0 });
    }
  }
  move(dx: number, dz: number) {
    const o = this.destination;
    if (dx || dz) {
      this.destination = undefined;
      return [dx, dz];
    }
    if (!o) return [0, 0];
    const p = this.via[0] || o,
      d = dist(this, p);
    if (d < (this.via.length ? 0.36 : 0.62)) {
      if (this.via.length) this.via.shift();
      else {
        this.destination = undefined;
        this.vx = this.vz = 0;
        this.angle = Math.atan2(o.x - this.x, o.z - this.z);
      }
      return [0, 0];
    }
    return [(p.x - this.x) / d, (p.z - this.z) / d];
  }
  constructor(
    saved: Record<string, number> = {},
    public cue: (action: string, n: number, target: Job) => void = () => {},
    public cfg = tuning,
  ) {
    this.stage = saved.stage || 0;
    this.stamina = saved.stamina ?? 100;
    this.perfect = saved.perfect || 0;
    this.wait = this.wait.map((_, i) => saved["wait" + i] || 0);
    this.time = saved.time || 0;
    this.x = saved.x || 0;
    this.z = saved.z || 0;
    this.secrets = saved.secrets || 0;
    this.runs = saved.runs || 0;
    this.stock = this.stock.map((_, i) => saved["mat" + i] || 0);
    if (!this.passable(this.x, this.z)) {
      this.x = 0;
      this.z = 0;
    }
  }
  save() {
    const data: Record<string, number> = {
      stage: this.stage,
      stamina: this.stamina,
      time: this.time,
      perfect: this.perfect,
      x: this.x,
      z: this.z,
      secrets: this.secrets,
      runs: this.runs,
    };
    this.wait.forEach((n, i) => (data["wait" + i] = Math.max(0, n)));
    this.stock.forEach((n, i) => (data["mat" + i] = n));
    return data;
  }
  get complete() {
    return this.stage === plans.length;
  }
  get current() {
    return plans[this.stage];
  }
  get missing() {
    return this.current?.need.findIndex((n, i) => n > this.stock[i]) ?? -1;
  }
  get score() {
    return (
      this.stage * 100 +
      this.discoveries * 150 +
      this.perfect * 15 +
      Math.floor(this.stamina)
    );
  }
  get night() {
    return (1 - Math.cos(this.time * 0.083)) * 0.5;
  }
  get easy() {
    return this.runs < 1;
  }
  get rest() {
    return this.stage > 0 && this.stamina < 81 && dist(this, plans[0]) < 1.65;
  }
  get sweet() {
    return this.catchTime > 0.94 && this.catchTime < 1.19;
  }
  get discoveries() {
    return isles.filter((_, i) => this.secrets & (1 << i)).length;
  }
  passable(x: number, z: number) {
    return (
      isles.some(
        (a, i) => gates[i] <= this.stage && dist(a, { x, z }) < a.r - 0.21,
      ) ||
      (this.stage >= 3 && x >= 3 && x <= 10 && Math.abs(z) < 1.12) ||
      (this.stage >= 6 && Math.abs(x - 12) < 1.12 && z >= -10 && z <= -2)
    );
  }
  available(o: Job, i: number) {
    return (
      o.unlock <= this.stage &&
      gates[o.region] <= this.stage &&
      this.wait[i] <= 0 &&
      (o.kind !== 5 || !(this.secrets & (1 << o.region)))
    );
  }
  get nearby() {
    let choice: Job | null = null,
      best = this.cfg.reach;
    if (this.current && this.missing < 0 && dist(this, this.current) < best)
      return this.current;
    nodes.forEach((o, i) => {
      if (!this.available(o, i)) return;
      const d = dist(this, o);
      if (d < best) {
        choice = o;
        best = d;
      }
    });
    return choice as Job | null;
  }
  get goal() {
    const kind = this.missing;
    if (kind < 0) return this.current;
    return nodes
      .filter((o, i) => o.kind === kind && this.available(o, i))
      .sort((a, b) => dist(this, a) - dist(this, b))[0];
  }
  get bite() {
    return this.catchTime > 0.68 && this.catchTime < (this.easy ? 1.68 : 1.33);
  }
  act() {
    if (this.busy > 0 || this.complete) return;
    if (this.focus) {
      const o = this.focus;
      if (this.bite) {
        if (this.sweet) this.perfect++;
        this.gather(o);
      } else this.cue("miss", 3, o);
      this.focus = null;
      this.busy = 0.32;
      return;
    }
    const o = this.nearby;
    if (!o) {
      if (this.rest) {
        this.stamina = 100;
        this.busy = 0.6;
        this.cue("rest", 0, plans[0]);
        return;
      }
      this.guide();
      return;
    }
    this.destination = undefined;
    if (o.kind === 3) {
      this.focus = o;
      this.catchTime = 0;
      this.cue("cast", 3, o);
      return;
    }
    if (o.kind === 4) {
      this.current.need.forEach((n, i) => (this.stock[i] -= n));
      this.cue("build", this.stage++, o);
      this.busy = 0.69;
    } else this.gather(o);
  }
  gather(o: Job) {
    const k = o.kind;
    this.stamina = Math.max(
      0,
      Math.min(100, this.stamina + (k === 3 ? 22 : k === 5 ? 14 : -4)),
    );
    this.wait[nodes.indexOf(o)] =
      this.cfg.regen * (k === 3 ? 0.42 : k === 2 ? 0.75 : 1);
    this.busy = 0.35;
    if (k === 5) {
      this.secrets |= 1 << o.region;
      this.stock[0] += 2;
      this.stock[1] += 2;
    } else
      this.stock[k] +=
        k === 3 && this.sweet
          ? 2
          : (k === 0 && this.stage >= 2) || (k === 1 && this.stage >= 4)
            ? 3
            : k < 2
              ? 2
              : 1;
    this.cue("gather", k, o);
  }
  step(dx: number, dz: number) {
    const dt = 1 / 60;
    this.time += dt;
    this.busy -= dt;
    this.stamina = Math.max(0, this.stamina - dt * this.night * 0.36);
    for (let i = 0; i < this.wait.length; i++)
      if (this.wait[i] > 0) this.wait[i] -= dt;
    if (this.focus) {
      const before = this.bite;
      this.catchTime += dt;
      if (!before && this.bite) this.cue("bite", 3, this.focus);
      if (this.catchTime > (this.easy ? 1.68 : 1.33)) {
        this.cue("miss", 3, this.focus);
        this.focus = null;
      }
      return;
    }
    [dx, dz] = this.move(dx, dz);
    const f = 1 - Math.exp(-this.cfg.friction * dt);
    const v =
      (this.cfg.speed *
        (this.stamina > 0 ? 1 : 0.78) *
        (1 + this.discoveries * 0.06)) /
      Math.max(1, Math.hypot(dx, dz));
    this.vx += (dx * v - this.vx) * f;
    this.vz += (dz * v - this.vz) * f;
    if (this.passable(this.x + this.vx * dt, this.z)) this.x += this.vx * dt;
    if (this.passable(this.x, this.z + this.vz * dt)) this.z += this.vz * dt;
    const speed = Math.hypot(this.vx, this.vz);
    if (speed > 0.1) {
      this.angle = Math.atan2(this.vx, this.vz);
      this.walk += speed * dt * 3;
    }
  }
}
