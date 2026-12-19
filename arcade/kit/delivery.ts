// One pending snapshot per run. Acknowledgements may arrive out of order.
import { testing } from "./testing";
const prefix = "ats.arcade.pending.";
const lifetime = 24 * 60 * 60 * 1000;
const retryDelay = 30000;
const maxRuns = 100;
type Snapshot = { run: string; actor: string; revision: number };
export type Receipt = "confirmed" | "pending" | "unknown" | "blocked";
type Pending = { body: string; until: number };

export function delivery(
  preference: string,
  consent: () => string | undefined,
  receipt?: (run: string, state: Receipt) => void,
) {
  let timer: number | undefined;
  const busy = new Set<string>();

  function schedule(wait: number) {
    if (timer !== undefined) return;
    timer = window.setTimeout(() => {
      timer = undefined;
      flush();
    }, wait);
  }
  function pending() {
    const valid: { key: string; item: Pending }[] = [];
    const actor = consent();
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix)) continue;
        try {
          const item: Pending = JSON.parse(localStorage.getItem(key)!);
          const snapshot: Snapshot = JSON.parse(item.body);
          if (
            actor &&
            actor === snapshot.actor &&
            prefix + snapshot.run === key &&
            item.until > Date.now() &&
            item.body.length <= 512
          ) {
            valid.push({ key, item });
            continue;
          }
        } catch {}
        localStorage.removeItem(key);
      }
      valid.sort((a, b) => a.item.until - b.item.until);
      while (valid.length > maxRuns)
        localStorage.removeItem(valid.shift()!.key);
    } catch {}
    return valid;
  }
  async function post(key: string, item: Pending) {
    const { run, revision } = JSON.parse(item.body);
    const stamp = key + ":" + revision;
    if (busy.has(stamp)) return;
    busy.add(stamp);
    try {
      const response = await fetch("/games/measure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: item.body,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        keepalive: true,
      });
      if (response.ok || [400, 403, 413].includes(response.status)) {
        if (response.headers.get("X-ATS-Recorded") === "1")
          receipt?.(run, "confirmed");
        else if (!response.ok) receipt?.(run, "blocked");
        else receipt?.(run, "unknown");
        if (localStorage.getItem(key) === JSON.stringify(item))
          localStorage.removeItem(key);
      } else schedule(retryDelay);
    } catch {
      schedule(retryDelay);
    } finally {
      busy.delete(stamp);
    }
  }
  function flush() {
    if (testing()) return;
    const queue = pending();
    if (!navigator.onLine || !queue.length) return;
    const [next] = queue;
    void post(next.key, next.item);
    if (queue.length > 1) schedule(2500);
  }
  window.addEventListener("online", flush);
  window.addEventListener("pageshow", flush);
  window.addEventListener("storage", (e) => {
    if (e.key === null || e.key === preference) flush();
  });
  flush();
  return {
    flush,
    send(snapshot: Snapshot) {
      if (testing() || snapshot.actor !== consent()) return;
      const key = prefix + snapshot.run;
      const item = {
        body: JSON.stringify(snapshot),
        until: Date.now() + lifetime,
      };
      try {
        localStorage.setItem(key, JSON.stringify(item));
        if (snapshot.revision === 1) pending();
      } catch {}
      if (navigator.onLine) void post(key, item);
    },
  };
}
