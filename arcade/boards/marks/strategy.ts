import { rules, lines } from "../../classics/rules/three-in-row";
import { random, square } from "../../classics/table";
import type { Copy } from "../../kit/core";
import { evaluateMarks } from "../search/marks";
import { patterns } from "./patterns";
export type State = ReturnType<typeof rules.init>;
export const glyph = (side: number) => (side > 0 ? "X" : "O");
export const coord = (i: number) => square(i, 3).toUpperCase();
export const phases = [
  ["Finish the line", "Cierra la línea"],
  ["Block the win", "Bloquea al rival"],
  ["Double threat", "Ataque doble"],
  ["Save the draw", "Salva el empate"],
  ["Win in three", "Gana en tres"],
] as const;
export const perGroup = 6;
export const levels = phases.length * perGroup;
export const lives = 3;
export const version = 1;
export const lesson = (n: number) =>
  patterns[Math.floor(n / perGroup)][n % perGroup];
export function circuit(seed: number) {
  const pick = random((Math.imul(seed, 0x9e3779b1) ^ 0x784f0101) >>> 0);
  return patterns.map((pool) => {
    const moves = pool[Math.floor(pick() * pool.length)];
    const rotate = Math.floor(pick() * 4),
      mirror = pick() < 0.5;
    return Array.from(moves, (cell) => {
      let i = Number(cell);
      if (mirror) i = i + 2 - 2 * (i % 3);
      for (let r = 0; r < rotate; r++) i = (i % 3) * 3 + 2 - Math.floor(i / 3);
      return i;
    }).join("");
  });
}
export function next(s: State, i: number) {
  const copy = { ...s, b: s.b.slice() };
  if (copy.end || rules.play(copy, i, (x) => x) !== 1)
    throw Error("Invalid training move");
  return copy;
}
export const replay = (moves: string) =>
  Array.from(moves, Number).reduce(next, rules.init(0));
export const won = (b: number[]) =>
  lines.filter((l) => b[l[0]] && l.every((i) => b[i] === b[l[0]]));
export const threats = (b: number[], side: number) =>
  b.flatMap((v, i) =>
    !v &&
    lines.some(
      (line) => line.includes(i) && line.every((j) => j === i || b[j] === side),
    )
      ? [i]
      : [],
  );
export function analysis(s: State) {
  const { values } = evaluateMarks(s);
  const best = Math.max(...values.map((v) => v.score));
  const response = values.find((v) => v.score === best)?.moves[0];
  if (response === undefined)
    throw Error("Analysis requires a playable position");
  const good = values
    .filter((v) => Math.sign(v.score) === Math.sign(best))
    .map((v) => v.moves[0]);
  return { best, good, response, values };
}
export function describe(s: State, i: number, t: Copy) {
  if (threats(s.b, s.turn).includes(i))
    return t("Complete the line", "Completa la línea");
  if (threats(s.b, -s.turn).includes(i))
    return t("Block ", "Bloquea a ") + glyph(-s.turn);
  const options = threats(next(s, i).b, s.turn);
  if (options.length >= 2)
    return t("Fork", "Doble") + " · " + options.map(coord).join(" / ");
  if (options.length) return t("Threat at ", "Amenaza en ") + coord(options[0]);
  return i === 4
    ? t("Take the center", "Toma el centro")
    : i % 2
      ? t("Take an edge", "Ocupa un lado")
      : t("Take a corner", "Ocupa una esquina");
}
export function explain(s: State, i: number, t: Copy) {
  const { values, best } = analysis(s);
  const played = values.find((v) => v.moves[0] === i)!.score;
  if (Math.sign(played) < Math.sign(best)) {
    const reply = analysis(next(s, i)).response;
    return (
      (played < 0
        ? t("Loss after ", "Pierdes tras ")
        : t("Draw after ", "Empate tras ")) + coord(reply)
    );
  }
  return describe(s, i, t);
}
// Replay only a real lost opportunity by the player, never a forced loss.
export function turningPoint(moves: number[], side = 0) {
  let s = rules.init(0),
    point: string | undefined;
  for (const [k, i] of moves.entries()) {
    if (!side || s.turn === side) {
      const { good } = analysis(s);
      if (!good.includes(i)) point = moves.slice(0, k).join("");
    }
    s = next(s, i);
  }
  return point;
}
// Saved attempts alternate a human move and its deterministic reply.
// Stop at the first invalid pair. Never advance past an unsaved response.
export function restore(original: string, saved: string) {
  let s = replay(original);
  let k = 0;
  for (; k + 1 < saved.length; k += 2) {
    const i = Number(saved[k]);
    if (!analysis(s).good.includes(i)) break;
    const res = reply(s, i);
    if (res.state.end || res.cpu !== Number(saved[k + 1])) break;
    s = res.state;
  }
  return saved.slice(0, k);
}
export function reply(s: State, i: number) {
  const after = next(s, i);
  const cpu = after.end ? undefined : analysis(after).response;
  return { state: cpu === undefined ? after : next(after, cpu), cpu };
}
