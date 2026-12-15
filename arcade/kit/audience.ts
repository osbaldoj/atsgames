import type { EventName } from "./telemetry";

const endpoint = "/games/audience";
const options: RequestInit = {
  credentials: "omit",
  referrerPolicy: "no-referrer",
  cache: "no-store",
  redirect: "error",
};
export async function automaticAllowed() {
  try {
    const res = await fetch(endpoint, {
      ...options,
      signal: AbortSignal.timeout(5000),
    });
    return res.ok && (await res.json()).automatic === true;
  } catch {
    return false;
  }
}

// Only the active round lives in memory. An ambiguous response must never
// be retried because daily counters have no per-player or per-run keys.
export function anonymousRound(game: string, elapsed: () => number) {
  let started = false,
    closed = false,
    reported = 0,
    sentStart = false;
  function send(kind: "start" | "time" | "end" | "exit", seconds: number) {
    void fetch(endpoint, {
      ...options,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ game, kind, seconds }),
    }).catch(() => {});
  }
  return (name: EventName, allowed: boolean) => {
    if (closed) return;
    if (name === "game_start") started = true;
    const terminal =
      name === "game_end" ||
      name === "game_abandoned" ||
      name === "game_error" ||
      name === "game_exit";
    if (terminal) closed = true;
    if (!allowed || !started || !navigator.onLine) return;
    if (!sentStart) {
      send("start", 0);
      sentStart = true;
    }
    if (!terminal && name !== "game_pause" && name !== "fps") return;
    const delta = Math.min(86400, Math.floor(elapsed()) - reported);
    if (!terminal && delta < (name === "game_pause" ? 1 : 20)) return;
    reported += Math.max(0, delta);
    send(
      terminal ? (name === "game_end" ? "end" : "exit") : "time",
      Math.max(0, delta),
    );
  };
}
