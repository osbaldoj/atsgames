import {
  tabletop,
  range,
  initial,
  button,
  side,
  wins,
  type Rules,
} from "../table";
import { tie, other } from "../network";
const owns = (i: number, p: number) => i >= 0 && i < 12 && i < 6 === p > 0;
export function sow(b: number[], i: number, turn: number) {
  if (!owns(i, turn) || !b[i]) return null;
  const next = b.slice();
  let hand = next[i],
    at = i;
  next[i] = 0;
  while (hand) {
    at = (at + 1) % 12;
    if (at !== i) {
      hand--;
      next[at]++;
    }
  }
  const food = next.reduce((sum, n, k) => sum + (owns(k, -turn) ? n : 0), 0);
  if (!food) return null;
  const take: number[] = [];
  let points = 0;
  while (owns(at, -turn) && [2, 3].includes(next[at])) {
    take.push(at);
    points += next[at];
    at = (at + 11) % 12;
  }
  if (points === food) points = 0;
  else for (const k of take) next[k] = 0;
  return { next, points };
}
const init = () => ({
  ...initial(),
  b: range(12).fill(4),
  score: [0, 0],
  seen: [] as string[],
});
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    const move = sow(s.b, i, s.turn);
    if (!move) return -1;
    s.b = move.next;
    s.score[+(s.turn < 0)] += move.points;
    other(s);
    const key = [s.turn, ...s.b].join(",");
    if (Math.max(...s.score) < 25) {
      if (!s.b.some((_, j) => sow(s.b, j, s.turn)) || s.seen.includes(key)) {
        s.b.forEach((n, j) => (s.score[+(j >= 6)] += n));
        s.b.fill(0);
      } else {
        s.seen.push(key);
        return 1;
      }
    }
    if (s.score[0] === s.score[1]) tie(s, t);
    else s.end = wins(s.score[0] > s.score[1] ? 1 : -1, t);
    s.end += " · " + s.score.join(" / ");
    return 1;
  },
  hint: (s, t) =>
    side(s.turn, t) +
    " · " +
    (s.turn === 1
      ? t("Bottom row", "Fila inferior")
      : t("Top row", "Fila superior")),
  view(s, t) {
    return [-1, 1]
      .map(
        (p, k) =>
          `<div class="pit-label">${side(p, t)} · ${s.score[1 - k]} ${k ? "→" : "←"}</div><div class="pits">${range(
            6,
          )
            .map((j) => {
              const i = k ? j : 11 - j;
              return button(
                i,
                `<span>${range(Math.min(12, s.b[i]))
                  .map(() => "<i></i>")
                  .join("")}</span>${s.b[i]}`,
                sow(s.b, i, s.turn) ? "active-pit" : "",
                side(p, t) + " " + (j + 1) + " · " + s.b[i],
              );
            })
            .join("")}</div>`,
      )
      .join("");
  },
  help: [
    "Choose your pit and sow along the arrows, skipping the starting pit. Feed a bare opposing row if possible. On their side collect back through consecutive groups of two or three. A sweep takes nothing. First to 25 wins. If feeding fails or a position repeats each keeps their row.",
    "Siembra siguiendo las flechas sin volver al hueco inicial. Alimenta al rival si su fila está vacía. En su lado recoge hacia atrás grupos consecutivos de dos o tres. Si vaciarías su fila, no capturas. Gana con 25. Si nadie puede alimentar o se repite posición, cada lado suma su fila.",
  ],
};
export const create = tabletop(rules);
