import {
  tabletop,
  initial,
  grid,
  button,
  range,
  random,
  shuffle,
  square,
  type Rules,
} from "../table";
const lines = [
  [0, 4, 8],
  [2, 4, 6],
  ...range(3).flatMap((i) => [
    [i, i + 3, i + 6],
    [i * 3, i * 3 + 1, i * 3 + 2],
  ]),
];
export const magic = (b: number[]) =>
  lines.every((line) => line.reduce((n, i) => n + b[i], 0) === 15);
const init = (seed: number) => {
  const b = shuffle(
    range(9).map((i) => i + 1),
    random(seed),
  );
  if (magic(b)) [b[1], b[2]] = [b[2], b[1]];
  return { ...initial(), b };
};
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    if (!s.b[i]) return -1;
    if (s.pick === i) {
      s.pick = -1;
      return 0;
    }
    if (s.pick < 0) {
      s.pick = i;
      return 0;
    }
    const j = s.pick;
    [s.b[i], s.b[j]] = [s.b[j], s.b[i]];
    s.pick = -1;
    if (magic(s.b)) s.end = t("Eight lines of 15", "Ocho líneas de 15");
    return 1;
  },
  hint: (s, t) =>
    s.pick < 0
      ? t("Make every sum 15", "Que todo sume 15")
      : t("Choose a tile to swap", "Elige otra para cambiar"),
  view(s, t) {
    const sums = lines.map((l) => l.reduce((v, i) => v + s.b[i], 0));
    const total = (k: number, arrow: string) => {
      const exact = sums[k] === 15;
      const active = lines[k].includes(s.pick);
      return `<span class="line-total${exact ? " exact" : ""}${active ? " involved" : ""}">${arrow} ${sums[k]}${exact ? " ✓" : ""}</span>`;
    };
    const rows = s.b
      .map(
        (n, i) =>
          button(
            i,
            String(n),
            s.pick === i ? "chosen" : "",
            square(i, 3) + " " + n,
          ) + (i % 3 === 2 ? total(3 + 2 * Math.floor(i / 3), "→") : ""),
      )
      .join("");
    const columns = range(3)
      .map((i) => total(2 + 2 * i, "↓"))
      .join("");
    const diagonals = `<div class="oblique">${total(0, "↘")}${total(1, "↙")}</div>`;
    return grid(3, rows + columns + diagonals, "magic");
  },
  help: [
    "Swap any two numbers. All three rows, all three columns and both diagonals must total 15. The arrows show each sum. Pick a tile to highlight its lines.",
    "Intercambia dos números. Las tres filas, las tres columnas y las dos diagonales deben sumar 15. Las flechas muestran las sumas. Elige una ficha para resaltar sus líneas.",
  ],
};
export const create = tabletop(rules);
