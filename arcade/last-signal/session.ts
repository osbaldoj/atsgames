import { clamp } from "../quick/model";
import { campaign } from "./campaign";
import { generation, procedural } from "./generator";
import { chapters, difficulties, span, total } from "./chapters";
import { today } from "../kit/daily";
import type { Puzzle } from "./optics";

export type Mode =
  | "campaign"
  | "infinite"
  | "daily"
  | "attack"
  | "perfect"
  | "zen"
  | "custom"
  | "friend";
export const names: Record<Mode, [string, string]> = {
  campaign: ["Campaign", "Campaña"],
  infinite: ["Infinite", "Infinito"],
  daily: ["Daily Signal", "Señal diaria"],
  attack: ["Time Attack", "Contrarreloj"],
  perfect: ["Perfect Signal", "Señal perfecta"],
  zen: ["Zen", "Zen"],
  custom: ["Custom", "Personalizado"],
  friend: ["Duel", "Duelo"],
};
export type Custom = {
  seed: number;
  size: number;
  difficulty: number;
  theme: number;
};
export const historyLimit = 12;
export const intervals = [60, 120, 180];
export function parseCustom(query: string) {
  const parts = new URLSearchParams(query)
    .get("signal")
    ?.split(".")
    .map(Number);
  if (
    !new URLSearchParams(query).get("signal")?.match(/^\d+(?:\.\d+){4}$/) ||
    !parts ||
    parts.length !== 5 ||
    !parts.every(Number.isSafeInteger)
  )
    return;
  const [version, seed, size, difficulty, theme] = parts;
  if (
    version === generation &&
    seed >= 0 &&
    seed <= 0xffffffff &&
    [5, 6, 7].includes(size) &&
    difficulty >= 0 &&
    difficulty < difficulties.length &&
    theme >= 0 &&
    theme < chapters.length
  )
    return { seed, size, difficulty, theme };
}
export function link(p: Custom) {
  return (
    "?signal=" + [generation, p.seed, p.size, p.difficulty, p.theme].join(".")
  );
}
export const dailySpec = (day: number) => ({
  seed: Math.imul(day, 2654435761) >>> 0,
  size: 6,
  difficulty: 2 + (day % 3),
  theme: (day % (chapters.length - 1)) + 1,
});
export function stars(turns: number, par: number) {
  return turns === par ? 3 : turns <= par + 2 ? 2 : 1;
}
type Save = Record<string, number>;
export class Journey {
  mode: Mode = "campaign";
  index = 0;
  duration = 60;
  left = 60;
  combo = 0;
  chain = 0;
  difficulty = -1;
  custom: Custom = { seed: 1, size: 6, difficulty: 2, theme: 3 };
  day = today();
  paused = false;

  previousTheme = -1;
  save: (data: Save) => void = () => {};
  badge: (id: string) => void = () => {};
  constructor(
    public seed: number,
    public data: Save = {},
  ) {}
  get unlocked() {
    return clamp(Math.floor(this.data.signalOpen || 1), 1, total);
  }
  get progress() {
    return Array.from(
      { length: total },
      (_, i) => this.data["star" + i] || 0,
    ).reduce((a, b) => a + b, 0);
  }
  get timed() {
    return this.mode === "attack";
  }
  get fixed() {
    return this.mode === "daily" || this.mode === "friend";
  }
  get levelMode() {
    return this.mode === "campaign" || this.mode === "friend";
  }
  get recordKey() {
    return this.timed
      ? "rush" + this.duration
      : this.mode === "campaign"
        ? "signalCampaign"
        : this.mode === "daily"
          ? "dailyBest"
          : this.mode === "infinite"
            ? "streamRecord"
            : this.mode === "perfect"
              ? "perfectRecord"
              : "best";
  }

