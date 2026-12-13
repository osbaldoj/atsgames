import { fen } from "./chess/notation";
import { legal, type S } from "../classics/rules/chess";
import { square } from "../classics/table";
import type { Choice } from "./brain";
export const external = "/games/engines/sf19/stockfish-19-lite-single.js";
export function decode(s: S, text: string) {
  const m = legal(s).find(
    (m) => square(m.a, 8) + square(m.b, 8) === text.slice(0, 4),
  );
  if (!m) return;
  const promote = Math.abs(s.b[m.a]) === 1 && (m.b < 8 || m.b > 55);
  if (!promote) return text.length === 4 ? [m.a, m.b] : undefined;
  const value = "__nbrq".indexOf(text[4]);
  if (text.length === 5 && value > 1) return [m.a, m.b, 64 + value];
}
// Plain UCI messages only. No engine globals, evaluation data or shared memory.
export class Uci {
  private worker?: Worker;
  private serial = 0;
  private timer = 0;
  private ready = false;
  cancel() {
    clearTimeout(this.timer);
    this.serial++;
    this.worker?.terminate();
    this.worker = undefined;
    this.ready = false;
  }
  search(
    s: S,
    level: number,
    ms: number,
    respond: (c: Choice | null) => void,
    startup = 4000,
  ) {
    const serial = ++this.serial,
      begin = performance.now();
    let score = 0,
      nodes = 0,
      depth = 0,
      started = false;
    const fail = () => {
      if (this.serial === serial) {
        this.cancel();
        respond(null);
      }
    };
    try {
      const w = (this.worker ??= new Worker(external, {
        name: "Stockfish 19 Lite",
      }));
      w.onerror = (e) => {
        e.preventDefault();
        fail();
      };
      const start = () => {
        if (started) return;
        this.ready = true;
        started = true;
        w.postMessage("position fen " + fen(s));
        w.postMessage(
          "go depth " + (level === 5 ? 9 : 17) + " movetime " + Math.floor(ms),
        );
      };
      w.onmessage = (e) => {
        if (serial !== this.serial || typeof e.data !== "string") return;
        for (const line of e.data.split("\n")) {
          if (line === "uciok") {
            w.postMessage("setoption name Hash value 8");
            w.postMessage(
              "setoption name Skill Level value " + (level === 5 ? 10 : 20),
            );
            w.postMessage("isready");
          } else if (line === "readyok") start();
          else if (line.startsWith("info ")) {
            const value = line.match(/score (cp|mate) (-?\d+)/);
            if (value)
              score =
                value[1] === "mate" ? Math.sign(+value[2]) * 30000 : +value[2];
            nodes = +(line.match(/nodes (\d+)/)?.[1] ?? nodes);
            depth = +(line.match(/depth (\d+)/)?.[1] ?? depth);
          } else if (line.startsWith("bestmove ")) {
            const moves = decode(s, line.split(" ")[1]);
            if (!moves) return fail();
            clearTimeout(this.timer);
            this.serial++;
            respond({
              moves,
              score,
              nodes,
              depth,
              elapsed: Math.round(performance.now() - begin),
              engine: "Stockfish 19 Lite",
            });
          }
        }
      };
      this.timer = window.setTimeout(fail, ms + (this.ready ? 1200 : startup));
      if (this.ready) start();
      else w.postMessage("uci");
    } catch {
      fail();
    }
  }
}
