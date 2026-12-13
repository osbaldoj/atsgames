import { tabletop, range, initial, side, wins, type Rules } from "../table";
import {
  board,
  action,
  lattice,
  neighbors,
  other,
  offset,
  tie,
} from "../network";
import type { GameContext } from "../../kit/core";
export function intersections(fan: boolean) {
  const w = fan ? 9 : 5,
    edges = lattice(w, 5, true),
    sites = range(w * 5),
    links = sites.map((i) => neighbors(i, edges)),
    mid = Math.floor(sites.length / 2);
  const init = () => ({
    ...initial(),
    b: sites.map((i) =>
      i === mid
        ? 0
        : i < w * 2 ||
            (i < w * 3 && (fan ? (i % 2 === 1) === i < mid : i < mid))
          ? -1
          : 1,
    ) as number[],
    trail: [] as number[],
    last: 0,
    choice: -1,
    quiet: 0,
  });
  type S = ReturnType<typeof init>;
  const choices = (s: S) => {
    const results: {
      a: number;
      b: number;
      take: number[];
      dir: number;
      back: boolean;
    }[] = [];
    for (const a of sites) {
      if (s.b[a] !== s.turn || (s.trail.length && s.pick !== a)) continue;
      for (const b of links[a]) {
        const dir = b - a,
          x = (b % w) - (a % w),
          y = Math.floor(b / w) - Math.floor(a / w);
        if (s.trail.includes(b) || (fan && s.last === dir)) continue;
        if (!s.b[b]) {
          if (!s.trail.length)
            results.push({ a, b, take: [], dir, back: false });
          if (!fan) continue;
          for (const d of [-1, 1]) {
            const take: number[] = [];
            for (let k = 1; k < w; k++) {
              const i = offset(d === 1 ? b : a, d * x * k, d * y * k, w, 5);
              if (s.b[i] !== -s.turn) break;
              take.push(i);
            }
            if (take.length) results.push({ a, b, take, dir, back: d < 0 });
          }
        } else if (!fan && s.b[b] === -s.turn) {
          const dest = offset(b, x, y, w, 5);
          if (s.b[dest] === 0)
            results.push({ a, b: dest, take: [b], dir, back: false });
        }
      }
    }
    return results.some((m) => m.take.length)
      ? results.filter((m) => m.take.length)
      : results;
  };
  const rules: Rules<S> = {
    init,
    play(s, i, t) {
      const list = choices(s);
      if (!(fan && i === 100 && s.trail.length && s.choice < 0)) {
        if (!s.trail.length && list.some((m) => m.a === i)) {
          s.pick = s.pick === i ? -1 : i;
          s.choice = -1;
          return 0;
        }
        const options = list.filter(
          (m) => m.a === s.pick && m.b === (s.choice >= 0 ? s.choice : i),
        );
        if (options.length === 2 && s.choice < 0) {
          s.choice = i;
          return 0;
        }
        const m =
          s.choice < 0
            ? options[0]
            : options.find((m) => i === (m.back ? 102 : 101));
        if (!m) return -1;
        s.b[m.a] = 0;
        s.b[m.b] = s.turn;
        for (const j of m.take) s.b[j] = 0;
        s.quiet = m.take.length ? 0 : s.quiet + 1;
        s.choice = -1;
        if (m.take.length) {
          s.pick = m.b;
          s.last = m.dir;
          s.trail.push(m.a);
          if (choices(s).length) return 1;
        }
      }
      s.last = 0;
      s.trail = [];
      other(s);
      if (!choices(s).length) s.end = wins(-s.turn, t);
      else if (s.quiet >= 60) tie(s, t);
      return 1;
    },
    hint(s, t) {
      return (
        side(s.turn, t) +
        " · " +
        (s.choice >= 0
          ? t("Which side to capture?", "¿Qué lado capturas?")
          : choices(s)[0]?.take.length
            ? t("Capture", "Captura")
            : t("Step", "Paso"))
      );
    },
    view(s, t) {
      const list = choices(s);
      const selected = list.filter((m) => m.a === s.pick);
      const targets = selected.map((m) => m.b);
      const branches = selected.filter((m) => m.b === s.choice);
      const label = (back: boolean) => {
        const option = branches.find((m) => m.back === back);
        const label = back ? t("Withdraw", "Alejar") : t("Approach", "Acercar");
        return (back ? "◆ " : "● ") + label + " ×" + option?.take.length;
      };
      const highlight = (i: number) => {
        if (s.pick < 0 && list.some((m) => m.a === i)) return "can-move";
        const hit = branches.find((m) => m.take.includes(i));
        return hit ? (hit.back ? "withdraw" : "approach") : "";
      };
      return (
        board(s, t, w, 5, edges, targets, highlight) +
        (s.choice >= 0
          ? `<div class="decision">${action(101, label(false))}${action(102, label(true))}</div>`
          : fan && s.trail.length
            ? action(100, t("End turn", "Terminar turno"))
            : "")
      );
    },
    help: fan
      ? [
          "Step along a line. Capture if possible. Move toward or away from an adjacent enemy line to remove its connected run. Choose one side. Continue with the same piece or end the turn. Never repeat a direction immediately or revisit a point. Draw after 60 quiet turns.",
          "Avanza por una línea. Capturar es obligatorio. Acércate o aléjate de una fila rival para retirarla. Elige un solo lado. Continúa con la misma ficha o termina. No repitas dirección seguida ni vuelvas a un punto. Empate tras 60 turnos sin captura.",
        ]
      : [
          "Step in any direction on a line. Jump a neighboring enemy into an empty point to remove it. Jumps are mandatory. Finish every chain with the same piece. Block or take all enemies. Draw after 60 quiet turns.",
          "Avanza por una línea en cualquier dirección. Salta a un hueco sobre un rival para retirarlo. Si puedes saltar debes hacerlo y completar la cadena con la misma ficha. Bloquea o retira todos los rivales. Empate tras 60 turnos sin captura.",
        ],
  };
  return { rules, choices };
}
export const create = (ctx: GameContext) =>
  tabletop(intersections(ctx.listing!.id === "fanorona").rules)(ctx);
