import type { Receipt } from "./delivery";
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
      signal:
        typeof AbortSignal.timeout === "function"
          ? AbortSignal.timeout(5000)
          : undefined,
    });
    if (!res.ok) return undefined;
    const { automatic } = await res.json();
    return typeof automatic === "boolean" ? automatic : undefined;
  } catch {
    return undefined;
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
  receipt?: (state: Receipt) => void,
  permitted?: () => boolean,
) {
  let started = false,
    closed = false,
    reported = 0,
    sentStart = false,
    qualified = false,
    long = false;
  function send(kind: Kind, seconds = 0, retry = true, duration?: number) {
    void fetch(endpoint, {
      ...options,
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        ...(explicit ? { "X-ATS-Totals": "opt-in" } : {}),
      },
      body: JSON.stringify({ game, kind, seconds, duration }),
    })
      .then((response) => {
        if (kind !== "start") return;
        // Only a rate-limit rejection is guaranteed to precede the database write.
        if (response.status === 429 && retry && permitted) {
          window.setTimeout(() => {
            if (permitted() && navigator.onLine) send(kind, seconds, false);
            else receipt?.("unknown");
          }, 60000);
          return;
        }
        if (response.ok && response.headers.get("X-ATS-Recorded") === "1")
          receipt?.("confirmed");
        else receipt?.(response.status === 403 ? "blocked" : "unknown");
      })
      .catch(() => {
        if (kind === "start") receipt?.("unknown");
      });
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
      // The last increment belongs to daily totals. Only confirmed outcomes
      // also supply the whole active duration for the per-round distribution.
      const duration =
        final.name === "game_end" || final.name === "game_abandoned"
          ? Math.min(86400, time)
          : undefined;
      send(final.name === "game_end" ? "end" : "exit", delta, true, duration);
      return true;
    }
    if (
      ((name === "game_pause" || name === "game_resume") && delta >= 1) ||
      (name === "fps" && delta >= 20)
    ) {
      reported += delta;
      send("time", delta);
    }
    return false;
  };
}
