import { companionNames } from "./companion";
const day = 86400000;
const dateKey = (now: number) => Math.floor(now / day);
export const tier = (xp: number) =>
  Math.floor(Math.sqrt(Math.max(0, xp) / 80)) + 1;
export const key = "ats.arcade.v1";
// Indices are persisted in guest saves. Only append new entries.
export const avatars = [
  ...["Orbit", "Comet", "Nova", "Eclipse", "Aurora", "Solar"].map(
    (name, index) => ({ name, level: Math.max(1, index - 1), suit: null }),
  ),
  ...companionNames.map((name, suit) => ({
    name,
    level: suit === 0 ? 1 : 4 + suit,
    suit,
  })),
];
export const finalAvatarLevel = Math.max(...avatars.map((a) => a.level));
function blank(language: string) {
  return {
    version: 2,
    language,
    graphics: "auto",
    volume: 0.48,
    music: 0.34,
    sfx: 0.86,
    motion: "system",
    favorites: [] as string[],
    recent: [] as string[],
    games: {} as Record<string, Record<string, number>>,
    options: {} as Record<string, { sensitivity: number; music: boolean }>,
    nickname: "",
    includeName: false,
    avatar: 0,
    xp: 0,
    challengeDay: -1,
    streakDay: -1,
    streak: 0,
    completed: [] as string[],
    calendar: [] as number[],
    seconds: 0,
    played: 0,
    unlockedAt: {} as Record<string, number>,
    unlocks: [] as string[],
    activity: {} as Record<string, number>,
    daily: { period: -1, ids: [] as string[] },
    weekly: { period: -1, ids: [] as string[] },
  };
}
export type Profile = ReturnType<typeof blank>;
export function migrate(raw: string | null, language: string): Profile {
  const data = blank(language);
  try {
    const old = JSON.parse(raw || "null");
    if (!old || ![1, 2].includes(old.version)) return data;
    for (const k of Object.keys(data) as (keyof Profile)[]) {
      const val = old[k];
      if (
        val == null ||
        typeof val !== typeof data[k] ||
        Array.isArray(val) !== Array.isArray(data[k])
      )
        continue;
      if (k === "unlockedAt") {
        data.unlockedAt = Object.fromEntries(
          Object.entries(val).filter(
            ([, time]) =>
              Number.isSafeInteger(time) &&
              Number(time) > 0 &&
              Number(time) <= Date.now(),
          ),
        ) as Record<string, number>;
        continue;
      }
      if (k === "calendar") {
        if (Array.isArray(val))
          data.calendar = val.filter(Number.isSafeInteger).slice(-31);
        continue;
      }
      if (Array.isArray(val) && val.some((v) => typeof v !== "string"))
        continue;
      if (k === "daily" || k === "weekly") {
        if (!Array.isArray(val.ids) || !Number.isInteger(val.period)) continue;
      }
      Object.assign(data, { [k]: val });
    }
    for (const k of ["volume", "music", "sfx"] as const)
      data[k] = Math.min(1, Math.max(data[k], 0));
    // Drop malformed nested records while preserving unrelated saves.
    for (const [id, g] of Object.entries(data.games)) {
      if (!g || typeof g !== "object" || Array.isArray(g)) {
        delete data.games[id];
        continue;
      }
      for (const [name, n] of Object.entries(g))
        if (!Number.isFinite(n)) delete g[name];
    }
    for (const [id, pref] of Object.entries(data.options)) {
      if (
        !pref ||
        typeof pref.music !== "boolean" ||
        !Number.isFinite(pref.sensitivity)
      )
        delete data.options[id];
      else pref.sensitivity = Math.min(1.5, Math.max(0.5, pref.sensitivity));
    }
    data.xp = Math.max(0, Math.floor(data.xp));
    data.version = 2;
    if (!avatars[data.avatar]) data.avatar = 0;
    if (data.language !== "es") data.language = "en";
  } catch {}
  return data;
}
export function periods(p: Profile, now: number) {
  const d = dateKey(now),
    w = Math.floor((d + 3) / 7);
  if (d > p.daily.period) p.daily = { period: d, ids: [] };
  if (w > p.weekly.period) p.weekly = { period: w, ids: [] };
}
export const badges = [
  ["first", "First minute", "Primer minuto"],
  ["three", "Play three different games", "Prueba tres juegos"],
  ["record", "Set a personal best", "Supera una marca"],
  ["five", "Play five minutes in one run", "Juega cinco minutos seguidos"],
  ["sudoku", "Complete a number grid", "Completa una cuadrícula"],
  ["mate", "Checkmate", "Jaque mate"],
  ["win", "First victory", "Primera victoria"],
  ["coins", "100 highway coins", "100 monedas en carretera"],
  ["ace", "Hole in one", "Hoyo en uno"],
  ["miner", "Find a lost orbital relay", "Encuentra una baliza perdida"],
  ["sail", "Escape the archipelago", "Escapa del archipiélago"],
  ["collection", "Play eight games", "Juega ocho títulos"],
  [
    "signal-chapter",
    "Finish a Last Signal chapter",
    "Completa un capítulo de Last Signal",
  ],
  ["signal-master", "Finish Last Signal", "Completa Last Signal"],
  ["beacon", "Beacon keeper", "Guardián del faro"],
  ["chess-win", "First chess win", "Primera victoria en ajedrez"],
  ["black-win", "Win with black", "Gana con negras"],
  ["unaided", "Win without hints", "Gana sin pistas"],
  [
    "board-daily",
    "Complete a daily board challenge",
    "Completa un reto diario de mesa",
  ],
  ["board-five", "Win five board games", "Gana en cinco juegos de mesa"],
  ["puzzle-ten", "Solve ten puzzles", "Resuelve diez problemas"],
  ["jump-chain", "Double jump in Checkers", "Doble salto en damas"],
  ...["Pip", "Luna", "Bolt", "Sage", "Nova", "Orion", "Singularity"].map(
    (name) => ["rival-" + name, "Beat " + name, "Vence a " + name],
  ),
];
export class Session {
  seconds = 0;
  private paid = 0;
  private active = 0;
  get activeSeconds() { return this.active; }
  private qualified = false;
  private count = false;
  constructor(
    public id: string,
    private player: Profile,
    private announce: (name: string) => void,
    private titleOf: (id: string) => string = (id) => id,
  ) {}
  award(id: string, points = 35) {
    const p = this.player;
    if (p.unlocks.includes(id)) return;
    p.unlocks.push(id);
    p.unlockedAt[id] = Date.now();
    p.xp += points;
    this.announce(id);
  }
  advance(dt: number, now = Date.now(), engaged = true) {
    const p = this.player,
      id = this.id;
    this.seconds += dt;
    if (!engaged) return;
    p.seconds += dt;
    const stats = (p.games[id] ??= {});
    stats.activeSeconds = (stats.activeSeconds || 0) + dt;
    this.active += dt;
    if (!this.count && this.active >= 5) {
      this.count = true;
      p.played++;
    }
    if (this.active >= 20 && !this.qualified) {
      this.qualified = true;
      periods(p, now);
      p.activity[id] = (p.activity[id] || 0) + 1;
      for (const [period, target, bonus] of [
        [p.daily, 2, 30],
        [p.weekly, 4, 90],
      ] as const) {
        if (
          period.ids.some(
            (previous) => this.titleOf(previous) === this.titleOf(id),
          )
        )
          continue;
        period.ids.push(id);
        if (period.ids.length === target) {
          p.xp += bonus;
          this.announce(target === 2 ? "daily" : "weekly");
        }
      }
      const titles = new Set(Object.keys(p.activity).map(this.titleOf));
      if (titles.size >= 8) this.award("collection", 90);
      if (titles.size >= 3) this.award("three", 45);
    }
    if (
      id === "voxel-golf" &&
      this.active % 1 < dt &&
      !p.unlocks.includes("ace") &&
      Object.keys(p.games[id] ?? {}).some(
        (k) => /^hole[0-9]+$/.test(k) && p.games[id][k] === 1,
      )
    )
      this.award("ace", 55);
    if (id === "space-miner" && p.games[id]?.ruins) this.award("miner", 60);
    if (p.seconds >= 60) this.award("first", 20);
    if (this.active >= 300) this.award("five", 65);
    const highway = p.games["highway-outlaws"];
    if ((highway?.lifetime ?? highway?.coins ?? 0) >= 100)
      this.award("coins", 80);
    if (p.games["island-tycoon"]?.beacon) this.award("beacon", 65);
    // At most five paid minutes per session. Pauses do not call advance.
    if (this.active >= (this.paid + 1) * 60 && this.paid < 5) {
      p.xp += 8;
      this.paid++;
    }
  }
  finish(record: boolean, victory: boolean) {
    if (this.active < 5) return;
    if (record) this.award("record", 35);
    if (victory && this.id === "island-survivor") this.award("sail", 60);
    if (victory && ["number-grid", "mini-grid"].includes(this.id))
      this.award("sudoku", 55);

    if (victory) this.award("win", 45);
  }
}
