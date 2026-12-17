import type { PairStep, PairResponse } from "./link";
import { readAlias, type Alias } from "./aliases.mjs";
import { today, runOf, type Profile, type Run, type Session } from "./session";
export const boards = ["classic", "weekly", "daily"] as const;
export type Board = (typeof boards)[number];
export type Entry = { name: string; rank: number; score: number; me: boolean };
export type Ranking = {
  ok: true;
  alias?: string;
  name: string;
  rows: Entry[];
  own: Entry | null;
  linked?: boolean;
  confirmed?: Partial<Record<Board, number>>;
};
type Runs = Partial<Record<Board, Run>>;
type State = {
  enabled: boolean;
  runs: Runs;
  alias?: string;
  linked?: boolean;
  confirmedBest?: number;
};
const week = (day: number) => Math.floor((day + 3) / 7);
export class Rankings {
  private pending = Promise.resolve();
  state: State = { enabled: false, runs: {} };
  constructor(
    private request: (body: string) => Promise<Ranking>,
    private save: () => void,
    private profile?: () => Profile,
  ) {}
  restore(state?: State) {
    if (state?.enabled && state.runs) this.state = state;
    this.state.alias = readAlias(state?.alias)?.key;
    this.prune();
  }
  private prune() {
    const runs = this.state.runs;
    if (runs.daily && runs.daily.day !== today()) delete runs.daily;
    if (runs.weekly && week(runs.weekly.day) !== week(today()))
      delete runs.weekly;
  }
  record({ board: b, day }: Session) {
    if (
      !this.state.enabled ||
      !b.finished ||
      !b.score ||
      (b.daily && day !== today())
    )
      return;
    this.prune();
    const run = runOf(b);
    for (const id of boards) {
      if (
        (id === "daily") === b.daily &&
        (id !== "classic" || run.score > (this.state.confirmedBest ?? 0)) &&
        run.score > (this.state.runs[id]?.score ?? 0)
      )
        this.state.runs[id] = run;
    }
  }
  disable() {
    this.state = { enabled: false, runs: {}, alias: this.state.alias };
    this.save();
  }
  // Name changes and scores renew the same Unity cookie. Never run them in parallel.
  private enqueue<T>(task: () => Promise<T>) {
    const job = this.pending.then(task);
    this.pending = job.then(
      () => {},
      () => {},
    );
    return job;
  }
  choose(choice: Alias) {
    return this.enqueue(async () => {
      const result = await this.request(
        JSON.stringify({ board: null, alias: choice.key }),
      );
      if (
        !result.ok ||
        result.alias !== choice.key ||
        result.name !== choice.name
      )
        throw Error("Alias not confirmed");
      this.state.alias = choice.key;
      this.state.enabled = true;
      this.save();
    });
  }
  pair(pair: PairStep, code: string, match?: string) {
    return this.enqueue(async () => {
      const start = this.state;
      if (!start.enabled) throw Error("Registration required");
      const reply = await this.request(
        JSON.stringify({ board: null, pair, code, match }),
      );
      if (!reply.ok || this.state !== start) throw Error("Pair failed");
      if (reply.linked) {
        start.linked = true;
        delete start.confirmedBest;
        this.save();
      }
      return reply as PairResponse;
    });
  }
  sync(board: Board | null = null) {
    return this.enqueue(() => this.reconcile(board, true));
  }

  private async reconcile(
    board: Board | null,
    canRepair: boolean,
  ): Promise<Ranking | undefined> {
    this.prune();
    const start = this.state;
    if (!start.enabled) return;
    const pending = { ...start.runs };
    const player = this.profile?.();
    const best = player?.best ?? 0;
    const confirmed = start.confirmedBest ?? 0;
    // Recover even after a new game, an opt-out, or an older client dropping a write.
    // Old saves have an all-time score but no reliable round date or drop count.
    const restore =
      player &&
      Number.isSafeInteger(best) &&
      best > Math.max(confirmed, pending.classic?.score ?? 0);
    const runs = restore
      ? {
          ...pending,
          classic:
            player.bestRun?.score === best
              ? player.bestRun
              : { score: best, lifetimeMerges: player.total },
        }
      : pending;
    if (!board && !Object.keys(runs).length) return;
    const result = await this.request(JSON.stringify({ board, runs }));
    if (start !== this.state) return;
    if (!result.ok) throw Error("Unavailable");
    if (board) {
      start.linked = result.linked === true;
      if (result.alias) start.alias = readAlias(result.alias)?.key;
    }

    let missing = false;
    for (const id of boards) {
      const sent = runs[id];
      if (!sent) continue;
      const retained =
        result.confirmed?.[id] ??
        (board === id ? result.own?.score : undefined);
      if (
        retained === undefined ||
        !Number.isSafeInteger(retained) ||
        retained < sent.score
      ) {
        missing = true;
        continue;
      }
      if (id === "classic") start.confirmedBest = retained;
      if (pending[id] === start.runs[id]) delete start.runs[id];
    }
    // The anonymous session may have changed since our last acknowledgement.
    // Repair once on a real read, never substitute a local row for Unity's rank.
    if (board === "classic" && (result.own?.score ?? 0) < best) {
      delete start.confirmedBest;
      this.save();
      if (canRepair && !runs.classic) return this.reconcile(board, false);
      throw Error("Historical score not yet visible");
    }
    if (
      board === "classic" &&
      start.linked &&
      player &&
      result.own &&
      result.own.score > player.best
    ) {
      player.best = result.own.score;
      player.bestRun = undefined;
      start.confirmedBest = result.own.score;
    }
    if (Object.keys(runs).length || board) this.save();
    if (missing) throw Error("Score not confirmed");
    return result;
  }
}
