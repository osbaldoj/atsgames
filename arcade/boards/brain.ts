import { catalog, profiles } from "./config";
import type { Position } from "./match";

export type Choice = {
  moves: number[];
  score: number;
  depth: number;
  nodes: number;
  elapsed: number;
  engine?: string;
};
type Reply = (choice: Choice | null) => void;
export class Brain {
  private worker?: Worker;
  private serial = 0;
  private timer = 0;
  private stopped = false;
  constructor(readonly url: string) {}
  cancel() {
    this.serial++;
    clearTimeout(this.timer);
    if (this.worker) {
      this.worker.terminate();
      this.worker = undefined;
    }
  }
  close() {
    this.stopped = true;
    this.cancel();
  }
  request(
    id: string,
    s: Position,
    level: number,
    seed: number,
    limit: number,
    respond: Reply,
    quick = false,
  ) {
    if (this.stopped) return;
    this.cancel();
    const serial = this.serial;
    const ms = Math.min(limit, profiles[catalog[id].levels[level]].ms);
    const begin = performance.now();
    let settled = false;
    const resolve = (choice: Choice | null) => {
      if (settled || this.serial !== serial) return;
      settled = true;
      this.worker?.terminate();
      this.worker = undefined;
      clearTimeout(this.timer);
      const minDelay = quick
        ? 0
        : Math.min(ms, Math.min(500, 160 + level * 57));
      this.timer = window.setTimeout(
        () => {
          if (this.serial === serial && !this.stopped) respond(choice);
        },
        Math.max(0, minDelay + begin - performance.now()),
      );
    };
    try {
      const w = (this.worker = new Worker(this.url, {
        type: "module",
        name: "ATS · " + id,
      }));
      w.onmessage = ({ data }) => {
        if (data.serial === serial) resolve(data.error ? null : data);
      };
      w.onerror = (e) => {
        e.preventDefault();
        resolve(null);
      };
      this.timer = window.setTimeout(() => resolve(null), ms + 4500);
      // Backgammon decisions receive only public board information.
      const { b, bar, off, turn, pick, dice } = s;
      const position =
        id === "backgammon" ? { b, bar, off, turn, pick, dice } : s;
      w.postMessage({ serial, id, level, seed, ms, position });
    } catch {
      resolve(null);
    }
  }
}
