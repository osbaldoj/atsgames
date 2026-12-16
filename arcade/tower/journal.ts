import { Stack } from "./sim";
import { planVersion, remix, stageSeed } from "./plans";
export const journalKey = "ats.tower.v" + planVersion;
export const starKey = (slot: number) => "towerStars" + slot;
export const slotKey = (slot: number) => journalKey + "." + slot;
export function readSlot() {
  try {
    const active = Number(localStorage.getItem(journalKey));
    if (Number.isInteger(active) && active >= 0 && active <= remix)
      return active;
  } catch {}
  return 0;
}
export function checkpoint(s: Stack, variant?: string) {
  try {
    if (!variant) localStorage.setItem(journalKey, String(s.stage));
    const key = variant ? journalKey + "." + variant : slotKey(s.stage);
    if (s.done) {
      localStorage.removeItem(key);
      return;
    }
    const { seed, history, slow, charges, brakes, phase, flight, dropX, cool } =
      s;
    localStorage.setItem(
      key,
      JSON.stringify({
        seed,
        history,
        slow,
        charges,
        brakes,
        phase,
        flight,
        dropX,
        cool,
      }),
    );
  } catch {}
}
export function restore(stage: number, raw: string | null) {
  try {
    const data = JSON.parse(raw || "null");
    if (
      !data ||
      !Number.isSafeInteger(data.seed) ||
      !Array.isArray(data.history) ||
      data.history.length > 4096
    )
      return;
    if (stage > 0 && stage < remix && data.seed !== stageSeed(stage)) return;
    const s = new Stack(data.seed, stage);
    for (const x of data.history) {
      if (!Number.isFinite(x) || Math.abs(x) > 3.8 || s.done) return;
      s.flight = 1;
      s.dropX = x;
      s.step(0);
    }
    if (
      s.done ||
      !Number.isFinite(data.phase) ||
      !Number.isFinite(data.flight) ||
      !Number.isFinite(data.cool) ||
      !Number.isFinite(data.dropX)
    )
      return;
    if (
      (data.flight !== -1 && (data.flight < 0 || data.flight >= 1)) ||
      data.cool < 0 ||
      data.cool > 0.15 ||
      Math.abs(data.dropX) > 3.8
    )
      return;
    if (
      typeof data.slow !== "boolean" ||
      !Number.isInteger(data.charges) ||
      data.charges < 0 ||
      data.charges > 2 ||
      !Number.isInteger(data.brakes) ||
      data.brakes < 0 ||
      data.brakes > s.count + 1
    )
      return;
    s.velocity = s.lean = 0;
    s.phase = data.phase;
    s.cool = data.cool;
    s.dropX = data.dropX;
    s.flight = data.flight;
    s.charges = data.charges;
    s.brakes = data.brakes;
    s.slow = data.slow;
    return s;
  } catch {
    return;
  }
}
export function savedRun(stage: number, variant?: string) {
  try {
    return restore(
      stage,
      localStorage.getItem(
        variant ? journalKey + "." + variant : slotKey(stage),
      ),
    );
  } catch {
    return;
  }
}
