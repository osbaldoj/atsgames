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

type Kind =
  | "start"
  | "time"
  | "end"
  | "exit"
  | "effective"
  | "engaged"
  | "early"
  | "replay";
// Only buffer unsent anonymous increments in memory. Never retry an ambiguous POST.
export function anonymousRound(
  game: string,
  elapsed: () => number,
  restart = false,
  explicit = false,
) {
  let started = false,
    closed = false,
    reported = 0,
    sentStart = false,
    qualified = false,
    long = false;
  function send(kind: Kind, seconds = 0) {
    void fetch(endpoint, {
      ...options,
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        ...(explicit ? { "X-ATS-Totals": "opt-in" } : {}),
      },
      body: JSON.stringify({ game, kind, seconds }),
    }).catch(() => {});
  }
  let final: { name: EventName; seconds: number } | undefined;
  return (name: EventName, allowed: boolean) => {
    if (closed) return true;
    if (name === "game_start") started = true;
    if (!started) return false;
    const seconds = Math.max(0, Math.floor(elapsed()));
    if (
      !final &&
      ["game_end", "game_abandoned", "game_error", "game_exit"].includes(name)
    )
      final = { name, seconds };
    if (!allowed || !navigator.onLine) return false;
    if (!sentStart) {
      send("start");
      sentStart = true;
      if (restart) send("replay");
    }
    const time = final?.seconds ?? seconds;
    if (!qualified && time >= 10) {
      send("effective");
      qualified = true;
    }
    if (!long && time > 120) {
      send("engaged");
      long = true;
    }
    const delta = Math.max(0, Math.min(86400, time - reported));
    if (final) {
      closed = true;
      if (final.name === "game_abandoned" && time < 30) send("early");
      send(final.name === "game_end" ? "end" : "exit", delta);
      return true;
    }
    if (
      (name === "game_pause" && delta >= 1) ||
      (name === "fps" && delta >= 20)
    ) {
      reported += delta;
      send("time", delta);
    }
    return false;
  };
}
