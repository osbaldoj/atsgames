import {
  Play,
  type Replay,
  pack,
  replay,
  version,
  modes,
  maxReplay,
  cells,
} from "./rules";
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, data: unknown) {
  try {
    if (data == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
const slot = (mode: number) => "ats.snake.v1." + modes[mode].id;
export function clearRun(mode: number) {
  return write(slot(mode), null);
}
export function keep(g: Play, eligible: string) {
  if (g.over) return write(slot(g.mode), null);
  if (!g.active || !g.steps) return true;
  return write(slot(g.mode), {
    ...pack(g),
    elapsed: g.time,
    timer: g.timer,
    eligible,
    ...(g.steps > maxReplay
      ? {
          long: {
            body: g.body,
            dir: g.dir,
            roll: g.roll,
            food: g.food,
            steps: g.steps,
          },
        }
      : {}),
  });
}
export function recover(mode: number) {
  const r = read<
    | (Replay & {
        elapsed: number;
        timer: number;
        eligible: string;
        long?: Pick<Play, "body" | "dir" | "roll" | "food" | "steps">;
      })
    | null
  >(slot(mode), null);
  if (
    !r ||
    r.mode !== mode ||
    !Number.isFinite(r.elapsed) ||
    r.elapsed < 0 ||
    !(r.timer >= 0 && r.timer < 0.25)
  )
    return;
  let game: Play | undefined;
  if (r.long) {
    const a = r.long;
    if (
      !Array.isArray(a.body) ||
      !a.body.length ||
      a.body.length > cells ||
      ![...a.body, a.food].every(
        (n) => Number.isInteger(n) && n >= 0 && n < cells,
      ) ||
      !Number.isInteger(a.dir) ||
      a.dir < 0 ||
      a.dir > 3 ||
      !Number.isSafeInteger(r.score) ||
      !Number.isInteger(a.steps) ||
      a.steps <= maxReplay ||
      !Number.isInteger(a.roll)
    )
      return;
    game = new Play(r.seed, mode);
    Object.assign(game, {
      body: a.body,
      dir: a.dir,
      roll: a.roll,
      food: a.food,
      steps: a.steps,
      score: r.score,
      active: true,
    });
  } else game = replay(r, false);
  if (!game) return;
  game.timer = r.timer;
  game.time = r.elapsed;
  game.previous = [];
  return { game, eligible: r.eligible };
}
export type Table = {
  name: string;
  mode: number;
  own: { rank: number; score: number } | null;
  rows: { rank: number; name: string; score: number; me: boolean }[];
};
export const rankingKey = "ats.snake.ranking.v1";
type Pref = {
  grant: string;
  enabled: boolean;
  pending: Record<number, Replay>;
};
export class Scores {
  private chain = Promise.resolve();
  private controller?: AbortController;
  private closed = false;
  private epoch = 0;
  private pref: Pref = { grant: "", enabled: false, pending: {} };
  constructor() {
    const old = read<Pref | null>(rankingKey, null);
    if (
      old?.enabled === true &&
      typeof old.grant === "string" &&
      old.grant &&
      old.pending &&
      typeof old.pending === "object"
    ) {
      this.pref.enabled = true;
      this.pref.grant = old.grant;
      for (const x of Object.values(old.pending))
        if (x && x.score > 0 && replay(x, true)) this.pref.pending[x.mode] = x;
    }
  }
  // A run started before opting in, or under a revoked grant, stays local.
  get grant() {
    return this.pref.grant;
  }
  get enabled() {
    return this.pref.enabled;
  }
  enable(on: boolean) {
    this.epoch++;
    this.controller?.abort();
    this.pref = {
      grant: on ? crypto.randomUUID() : "",
      enabled: on,
      pending: {},
    };
    write(rankingKey, this.pref);
  }
  record(g: Play) {
    if (
      !this.enabled ||
      !g.over ||
      g.steps > maxReplay ||
      g.score <= (this.pref.pending[g.mode]?.score ?? 0)
    )
      return;
    this.pref.pending[g.mode] = pack(g);
    write(rankingKey, this.pref);
    void this.sync(g.mode).catch(() => {});
  }
  retry() {
    if (this.enabled)
      for (const r of Object.values(this.pref.pending))
        void this.sync(r.mode).catch(() => {});
  }
  sync(mode: number) {
    const epoch = this.epoch;
    const task = this.chain.then(async () => {
      if (
        this.closed ||
        !this.enabled ||
        epoch !== this.epoch ||
        !navigator.onLine
      )
        return;
      const run = this.pref.pending[mode],
        ctrl = (this.controller = new AbortController());
      const timeout = setTimeout(() => ctrl.abort(), 8500);
      try {
        const res = await fetch("/games/snake/ranking", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ consent: true, version, mode, run }),
          signal: ctrl.signal,
        });
        if (!res.ok) throw Error("Ranking offline");
        const data = await res.json();
        if (
          !data.ok ||
          data.mode !== mode ||
          !Array.isArray(data.rows) ||
          this.closed ||
          epoch !== this.epoch
        )
          return;
        if (run && this.pref.pending[mode] === run) {
          delete this.pref.pending[mode];
          write(rankingKey, this.pref);
        }
        return data as Table;
      } finally {
        clearTimeout(timeout);
      }
    });
    this.chain = task.then(
      () => {},
      () => {},
    );
    return task;
  }
  destroy() {
    this.closed = true;
    this.controller?.abort();
  }
}
