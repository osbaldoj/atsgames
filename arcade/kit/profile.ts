const day = 86400000;
const dateKey = (now: number) => Math.floor(now / day);
export const tier = (xp: number) =>
  Math.floor(Math.sqrt(Math.max(0, xp) / 80)) + 1;
export const key = "ats.arcade.v1";
export const avatars = ["Orbit", "Comet", "Nova", "Eclipse", "Aurora", "Solar"];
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
    avatar: 0,
    xp: 0,
    seconds: 0,
    played: 0,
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
      if (Array.isArray(val) && val.some((v) => typeof v !== "string"))
        continue;
      if (k === "daily" || k === "weekly") {
        if (!Array.isArray(val.ids) || !Number.isInteger(val.period)) continue;
      }
      Object.assign(data, { [k]: val });
    }
    for (const k of ["volume", "music", "sfx"] as const)
      data[k] = Math.min(1, Math.max(data[k], 0));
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
  ["win", "First victory", "Primera victoria"],
  ["coins", "100 highway coins", "100 monedas en carretera"],
  ["beacon", "Light the beacon", "Enciende el faro"],
];
export class Session {
  seconds = 0;
  private paid = 0;
  private qualified = false;
  private count = false;
  constructor(
    public id: string,
    private player: Profile,
    private announce: (name: string) => void,
  ) {}
  private award(id: string, points: number) {
    const p = this.player;
    if (p.unlocks.includes(id)) return;
    p.unlocks.push(id);
    p.xp += points;
    this.announce(id);
  }
  advance(dt: number, now = Date.now()) {
    const p = this.player,
      id = this.id;
    this.seconds += dt;
    p.seconds += dt;
    if (!this.count && this.seconds >= 5) {
      this.count = true;
      p.played++;
    }
    if (this.seconds >= 20 && !this.qualified) {
      this.qualified = true;
      periods(p, now);
      p.activity[id] = (p.activity[id] || 0) + 1;
      for (const [period, target, bonus] of [
        [p.daily, 2, 30],
        [p.weekly, 4, 90],
      ] as const) {
        if (period.ids.includes(id)) continue;
        period.ids.push(id);
        if (period.ids.length === target) {
          p.xp += bonus;
          this.announce(target === 2 ? "daily" : "weekly");
        }
      }
      if (Object.keys(p.activity).length >= 3) this.award("three", 45);
    }
    if (p.seconds >= 60) this.award("first", 20);
    if (this.seconds >= 300) this.award("five", 65);
    if ((p.games["highway-outlaws"]?.coins ?? 0) >= 100)
      this.award("coins", 80);
    if (p.games["island-tycoon"]?.beacon) this.award("beacon", 65);
    // At most five paid minutes per session. Pauses do not call advance.
    if (this.seconds >= (this.paid + 1) * 60 && this.paid < 5) {
      p.xp += 8;
      this.paid++;
    }
  }
  finish(record: boolean, victory: boolean) {
    if (this.seconds < 5) return;
    if (record) this.award("record", 35);
    if (victory) this.award("win", 45);
  }
}
