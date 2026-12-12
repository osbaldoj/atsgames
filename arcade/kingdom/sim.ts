import { terrain, type MapData } from "./maps";
export const profiles = [
  { delay: 4.8, threshold: 6, gold: 1, fortify: false },
  { delay: 3.4, threshold: 2, gold: 2, fortify: true },
  { delay: 2.65, threshold: 0, gold: 4, fortify: false },
];
type Outpost = { team: number; units: number; level: number };
type March = { team: number; from: number; to: number; n: number; p: number };
export const cost = (level: number) => level * 12;
export const sendSize = (units: number) => Math.floor(units * 0.68);
export class Realm {
  sites;
  bases: Outpost[];
  waves: March[] = [];
  gold = [0, 12, 12];
  elapsed = 0;
  next = 5;
  winner = 0;
  constructor(
    public map: MapData,
    public solo = true,
    public crossing = 1.85,
  ) {
    this.sites = terrain(map);
    this.bases = this.sites.map(({ kind }) => ({
      team: kind === "B" ? 1 : kind === "R" ? 2 : 0,
      level: 1,
      units:
        kind === "B"
          ? map.blue
          : kind === "R"
            ? map.red
            : kind === "H"
              ? 7
              : kind === "G"
                ? 5
                : 3,
    }));
  }
  order(team: number, from: number, to: number) {
    const base = this.bases[from];
    if (!base || base.team !== team || this.winner) return false;
    if (from === to) {
      const price = cost(base.level);
      if (base.level === 3 || this.gold[team] < price) return false;
      this.gold[team] -= price;
      base.level++;
      return true;
    }
    const n = sendSize(base.units);
    if (
      !this.sites[from].links.includes(to) ||
      n < 1 ||
      this.waves.length >= 40
    )
      return false;
    base.units -= n;
    this.waves.push({ team, from, to, n, p: 0 });
    return true;
  }
  strength(i: number) {
    const b = this.bases[i];
    return b.units + (b.level - 1) * 2 + (this.sites[i].kind === "H" ? 2 : 0);
  }
  bot(team: number, profile = this.map.profile) {
    const policy = profiles[profile];
    // Relay reserves down the shortest friendly path to a contested bridge.
    const depth = this.bases.map((b) => (b.team === team ? Infinity : 0));
    const queue = depth.flatMap((d, i) => (d ? [] : [i]));
    for (const i of queue)
      for (const j of this.sites[i].links)
        if (depth[j] === Infinity) {
          depth[j] = depth[i] + 1;
          queue.push(j);
        }
    let from = -1,
      to = -1,
      best = -Infinity;
    this.bases.forEach((b, i) => {
      if (b.team !== team) return;
      if (
        b.level < 3 &&
        this.gold[team] >= cost(b.level) &&
        (policy.fortify || this.gold[team] > 26) &&
        this.order(team, i, i)
      )
        return;
      this.sites[i].links.forEach((j) => {
        const dest = this.bases[j];
        const ally = dest.team === team;
        const frontier =
          depth[j] < depth[i] || (depth[j] === 1 && dest.units < b.units * 0.4);
        const force = sendSize(b.units);
        if (force < 2 || (!ally && force < this.strength(j) + policy.threshold))
          return;
        const desirability = ally
          ? frontier
            ? force * 0.6 - dest.units * 0.1
            : -Infinity
          : force -
            this.strength(j) +
            (dest.team ? 2 : 5) +
            (this.sites[j].kind === "G" ? policy.gold : 0);
        if (desirability > best) {
          best = desirability;
          from = i;
          to = j;
        }
      });
    });
    if (to !== -1) this.order(team, from, to);
  }
  step(dt: number) {
    if (this.winner) return;
    this.elapsed += dt;
    this.bases.forEach((b, i) => {
      if (b.team) {
        const k = this.sites[i].kind;
        if (b.units < 45 * b.level)
          b.units +=
            dt * (0.75 + 0.42 * (b.level - 1)) * (k === "F" ? 1.45 : 1);
        this.gold[b.team] = Math.min(
          100,
          this.gold[b.team] + dt * (k === "G" ? 1.1 : 0.31),
        );
      }
    });
    if (this.solo && this.elapsed > this.next) {
      this.next += profiles[this.map.profile].delay;
      this.bot(2);
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.p += dt / this.crossing;
      if (w.p >= 1) {
        const b = this.bases[w.to];
        if (b.team === w.team) b.units += w.n;
        else if (w.n > this.strength(w.to)) {
          b.units = w.n - this.strength(w.to);
          b.team = w.team;
          b.level = 1;
        } else b.units = Math.max(0, b.units - w.n);
        this.waves.splice(i, 1);
      }
    }
    for (let team = 1; team <= 2; team++)
      if (
        !this.bases.some((b) => b.team === team) &&
        !this.waves.some((w) => w.team === team)
      )
        this.winner = 3 - team;
  }
  state() {
    return {
      bases: this.bases,
      waves: this.waves,
      gold: this.gold,
      elapsed: this.elapsed,
      winner: this.winner,
    };
  }
}
// Guest-side guard against partial, old-format or corrupt host frames.
export function isFrame(
  value: unknown,
  r: Realm,
): value is ReturnType<Realm["state"]> {
  const s = value as ReturnType<Realm["state"]>;
  const valid = (n: number, max: number) =>
    Number.isFinite(n) && n >= 0 && n <= max;
  const team = (x: number) => x === 1 || x === 2;
  return (
    !!s &&
    typeof s === "object" &&
    Array.isArray(s.bases) &&
    s.bases.length === r.bases.length &&
    s.bases.every(
      (b) =>
        b &&
        (b.team === 0 || team(b.team)) &&
        valid(b.units, 1e9) &&
        [1, 2, 3].includes(b.level),
    ) &&
    Array.isArray(s.gold) &&
    s.gold.length === 3 &&
    s.gold.every((g) => valid(g, 100)) &&
    Array.isArray(s.waves) &&
    s.waves.length <= 40 &&
    s.waves.every(
      (w) =>
        w &&
        Number.isInteger(w.from) &&
        r.sites[w.from]?.links.includes(w.to) &&
        team(w.team) &&
        valid(w.p, 1) &&
        valid(w.n, 1e9),
    ) &&
    [0, 1, 2].includes(s.winner) &&
    valid(s.elapsed, 1e9) &&
    s.elapsed >= r.elapsed
  );
}
