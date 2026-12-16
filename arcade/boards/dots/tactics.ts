import { rules, centers } from "../../classics/rules/dots";
import { random, shuffle } from "../../classics/table";
import { effects, freeMask, exactValues, openLines } from "../search/boxes";
import { positions } from "./positions";

export type State = ReturnType<typeof rules.init>;
export const lines = Array.from({ length: 24 }, (_, i) => 2 * i + 1);
export const tally = (b: number[], who: number) =>
  centers.filter((i) => b[i] === who).length;
export const score = (b: number[]) => [tally(b, 1), tally(b, -1)];
export const label = (i: number) =>
  String.fromCharCode(65 + Math.floor((i % 7) / 2)) +
  (1 + Math.floor(i / 14)) +
  "–" +
  String.fromCharCode(65 + Math.ceil((i % 7) / 2)) +
  (1 + Math.ceil(Math.floor(i / 7) / 2));
export const lessons = positions.flatMap((group, topic) =>
  group.map((moves) => ({ topic, moves })),
);
export const version = 1;
export const maxLines = 9;
export const limit = 36;
export function position(moves: number[]) {
  const state = rules.init(0);
  for (const i of moves)
    if (state.end || rules.play(state, i, (x) => x) !== 1)
      throw Error("Invalid edge " + i);
  return state;
}
export function analyze(state: State) {
  const mask = freeMask(state.b);
  const open = lines.filter((i) => !state.b[i]);
  const options = open.map((i) => ({ i, ...effects(mask, i) }));
  return { mask, options };
}
export function values(mask: number) {
  if (openLines(mask) > maxLines) throw Error("Endgame too large");
  let remaining = 1 << maxLines;
  return exactValues(mask, {
    step() {
      if (--remaining < 0) throw Error("Search bound exceeded");
    },
  });
}
// The first three lessons train concrete captures. Advanced lessons compare
// what the next player can take now with the actual outcome of perfect play.
export function task(topic: number, state: State) {
  const { mask, options } = analyze(state);
  const hands = options.map((x) => x.chain);
  const least = Math.min(...hands);
  const target =
    topic === 2
      ? Math.max(...options.filter((v) => v.now).map((v) => v.now + v.chain))
      : 0;
  const result = topic >= 5 ? values(mask) : undefined;
  const best = result ? Math.max(...result.values()) : 0;
  const correct = options
    .filter((x) => {
      switch (topic) {
        case 0:
          return !!x.now;
        case 1:
          return x.now === 2;
        case 2:
          return !!x.now && x.now + x.chain === target;
        case 3:
          return !x.now && x.chain === 0;
        case 4:
          return !x.now && x.chain === least;
        default:
          return result?.get(x.i) === best;
      }
    })
    .map((x) => x.i);
  if (!correct.length) throw Error("No solution");
  return { correct, target, result, options, least };
}
export function mix(seed: number) {
  const rand = random((Math.imul(seed, 2654435761) ^ 0xd0750001) >>> 0);
  for (let k = 0; k < limit; k++) {
    const moves = shuffle(lines.slice(), rand).slice(
      0,
      lines.length - maxLines + Math.floor(rand() * 3),
    );
    const state = position(moves);
    const { correct, result } = task(6, state);
    if (correct.length <= 2 && result && new Set(result.values()).size >= 2)
      return { topic: 6, moves, fallback: false };
  }
  return { ...lessons.at(-1)!, fallback: true };
}
export function continuation(state: State, first: number) {
  const path = [first];
  const copy = { ...state, b: state.b.slice() };
  for (;;) {
    if (rules.play(copy, path.at(-1)!, (s) => s) !== 1)
      throw Error("Invalid continuation");
    if (copy.end) break;
    const v = values(freeMask(copy.b));
    const best = Math.max(...v.values());
    path.push([...v].find(([, score]) => score === best)![0]);
  }
  return path;
}
