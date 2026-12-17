import type { Variant } from "./variants";
import { levels, type Match, type Mode, type RecordState } from "./match";
import { total } from "./drills";
export type Stroke = {
  angle: number;
  power: number;
  side: number;
  top: number;
  placing: boolean;
  flying?: boolean;
};
type Rack = RecordState & { stroke?: Stroke };
const key = "ats.billiards.1";
export const slot = (mode: Mode, skill: number, variant: Variant = "eight") =>
  key +
  (variant === "eight" ? "" : "." + variant) +
  "." +
  mode +
  (mode === "cpu" ? "." + skill : "");
export const courseKey = key + ".academy.v1";
export function read<T>(name: string): T | undefined {
  try {
    return JSON.parse(localStorage.getItem(name) || "null") ?? undefined;
  } catch {
    return;
  }
}
export function write(name: string, value?: unknown) {
  try {
    if (value === undefined) localStorage.removeItem(name);
    else localStorage.setItem(name, JSON.stringify(value));
  } catch {}
}
export function rackFor(mode: Mode, skill: number, variant: Variant = "eight") {
  const active = read<Rack>(key);
  const s =
    active?.mode === mode &&
    (active.variant ?? "eight") === variant &&
    (mode !== "cpu" || active.skill === skill)
      ? active
      : read<Rack>(slot(mode, skill, variant));
  if (
    s &&
    s.mode === mode &&
    (s.variant ?? "eight") === variant &&
    Number.isSafeInteger(s.seed) &&
    Number.isInteger(s.skill) &&
    levels[s.skill]
  )
    return s;
}
export function storeRack(m: Match, stroke: Stroke) {
  if (m.table.rolling) return;
  const data = m.ended ? undefined : { ...m.pack(), stroke };
  write(slot(m.mode, m.skill, m.variant), data);
  write(key, data);
}
export function validStroke(s?: Stroke): s is Stroke {
  return (
    !!s &&
    Number.isFinite(s.angle) &&
    s.power >= 0.01 &&
    s.power <= 1 &&
    Number.isFinite(s.power) &&
    Number.isFinite(s.side) &&
    Number.isFinite(s.top) &&
    Math.hypot(s.side, s.top) <= 1.001
  );
}
export type Course = {
  index: number;
  day?: number;
  hint: boolean;
  attempts: number;
  stroke?: Stroke;
  won?: boolean;
};
export function readCourse(daily: boolean) {
  const c = read<Course>(courseKey + (daily ? ".daily" : ""));
  if (
    c &&
    Number.isInteger(c.index) &&
    c.index >= 0 &&
    c.index < total &&
    Number.isSafeInteger(c.attempts) &&
    c.attempts >= 0 &&
    (daily ? Number.isSafeInteger(c.day) : c.day === undefined)
  )
    return c;
}
export const courseSlot = (c: Course) =>
  courseKey + (c.day === undefined ? "" : ".daily");
