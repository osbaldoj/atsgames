import {
  tabletop,
  initial,
  random,
  side,
  wins,
  mark,
  button,
  range,
  type Rules,
} from "../table";
import { action } from "../network";
const positions = range(24);
const die = (rand: () => number) => 1 + Math.floor(6 * rand());
// Legacy saves contain taps and a seed. Keep the old generator solely for replay.
function dice(seed: number, roll: number, fair: boolean) {
  const streamSeed = (seed + Math.imul(roll, 2654435761)) >>> 0;
  const legacy = random(streamSeed);
  // Scramble the independent roll counter before drawing. Reject the four
  // excess unsigned integers instead of weighting any of the six faces.
  let state = streamSeed;
  function next() {
    if (!fair) return die(legacy);
    while (true) {
      state = (state + 0x6d2b79f5) >>> 0;
      let x = Math.imul(state ^ (state >>> 16), 0x85ebca6b);
      x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
      const u = (x ^ (x >>> 16)) >>> 0;
      if (u < 4294967292) return 1 + (u % 6);
    }
  }
  let a = next(),
    b = next();
  while (!roll && a === b) {
    if (fair) a = next();
    b = next();
  }
  return a === b ? [a, a, a, a] : [a, b];
}
function start(seed: number, fair: boolean) {
  const opening = dice(seed, 0, fair);
  const [a, b] = opening;
  const board = positions.map(() => 0 as number);
  for (const [point, size] of [
    [0, 2],
    [11, 5],
    [16, 3],
    [18, 5],
  ]) {
    board[point] = size;
    board[23 - point] = -size;
  }
  return {
    ...initial(),
    turn: a > b ? 1 : -1,
    seed,
    roll: 0,
    b: board,
    bar: [0, 0],
    off: [0, 0],
    dice: opening,
    fair,
  };
}
const init = (seed: number) => start(seed, false);
export const newMatch = (seed: number) => start(seed, true);
export type Position = Pick<
  ReturnType<typeof init>,
  "turn" | "b" | "bar" | "off" | "dice" | "pick"
