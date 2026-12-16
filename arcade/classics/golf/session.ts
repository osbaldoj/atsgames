import type { Copy, GameContext } from "../../kit/core";
import {
  classic,
  course,
  daily,
  dayNumber,
  deal,
  draw,
  legal,
  rules,
  setup,
  type Deal,
  type Table,
} from "./model";
const legacy = "ats.classic.1.card-run";
export const keyFor = (slot: number, variant?: string) =>
  legacy +
  (variant
    ? "." + variant
    : slot === daily
      ? ".today"
      : slot > 0
        ? ".hole" + slot
        : "");
export const bestKey = (slot: number) => "golfStars" + slot;
export function initialSlot(ctx: GameContext) {
  if (ctx.variant) return classic;
  const slot = ctx.saved.golfSlot;
  if (slot === classic || slot === daily || course[slot - 1]) return slot;
  try {
    if (localStorage.getItem(legacy)) return classic;
  } catch {}
  return 1;
}
export type Resume = { seed: number; log: number[]; day?: number };
export function restore(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") as Resume | null;
  } catch {
    return null;
  }
}
// A short replay is the only persisted state. Undo also recovers the chain and draw count.
export function session(
  d: Deal,
  t: Copy,
  variant = false,
  data?: Resume | null,
  day = dayNumber(),
) {
  let table = setup(d),
    log: number[] = [],
    future: number[] = [],
    past: Table[] = [];
  function move(i: number) {
    if (table.end || !Number.isInteger(i) || i < 0 || i > draw) return false;
    const next = structuredClone(table);
    if (rules.play(next, i, t) !== 1) return false;
    next.steps++;
    past.push(table);
    log.push(i);
    table = next;
    return true;
  }
  if (
    data &&
    Number.isSafeInteger(data.seed) &&
    Array.isArray(data.log) &&
    data.log.length <= 52 &&
    ((d.slot === classic && !variant) || data.seed === d.seed) &&
    (d.slot !== daily || data.day === day)
  ) {
    const original = d;
    d = { ...d, seed: data.seed };
    table = setup(d);
    if (!data.log.every(move) || table.end) {
      d = original;
      table = setup(d);
      log = [];
      past = [];
    }
  }
  const replay = (length = log.length): Resume => ({
    seed: d.seed,
    log: log.slice(0, length),
    ...(d.slot === daily ? { day } : {}),
  });
  return {
    deal: d,
    get table() {
      return table;
    },
    get canRedo() {
      return !!future.length;
    },
    play(i: number) {
      if (!move(i)) return false;
      future = [];
      return true;
    },
    undo() {
      if (!past.length) return false;
      table = past.pop()!;
      future.push(log.pop()!);
      return true;
    },
    redo() {
      return !!future.length && move(future.pop()!);
    },
    replay,
    recovery() {
      // Skip forced plays, including draws made with no available card.
      for (let i = past.length - 1; i >= 0; i--) {
        if (legal(past[i]).some((n) => n !== log[i])) return replay(i);
      }
    },
    save(key: string) {
      try {
        if (table.end || !table.steps) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(replay()));
        return true;
      } catch {
        return false;
      }
    },
  };
}
export type Run = ReturnType<typeof session>;
