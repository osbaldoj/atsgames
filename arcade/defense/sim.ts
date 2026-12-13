// Cell coordinates run left to right. The view transposes the map on phones.
export type V = { x: number; y: number };
export const point = (cell: number): V => ({
  x: cell % 10,
  y: Math.floor(cell / 10),
});
export const dist = (a: V, b: V) => Math.hypot(a.x - b.x, a.y - b.y);
function trail(line: number[]) {
  const path = [point(line[0])];
  for (const end of line.slice(1)) {
    const b = point(end);
    let a = path.at(-1)!;
    if (a.x !== b.x && a.y !== b.y) throw Error("Diagonal lane");
    while (a.x !== b.x || a.y !== b.y) {
      a = { x: a.x + Math.sign(b.x - a.x), y: a.y + Math.sign(b.y - a.y) };
      path.push(a);
    }
  }
  return path;
}
const map = (name: string, es: string, biome: number, ...lanes: number[][]) => {
  const paths = lanes.map(trail);
  const road = new Set(paths.flat().map((p) => p.x + p.y * 10));
  const pads = Array.from({ length: 70 }, (_, i) => i).filter(
    (i) => !road.has(i) && paths.flat().some((c) => dist(point(i), c) <= 1),
  );
  return { name, es, biome, paths, pads, road };
};
export const maps = [
  map("Sunbell Vale", "Valle Solar", 0, [30, 32, 12, 16, 56, 58, 38, 39]),
  map(
    "Amber Orchard",
    "Huerta Ámbar",
    1,
    [10, 14, 54, 57, 17, 19],
    [50, 52, 32, 34, 54, 57, 17, 19],
  ),
  map(
    "Icebridge",
    "Puente de Hielo",
    2,
    [50, 53, 13, 18, 48, 49],
    [10, 11, 31, 36, 16, 18, 48, 49],
  ),
  map(
    "Moonfen",
    "Marisma Lunar",
    3,
    [30, 33, 13, 17, 37, 39],
    [30, 33, 53, 57, 37, 39],
  ),
  map(
    "Thornwall",
    "Espinar",
    0,
    [0, 2, 42, 44, 14, 18, 58, 59],
    [60, 64, 44, 46, 16, 18, 58, 59],
  ),
  map(
    "Copper Gate",
    "Portal de Cobre",
    1,
    [20, 23, 53, 57, 17, 19],
    [60, 61, 11, 15, 55, 57, 17, 19],
  ),
  map(
    "Frostfall",
    "Cascada Helada",
    2,
    [10, 14, 54, 58, 38, 39],
    [50, 52, 22, 27, 37, 39],
    [0, 6, 36, 39],
  ),
  map(
    "Starfall Keep",
    "Castillo Estelar",
    3,
    [0, 3, 53, 57, 37, 39],
    [60, 61, 11, 16, 36, 39],
    [30, 32, 22, 25, 45, 48, 38, 39],
  ),
];
type Rune = {
  name: string;
  es: string;
  color: string;
  cost: number;
  range: number;
  damage: number;
  period: number;
  kind: "swift" | "burst" | "slow" | "storm" | "sun" | "wind";
};
export const runes: Rune[] = [
  {
    name: "Spark",
    es: "Chispa",
    color: "#f8c442",
    cost: 50,
    range: 2.1,
    damage: 10,
    period: 0.52,
    kind: "swift",
  },
  {
    name: "Ember",
    es: "Brasa",
    color: "#ff764a",
    cost: 85,
    range: 2.15,
    damage: 22,
    period: 1.24,
    kind: "burst",
  },
  {
    name: "Glacier",
    es: "Hielo",
    color: "#49ecf9",
    cost: 65,
    range: 2,
    damage: 7,
    period: 0.68,
    kind: "slow",
  },
  {
    name: "Cloud",
    es: "Nube",
    color: "#e8abff",
    cost: 95,
    range: 2.35,
    damage: 12,
    period: 0.94,
    kind: "storm",
  },
  {
    name: "Sun",
    es: "Sol",
    color: "#fff1a4",
    cost: 110,
    range: 3.15,
    damage: 54,
    period: 1.55,
    kind: "sun",
  },
  {
    name: "Gale",
    es: "Viento",
    color: "#8cffb1",
    cost: 70,
    range: 2.65,
    damage: 8,
    period: 0.43,
    kind: "wind",
  },
];
function breed(
  name: string,
  es: string,
  color: string,
  hp: number,
  speed: number,
  trait = "",
) {
  return { name, es, color, hp, speed, trait };
}
export const types = [
  breed("Jelly", "Gota", "#b864db", 34, 1),
  breed("Sprig", "Brote", "#6ee18b", 25, 1.6),
  breed("Boulder", "Roca", "#9096bb", 91, 0.74, "shell"),
  breed("Moth", "Polilla", "#fee590", 47, 1.33, "air"),
  breed("Druid", "Druida", "#e2fff7", 75, 0.94, "heal"),
  breed("Fox", "Zorro", "#ff8660", 44, 1.82),
  breed("Crystal", "Cristal", "#73d9ff", 65, 1.05, "ice"),
  breed("Shell", "Coraza", "#feae53", 139, 0.8, "shell"),
  breed("Wisp", "Luz", "#69f7ca", 63, 1.66, "air"),
  breed("Spirit", "Espíritu", "#ff94bd", 115, 1.17, "heal"),
  breed("Oak King", "Rey Roble", "#dca967", 405, 0.75, "king"),
  breed("Sky Queen", "Reina Celeste", "#7bafff", 510, 0.82, "king"),
  breed("Night Lord", "Señor Lunar", "#cd70fa", 730, 0.77, "king"),
];
const formations = [
  [0],
  [0, 1],
  [0, 1, 2],
  [3, 1, 0],
  [2, 4, 1],
  [5, 4, 2, 3],
  [6, 5, 7, 1],
  [7, 8, 9, 5],
  [4, 8, 7, 9, 6],
];
export type Tower = V & {
  cell: number;
  kind: number;
  path: number;
  level: number;
  cool: number;
  spent: number;
};
export type Mob = V & {
  type: number;
  lane: number;
  travel: number;
  life: number;
  max: number;
  chill: number;
  flash: number;
};
export type Pulse = { from: V; to: V; color: string; radius: number };
export const range = (tower: Tower) =>
  runes[tower.kind].range + (tower.path === 2 ? tower.level * 0.48 : 0);