>;
type S = ReturnType<typeof init>;
export function points(s: Position) {
  const winner = s.off.indexOf(15);
  if (winner < 0) return 0;
  const loser = 1 - winner;
  if (s.off[loser]) return 1;
  const stuck =
    loser === 1
      ? s.b.slice(18).some((v) => v < 0)
      : s.b.slice(0, 6).some((v) => v > 0);
  return s.bar[loser] || stuck ? 3 : 2;
}
type Move = { a: number; b: number; value: number };
function choices(s: Position) {
  const turn = s.turn,
    seat = +(turn < 0);
  const moves: Move[] = [];
  const distance = (a: number) => (turn > 0 ? 24 - a : a + 1);
  const mine = positions.filter((i) => s.b[i] * turn > 0);
  const farthest = Math.max(...mine.map(distance));
  for (const value of new Set(s.dice))
    for (const a of s.bar[seat] ? [24] : mine) {
      const b = (a === 24 ? (turn > 0 ? -1 : 24) : a) + turn * value;
      if (b >= 0 && b < 24) {
        if (s.b[b] * turn >= -1) moves.push({ a, b, value });
      } else if (
        a !== 24 &&
        farthest <= 6 &&
        (distance(a) === value || distance(a) === farthest)
      )
        moves.push({ a, b: 25, value });
    }
  return moves;
}
export function apply<T extends Position>(s: T, m: Move): T {
  const { a, b, value } = m,
    seat = +(s.turn < 0);
  const next = {
    ...s,
    b: s.b.slice(),
    dice: s.dice.slice(),
    bar: s.bar.slice(),
    off: s.off.slice(),
    pick: -1,
  };
  if (a === 24) next.bar[seat]--;
  else next.b[a] -= s.turn;
  if (b === 25) next.off[seat]++;
  else {
    if (next.b[b] === -s.turn) {
      next.bar[1 - seat]++;
      next.b[b] = 0;
    }
    next.b[b] += s.turn;
  }
  next.dice.splice(next.dice.indexOf(value), 1);
  return next;
}
// A move is playable only if it uses the most possible dice this turn.
function length(s: Position): number {
  let best = 0;
  for (const m of choices(s)) {
    best = Math.max(best, 1 + length(apply(s, m)));
    if (best === s.dice.length) break;
  }
  return best;
}
export function legal(s: Position) {
  const all = choices(s),
    counts = all.map((m) => 1 + length(apply(s, m))),
    max = Math.max(...counts);
  return all.filter(
    (m, i) =>
      counts[i] === max &&
      (max > 1 || all.every((other) => other.value <= m.value)),
  );
}
export const rules: Rules<S> = {
  init,
  play(s, i, t) {
    if (s.end) return -1;
    const list = legal(s);
    if (i === 26 && list.length === 0) {
      s.dice = dice(s.seed, ++s.roll, !!s.fair);
      s.turn *= -1;
      s.pick = -1;
      return 1;
    }
    if (
      list.some((m) => m.a === i) &&
      !list.some((m) => m.a === s.pick && m.b === i)
    ) {
      s.pick = s.pick === i ? -1 : i;
      return 0;
    }
    const move = list.find((m) => m.a === s.pick && m.b === i);
    if (!move) return -1;
    Object.assign(s, apply(s, move));
    if (s.off.includes(15)) {
      const result = points(s);
      s.end =
        wins(s.turn, t) +
        (result === 3
          ? " · Backgammon ×3"
          : result === 2
            ? " · Gammon ×2"
            : "");
    }
    return 1;
  },
  hint: (s, t) =>
    side(s.turn, t) +
    (s.turn > 0 ? " · 1 → 24" : " · 24 → 1") +
    t(" · Dice ", " · Dados ") +
    (s.dice.join(" / ") || "✓"),
  view(s, t) {
    const moves = legal(s),
      targets = moves.filter((m) => m.a === s.pick).map((m) => m.b);
    const point = (i: number) => {
      const v = s.b[i];
      const size = Math.abs(v);
      const pile = size
        ? '<span class="gammon-pile" aria-hidden="true"></span>'.repeat(
            Math.min(size - 1, 4),
          ) + `<b>${size}</b>`
        : "";
      return button(
        i,
        `<small>${i + 1}</small>${pile}`,
        (v < 0 ? "night" : "day") +
          (Math.abs(v) > 1 ? " stack" : "") +
          (moves.some((m) => m.a === i) ? " origin" : "") +
          mark(i, s.pick, targets),
        t("Point ", "Punto ") +
          (i + 1) +
          (v ? " · " + side(Math.sign(v), t) + " " + Math.abs(v) : ""),
      );
    };
    const bar = button(
      24,
      t("Bar ", "Barra ") + s.bar.join("/"),
      "action" +
        (s.pick === 24 ? " chosen" : "") +
        (moves.some((m) => m.a === 24) ? " origin" : ""),
    );
    const off = button(
      25,
      t("Off ", "Fuera ") + s.off.join("/"),
      "action" + (targets.includes(25) ? " exit-point" : ""),
    );
    const tray =
      moves.length || s.end
        ? `<div class="gammon-dice" aria-hidden="true">${s.dice.map((value) => `<i>${value}</i>`).join("")}</div>`
        : action(26, t("Roll →", "Tirar →"));
    const groups = [0, 6, 12, 18].map(
      (start) =>
        `<div>${range(6)
          .map((n) => point(start + n))
          .join("")}</div>`,
    );
    return `<div class="gammon">${groups.join("")}</div><div class="bars">${bar}${tray}${off}</div>`;
  },
  help: [
    "Ivory moves from 1 to 24 and Onyx reverses. Select a highlighted starting point and a destination. Use both dice when possible, otherwise the higher. Doubles give four moves. A lone rival goes to the bar and must return first. Bring all 15 home to the last six points and bear them off. Ivory counts come first. Win before your rival bears off to score a gammon. If they also have a checker on the bar or in your home, score a backgammon. Single game, no stakes.",
    "Marfil va del 1 al 24 y Ónix al revés. Elige origen marcado y destino. Usa ambos dados si puedes, si no, el mayor. Dobles dan cuatro pasos. Una ficha sola va a la barra y debe reingresar primero. Reúne las 15 en tus seis puntos finales para sacarlas. Marfil figura primero. Si tu rival no ha sacado fichas, ganas un gammon. Si además tiene fichas en la barra o en tu casa, un backgammon. Partida individual sin apuestas.",
  ],
};
export const create = tabletop(rules);
