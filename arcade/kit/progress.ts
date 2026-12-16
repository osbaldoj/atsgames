import type { Listing } from "./library";
import type { Profile } from "./profile";
import type { Copy } from "./core";
import checkpoints from "../checkpoints.json";

type Read = (key: string) => string | null;
const readLocal: Read = (key) => localStorage.getItem(key);
function moveCount(id: string, read: Read = readLocal, slot = 0) {
  try {
    const current = read("ats.board.2." + id);
    if (current) {
      const match = JSON.parse(current);
      if (
        Array.isArray(match?.turns) &&
        match.turns.length > 0 &&
        match.turns.length <= 2000
      )
        return match.turns.length as number;
    }
    const data = JSON.parse(
      read("ats.classic.1." + id + (slot ? "." + slot : "")) ?? "null",
    );
    const valid =
      Number.isSafeInteger(data?.seed) &&
      Array.isArray(data.log) &&
      data.log.length > 0 &&
      data.log.length <= 8000 &&
      data.log.every(
        (n: number) => Number.isInteger(n) && n >= 0 && n <= 10000,
      );
    if (!valid) return 0;
    // Multi-tap games can report the number of committed turns while
    // preserving their original input history and legacy save format.
    const moves = data.committedMoves;
    return Number.isSafeInteger(moves) && moves >= 0 && moves <= data.log.length
      ? (moves as number)
      : (data.log.length as number);
  } catch {
    return 0;
  }
}
export function hasMoves(id: string, read: Read = readLocal, slot = 0) {
  return moveCount(id, read, slot) > 0;
}
export function checkpoint(g: Listing, p: Profile, t: Copy, read?: Read) {
  const options = g.modes ?? [{ id: g.id, label: [] }];
  const ids = [
    ...new Set([
      ...p.recent.filter((id) => options.some((m) => m.id === id)),
      ...options.map((m) => m.id),
    ]),
  ];
  if (g.classic) {
    for (const id of ids) {
      const count = moveCount(id, read, p.games[id]?.classicSlot);
      if (!count) continue;
      const m = options.find((m) => m.id === id)!;
      return {
        id,
        label: [
          m.label[+(p.language === "es")],
          count +
            " " +
            (count === 1 ? t("move", "movimiento") : t("moves", "movimientos")),
        ]
          .filter(Boolean)
          .join(" · "),
      };
    }
    return;
  }
  const rule = checkpoints[g.id as keyof typeof checkpoints],
    values = p.games[g.id];
  if (!rule || !values || !(values[rule.key] > 0)) return;
  const n = Math.floor(values[rule.key]) + rule.offset;
  return {
    id: g.id,
    label: t(rule.label[0], rule.label[1]).replace("{n}", String(n)),
  };
}
export function lastPlayed(p: Profile, id: string, t: Copy) {
  const time = p.games[id]?.lastPlayed;
  if (!time || time > Date.now() || time < 0) return "";
  const minutes = Math.floor((Date.now() - time) / 60000);
  if (minutes === 0) return t("Just now", "Ahora");
  const interval =
    minutes < 60
      ? minutes + " min"
      : minutes < 1440
        ? Math.floor(minutes / 60) + " h"
        : Math.floor(minutes / 1440) + " d";
  return t(interval + " ago", "Hace " + interval);
}
export function stats(g: Listing, p: Profile, t: Copy) {
  const v = p.games[g.id];
  if (!v) return "";
  return [
    lastPlayed(p, g.id, t),
    v.activeSeconds >= 60
      ? Math.floor(v.activeSeconds / 60) + " min " + t("played", "de juego")
      : "",
    v.victories ? t("Wins", "Victorias") + " · " + v.victories : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
