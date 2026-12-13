import {
  tabletop,
  range,
  grid,
  button,
  initial,
  side,
  wins,
  type Rules,
} from "../table";
export const centers = range(49).filter((i) => Math.floor(i / 7) % 2 && i % 2 === 0);
export const around = (i: number) => [i - 1, i + 1, i - 7, i + 7];
const init = () => ({ ...initial(), b: range(49).fill(0) });
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    if (!(i % 2) || s.b[i] !== 0) return -1;
    s.b[i] = s.turn;
    let got = 0;
    for (const j of centers)
      if (!s.b[j] && around(j).every((k) => s.b[k])) {
        s.b[j] = s.turn;
        got++;
      }
    if (!got) s.turn *= -1;
    if (centers.every((k) => s.b[k]))
      s.end = wins(Math.sign(centers.reduce((v, j) => v + s.b[j], 0)), t);
    return 1;
  },
  hint: (s, t) =>
    side(s.turn, t) +
    " · " +
    [1, -1].map((v) => centers.filter((j) => s.b[j] === v).length).join(" – "),
  view: (s, t) =>
    grid(
      7,
      s.b
        .map((v, i) => {
          const c = v > 0 ? "warm" : v < 0 ? "cool" : "";
          return i % 2
            ? button(
                i,
                "",
                c + (Math.floor(i / 7) % 2 ? " upright" : " across"),
                t("Line ", "Línea ") +
                  (i + 1) / 2 +
                  (v ? " " + side(v, t) : ""),
              )
            : `<span class="${centers.includes(i) ? "box " + c : "dot"}">${v ? (v > 0 ? "×" : "○") : ""}</span>`;
        })
        .join(""),
      "boxes",
    ),
  help: [
    "Tap an empty edge between two dots. The last edge claims the box and gives you another move. Take at least five of the nine boxes.",
    "Toca un lado libre entre dos puntos. Quien cierra una caja se la queda y vuelve a jugar. Consigue al menos cinco de las nueve cajas.",
  ],
};
export const create = tabletop(rules);