  write(values: Save) {
    Object.assign(this.data, values);
    this.save(values);
  }
  begin(mode: Mode, index = 0) {
    this.mode = mode;
    this.index = index;
    this.combo = this.chain = 0;
    this.left = this.duration;
    this.previousTheme = -1;
    if (mode === "campaign") this.write({ signalCurrent: index });
    if (mode === "infinite") {
      this.index = this.data.stream || 0;
      if (this.data.streamBase === undefined)
        this.write({ streamBase: this.seed >>> 0, streamVersion: generation });
      this.difficulty = this.data.streamFixed ?? -1;
    }
  }
  puzzle() {
    if (this.levelMode) return campaign(this.index);
    if (this.mode === "custom" || this.mode === "daily") {
      const p = this.mode === "daily" ? dailySpec(this.day) : this.custom;
      return procedural(p.seed, p.difficulty, p.size, p.theme);
    }
    const base = this.mode === "infinite" ? this.data.streamBase : this.seed;
    const seed = (base + Math.imul(this.index + 1, 0x9e3779b1)) >>> 0;
    const diff =
      this.mode === "zen"
        ? 1
        : this.mode === "infinite" && this.difficulty >= 0
          ? this.difficulty
          : Math.min(5, Math.floor(this.index / (this.timed ? 2 : 4)));
    const prev =
      this.mode === "infinite"
        ? (this.data.previousTheme ?? -1)
        : this.previousTheme;
    return procedural(seed, diff, 0, -1, prev);
  }
  restore(p: Puzzle) {
    if (
      this.mode !== "infinite" ||
      this.data.streamSeed !== p.seed ||
      this.data.streamVersion !== generation
    )
      return;
    const d = this.data;
    if (
      !Number.isSafeInteger(d.streamMask) ||
      d.streamMask < 0 ||
      d.streamMask >= 2 ** (p.nodes.length - p.links.length) ||
      p.solutions.some((s) => (d.streamMask & s.mask) === s.bits)
    )
      return;
    const history = Array.from(
      { length: Math.min(d.historyLength || 0, 64) },
      (_, i) => d["undo" + i],
    ).filter((i) => p.nodes.some(([cell]) => cell === i));
    return {
      history,
      mask: this.data.streamMask,
      turns: this.data.streamTurns,
      time: this.data.streamMs / 1000,
      hints: this.data.streamHints,
    };
  }
  checkpoint(
    p: Puzzle,
    mask: number,
    turns: number,
    time: number,
    hints: number,
    history: number[] = [],
  ) {
    if (this.mode === "infinite" && this.index === (this.data.stream ?? 0))
      this.write({
        ...Object.fromEntries(history.map((i, k) => ["undo" + k, i])),
        historyLength: history.length,
        streamMask: mask,
        streamSeed: p.seed,
        streamTurns: turns,
        streamMs: Math.round(time * 1000),
        streamHints: hints,
      });
  }
  solved(p: Puzzle, turns: number, time: number, hints: number) {
    const i = this.index,
      ms = Math.max(1, Math.round(time * 1000)),
      s = this.data;
    const best = (key: string, value: number) =>
      Math.min(s[key] || Infinity, value);
    const delta: Save = {};
    let points = Math.max(80, 450 - 10 * turns);
    switch (this.mode) {
      case "campaign": {
        delta["star" + i] = Math.max(s["star" + i] || 0, stars(turns, p.par));
        delta["moves" + i] = best("moves" + i, turns);
        delta["ms" + i] = best("ms" + i, ms);
        delta["hints" + i] = (s["hints" + i] || 0) + hints;
        delta.signalOpen = Math.min(total, Math.max(this.unlocked, i + 2));
        delta.signalCurrent = Math.min(i + 1, total - 1);
        delta.signalPoints =
          (s.signalPoints || 0) + Math.max(0, points - (s["pts" + i] || 0));
        delta["pts" + i] = Math.max(s["pts" + i] || 0, points);
        if ((i + 1) % span === 0) this.badge("signal-chapter");
        if (i === total - 1) this.badge("signal-master");
        break;
      }
      case "daily":
        delta.signalDaily =
          s.signalDay === this.day ? best("signalDaily", turns) : turns;
        delta.signalDay = this.day;
        delta.signalStreak =
          s.signalDay === this.day
            ? s.signalStreak
            : s.signalDay === this.day - 1
              ? (s.signalStreak || 0) + 1
              : 1;
        break;
      case "attack":
        this.combo = turns <= p.par + 1 ? this.combo + 1 : 0;
        this.chain++;
        points += Math.min(this.combo, 10) * 40;
        break;
      case "perfect":
        if (turns !== p.par) return 0;
        delta.perfectCount = (s.perfectCount || 0) + 1;
        break;
      case "infinite": {
        const slot = i % historyLimit;
        delta["seed" + slot] = p.seed;
        delta["size" + slot] = p.n;
        delta["theme" + slot] = p.theme;
        delta["diff" + slot] =
          this.difficulty < 0
            ? Math.min(5, Math.floor(i / 4))
            : this.difficulty;
        delta["turn" + slot] = turns;
        delta.stream = i + 1;
        delta.previousTheme = p.theme;
        delta.streamSeed = -1;
        delta.streamBest = Math.max(s.streamBest || 0, points);
        break;
      }
      case "custom":
      case "zen":
        return 0;
    }
    this.write(delta);
    return points;
  }
}
