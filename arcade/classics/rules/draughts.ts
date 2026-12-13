import {
  tabletop,
  initial,
  side,
  wins,
  button,
  checker,
  grid,
  mark,
  range,
  square,
  token,
  type Rules,
} from "../table";
export const init = () => ({
  ...initial(),
  b: range(64).map((i) =>
    checker(i, 8) === "dark" ? (i < 24 ? -1 : i >= 40 ? 1 : 0) : 0,
  ) as number[],
  chain: false,
  quiet: 0,
});
type S = ReturnType<typeof init>;
export function moves(s: S) {
  const choices: { a: number; b: number; j: number }[] = [];
  s.b.forEach((man, a) => {
    if (Math.sign(man) !== s.turn || (s.chain && s.pick !== a)) return;
    for (const y of Math.abs(man) === 1 ? [-s.turn] : [-1, 1])
      for (const x of [-1, 1]) {
        const step = 8 * y + x,
          b = a + step;
        if (Math.abs((b % 8) - (a % 8)) !== 1) continue;
        if (!s.b[b] && s.b[b] === 0 && !s.chain) choices.push({ a, b, j: -1 });
        if (
          s.b[b] * s.turn < 0 &&
          s.b[b + step] === 0 &&
          Math.abs(((b + step) % 8) - (a % 8)) === 2
        )
          choices.push({ a, b: b + step, j: b });
      }
  });
  return choices.some((m) => m.j >= 0)
    ? choices.filter((m) => m.j >= 0)
    : choices;
}
export const rules: Rules<S> = {
  init,
  play(s, i, t) {
    const options = moves(s);
    if (!s.chain && options.some((m) => m.a === i)) {
      s.pick = s.pick === i ? -1 : i;
      return 0;
    }
    const m = options.find((m) => m.a === s.pick && m.b === i);
    if (!m) return -1;
    const man = s.b[m.a],
      crown = Math.abs(man) === 1 && (i < 8 || i >= 56);
    s.b[m.a] = 0;
    s.b[i] = crown ? man * 2 : man;
    s.quiet = m.j >= 0 || Math.abs(man) === 1 ? 0 : s.quiet + 1;
    if (m.j >= 0) {
      s.b[m.j] = 0;
      s.pick = i;
      s.chain = true;
      if (!crown && moves(s).length) return 1;
    }
    s.chain = false;
    s.pick = -1;
    s.turn *= -1;
    if (!moves(s).length) s.end = wins(-s.turn, t);
    else if (s.quiet >= 80) {
      s.tie = true;
      s.end = t("Draw", "Empate");
    }
    return 1;
  },
  hint: (s, t) =>
    side(s.turn, t) +
    " · " +
    (s.chain
      ? t("Jump again", "Salta otra vez")
      : moves(s)[0]?.j >= 0
        ? t("Must capture", "Captura obligatoria")
        : t("Move", "Mover")),
  view(s, t) {
    const targets = moves(s)
      .filter((m) => m.a === s.pick)
      .map((m) => m.b);
    return grid(
      8,
      s.b
        .map((v, i) =>
          button(
            i,
            token(v),
            checker(i, 8) + mark(i, s.pick, targets),
            square(i, 8) +
              (v
                ? " " +
                  side(Math.sign(v), t) +
                  (Math.abs(v) === 2 ? t(" king", " dama") : "")
                : ""),
          ),
        )
        .join(""),
    );
  },
  help: [
    "Ivory starts. Step diagonally forward. Jump over an opponent whenever possible and finish all jumps with the same piece. Reach the far row to end the turn and gain backward moves. Block all opposing pieces. Eighty king moves without capture draw.",
    "Marfil empieza. Avanza una diagonal. Si puedes saltar a un rival, debes hacerlo y continuar con la misma ficha. Al coronar termina el turno y podrás retroceder. Gana quien deja al rival sin jugadas. Empate tras 80 movimientos de damas sin captura.",
  ],
};
export const create = tabletop(rules);
