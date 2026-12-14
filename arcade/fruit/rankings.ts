import { today, type Session } from "./session";
export const boards = ["classic", "weekly", "daily"] as const;
export type Board = (typeof boards)[number];
export type Entry = { name: string; rank: number; score: number; me: boolean };
export type Ranking = {
  ok: true;
  name: string;
  rows: Entry[];
  own: Entry | null;
};
type Run = { score: number; merges: number; drops: number; day: number };
type Runs = Partial<Record<Board, Run>>;
type State = { enabled: boolean; runs: Runs };
const week = (day: number) => Math.floor((day + 3) / 7);
export class Rankings {
  private pending = Promise.resolve();
  state: State = { enabled: false, runs: {} };
  constructor(
    private request: (body: string) => Promise<Ranking>,
    private save: () => void,
  ) {}
  restore(state?: State) {
    if (state?.enabled && state.runs) this.state = state;
    this.prune();
  }
  private prune() {
    const runs = this.state.runs;
    if (runs.daily && runs.daily.day !== today()) delete runs.daily;
    if (runs.weekly && week(runs.weekly.day) !== week(today()))
      delete runs.weekly;
  }
  record({ board: b, day, assisted }: Session) {
    if (
      assisted ||
      !this.state.enabled ||
      !b.finished ||
      !b.score ||
      (b.daily && day !== today())
    )
      return;
    this.prune();
    const run = {
      score: b.score,
      merges: b.merges,
      drops: b.drops,
      day: today(),
    };
    for (const id of boards) {
      if (
        (id === "daily") === b.daily &&
        run.score > (this.state.runs[id]?.score ?? 0)
      )
        this.state.runs[id] = run;
    }
  }
  disable() {
    this.state = { enabled: false, runs: {} };
    this.save();
  }
  sync(board: Board | null = null) {
    // Serialize requests so retries and quick tab changes never race session renewal.
    const job = this.pending.then(async () => {
      this.prune();
      if (!this.state.enabled) return;
      const runs = { ...this.state.runs };
      if (!board && !Object.keys(runs).length) return;
      const result = await this.request(JSON.stringify({ board, runs }));
      if (!result.ok) throw Error("Unavailable");
      for (const id of boards)
        if (runs[id] && this.state.runs[id] === runs[id])
          delete this.state.runs[id];
      if (Object.keys(runs).length) this.save();
      return result;
    });
    this.pending = job.then(
      () => {},
      () => {},
    );
    return job;
  }
}