export const upgrade = (tower: Tower) =>
  Math.round(runes[tower.kind].cost * (0.6 + 0.32 * tower.level));
export class Valley {
  readonly map;
  readonly goal;
  coins = 175;
  lives = 10;
  wave = 0;
  tick = 0;
  kills = 0;
  charge = 1;
  towers: Tower[] = [];
  mobs: Mob[] = [];
  active = false;
  result = 0;
  private pending: number[] = [];
  private wait = 0;
  private sent = 0;
  constructor(
    public stage: number,
    public endless = false,
    private pulse: (p: Pulse) => void = () => {},
  ) {
    this.map = maps[stage];
    this.goal = 6 + Math.floor(stage / 2);
    this.coins += this.map.paths.length * 30 + this.stage * 6;
  }
  checkpoint() {
    const data: Record<string, number> = {
      kdWave: this.wave + 1,
      kdLife: this.lives,
      kdCoins: this.coins,
      kdKills: this.kills,
      kdCharge: this.charge,
      kdEndless: +this.endless,
      kdSent: this.sent,
      valley: this.stage,
    };
    for (const cell of this.map.pads) data["slot" + cell] = 0;
    for (const tower of this.towers)
      data["slot" + tower.cell] =
        100 * (tower.kind + 1) + 10 * tower.path + tower.level;
    return data;
  }
  restore(data: Record<string, number>) {
    if (
      !Number.isInteger(data.kdWave) ||
      data.kdWave < 1 ||
      data.kdWave > 100 ||
      data.valley !== this.stage ||
      !Number.isInteger(data.kdLife) ||
      data.kdLife <= 0 ||
      data.kdLife > 10 ||
      !(data.kdCoins >= 0)
    )
      return;
    this.endless = !!data.kdEndless;
    if (!this.endless && data.kdWave > this.goal) return;
    this.coins = 1e6;
    for (const cell of this.map.pads) {
      const packed = data["slot" + cell];
      if (!packed) continue;
      if (!this.build(cell, Math.floor(packed / 100) - 1)) continue;
      for (let i = 0; i < Math.min(packed % 10, 2); i++)
        this.enhance(cell, Math.floor(packed / 10) % 10);
    }
    this.wave = data.kdWave - 1;
    this.lives = data.kdLife;
    this.coins = data.kdCoins;
    this.kills = data.kdKills || 0;
    this.charge = data.kdCharge ?? 1;
    this.sent = data.kdSent || 0;
  }
  get score() {
    return (
      this.kills * 25 +
      Math.max(0, this.wave - Number(this.active)) * 150 +
      (this.result > 0 ? this.lives * 100 : 0)
    );
  }
  get plan() {
    const rank = Math.min(
      formations.length - 1,
      this.wave + Math.floor(this.stage / 4),
    );
    const deck = formations[rank];
    const list = Array.from(
      { length: 7 + this.wave * 2 + Math.floor(this.stage / 2) },
      (_, i) => deck[i % deck.length],
    );
    if (this.endless ? (this.wave + 1) % 5 === 0 : this.wave + 1 === this.goal)
      list.splice(
        Math.floor(list.length * 0.55),
        0,
        10 +
          (this.endless
            ? Math.floor(this.wave / 5) % 3
            : Math.floor(this.stage / 3)),
      );
    return list;
  }
  begin() {
    if (this.result || this.active || !this.towers.length) return false;
    this.pending = this.plan;
    this.wait = 0;
    this.wave++;
    this.active = true;
    return true;
  }
  build(cell: number, kind: number) {
    const r = runes[kind];
    if (
      this.result ||
      !this.map.pads.includes(cell) ||
      !r ||
      this.coins < r.cost ||
      this.towers.some((u) => u.cell === cell)
    )
      return false;
    this.towers.push({
      ...point(cell),
      kind,
      cell,
      path: 0,
      level: 0,
      cool: 0,
      spent: r.cost,
    });
    this.coins -= r.cost;
    return true;
  }
  enhance(cell: number, branch: number) {
    const u = this.towers.find((a) => a.cell === cell);
    if (
      !u ||
      this.result ||
      u.level >= 2 ||
      ![1, 2].includes(branch) ||
      (u.path && u.path !== branch) ||
      this.coins < upgrade(u)
    )
      return false;
    const cost = upgrade(u);
    u.path = branch;
    u.level++;
    u.spent += cost;
    this.coins -= cost;
    return true;
  }
  sell(cell: number) {
    const u = this.towers.findIndex((t) => t.cell === cell);
    if (u < 0 || this.result) return;
    this.coins += Math.floor(this.towers.splice(u, 1)[0].spent * 0.7);
    if (!this.towers.length)
      this.coins = Math.max(this.coins, Math.min(...runes.map((r) => r.cost)));
  }
  freeze() {
    if (!this.active || this.result || this.charge < 1 || !this.mobs.length)
      return false;
    this.charge = 0;
    for (const m of this.mobs) m.chill = 5;
    return true;
  }
  private spawn(type: number) {
    const lane = this.sent++ % this.map.paths.length;
    const life =
      types[type].hp *
      (1 + this.stage * 0.05 + (this.wave - 1) * 0.148) *
      (this.wave > 9 ? 1.2 ** (this.wave - 9) : 1);
    this.mobs.push({
      ...this.map.paths[lane][0],
      type,
      lane,
      life,
      max: life,
      chill: 0,
      travel: 0,
      flash: 0,
    });
  }
  step(dt: number) {
    if (this.result || !this.active) return;
    this.tick += dt;
    this.wait -= dt;
    this.charge = Math.min(1, this.charge + dt / 18);
    if (this.wait <= 0 && this.pending.length) {
      this.spawn(this.pending.shift()!);
      this.wait = Math.max(0.45, 0.85 - 0.038 * this.wave);
    }
    for (const m of this.mobs) {
      const r = types[m.type],
        path = this.map.paths[m.lane];
      m.travel += dt * r.speed * (m.chill > 0 ? 0.38 : 1);
      m.chill = Math.max(0, m.chill - dt);
      m.flash = Math.max(0, m.flash - dt);
      if (m.travel >= path.length - 1) {
        this.lives = Math.max(0, this.lives - (r.trait === "king" ? 5 : 1));
        m.life = 0;
        continue;
      }
      const j = Math.floor(m.travel),
        a = path[j],
        b = path[j + 1],
        q = m.travel - j;
      m.x = a.x + (b.x - a.x) * q;
      m.y = a.y + (b.y - a.y) * q;
      if (r.trait === "heal")
        for (const s of this.mobs)
          if (s !== m && s.life > 0 && dist(m, s) < 1.4)
            s.life = Math.min(s.max, s.life + dt * 5);
    }
    for (const u of this.towers) {
      u.cool -= dt;
      if (u.cool > 0) continue;
      const r = runes[u.kind],
        far = range(u);
      let target: Mob | undefined,
        remaining = Infinity;
      for (const m of this.mobs) {
        if (
          m.life <= 0 ||
          dist(u, m) > far ||
          (types[m.type].trait === "air" && r.kind === "burst")
        )
          continue;
        const d = this.map.paths[m.lane].length - m.travel;
        if (d < remaining) {
          target = m;
          remaining = d;
        }
      }
      if (!target) continue;
      u.cool = r.period * (u.path === 2 ? 1 - 0.13 * u.level : 1);
      let jumps = 0;
      for (const m of this.mobs) {
        const trait = types[m.type].trait;
        if (m.life <= 0) continue;
        if (m !== target) {
          if (r.kind === "burst") {
            if (dist(m, target) > 1.12 || trait === "air") continue;
          } else if (r.kind === "storm") {
            if (dist(m, target) > 1.6 || jumps >= 2) continue;
            jumps++;
          } else continue;
        }
        const power = r.damage * (u.path === 1 ? 1 + 0.74 * u.level : 1);
        m.life -=
          power *
          (trait === "shell" && r.kind !== "sun"
            ? 0.72
            : trait === "air" && r.kind === "wind"
              ? 2.4
              : 1);
        m.flash = 0.08;
        if (r.kind === "slow" && trait !== "ice")
          m.chill = Math.max(m.chill, 1.55);
        this.pulse({
          from: u,
          to: { x: m.x, y: m.y },
          color: r.color,
          radius: r.kind === "burst" ? 1.1 : 0.25,
        });
        if (m.life <= 0) {
          this.kills++;
          this.coins += types[m.type].trait === "king" ? 55 : 6;
        }
      }
    }
    for (let i = this.mobs.length - 1; i >= 0; i--)
      if (this.mobs[i].life <= 0) this.mobs.splice(i, 1);
    if (!this.lives) this.result = -1;
    else if (!this.pending.length && !this.mobs.length) {
      this.active = false;
      this.coins += 42 + this.stage * 2;
      if (!this.endless && this.wave >= this.goal) this.result = 1;
    }
  }
}
