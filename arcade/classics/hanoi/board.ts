import { initial, button, type Rules } from "../table";
import {
  allowed,
  decode,
  objective,
  solved,
  advice,
  opening,
  posts,
  minimum,
  type Stage,
} from "./puzzle";
const start = (stage: Stage) => ({
  ...initial(),
  pegs: opening(stage),
  error: "",
});
export type Tower = ReturnType<typeof start>;

export function towerRules(stage: Stage): Rules<Tower> {
  const { mode, count } = stage;
  const model = decode(count, objective(stage));
  const goal = model.findIndex((stack) => stack.length === count);
  const intro =
    stage.journey && stage.journey === 1
      ? advice(stage, opening(stage))
      : undefined;
  return {
    init: () => start(stage),
    play(s, i, t) {
      const dest = s.pegs[i];
      if (!dest || s.end) return -1;
      s.error = "";
      if (s.pick === i) {
        s.pick = -1;
        return 0;
      }
      if (s.pick < 0) {
        if (!dest.length) {
          s.error = t(
            "Empty post. Choose a top disc.",
            "Poste vacío. Elige un disco superior.",
          );
          return -1;
        }
        s.pick = i;
        return 0;
      }
      const src = s.pegs[s.pick];
      const disc = src.at(-1)!;
      if (!allowed(mode, s.pegs, s.pick, i)) {
        s.error = !mode.links[s.pick].includes(i)
          ? mode.links[s.pick].length === 1
            ? t("From ", "Desde ") +
              posts[s.pick] +
              t(" you can only go to ", " solo puedes ir a ") +
              posts[mode.links[s.pick][0]] +
              "."
            : t("Follow the arrows.", "Sigue las flechas.")
          : t("Disc ", "El disco ") +
            disc +
            t(" is too big for ", " es mayor que el ") +
            dest.at(-1) +
            ".";
        return -1;
      }
      dest.push(src.pop()!);
      s.pick = -1;
      if (solved(stage, s.pegs)) {
        const steps = s.steps + 1,
          best = minimum(stage);
        s.end =
          (steps === best
            ? t("Perfect!", "¡Perfecto!")
            : stage.journey
              ? t("Pattern complete", "Figura completa")
              : t("Tower complete", "Torre completa")) +
          " " +
          steps +
          t(" moves", " jugadas") +
          " · " +
          t("Minimum ", "Mínimo ") +
          best;
      }
      return 1;
    },
    key: (k) => (["1", "2", "3"].includes(k) ? Number(k) - 1 : undefined),
    rejection: (s) => s.error,
    hint: (s, t) => {
      if (stage.journey && !s.steps && s.pick < 0) {
        if (intro)
          return (
            t("Start by moving disc ", "Empieza moviendo el disco ") +
            intro.disc +
            " · " +
            posts[intro.from] +
            " → " +
            posts[intro.to]
          );
        return t("Match the model above.", "Reproduce el modelo de arriba.");
      }
      if (s.pick < 0)
        return s.steps
          ? t(
              "Pick a top disc or drag it.",
              "Elige o arrastra un disco superior.",
            )
          : stage.ending
            ? t(
                "Finish the split tower on C.",
                "Completa la torre dividida en C.",
              )
            : t("Tap A to lift disc 1.", "Toca A para levantar el disco 1.");
      const possible = mode.links[s.pick].filter((j) =>
        allowed(mode, s.pegs, s.pick, j),
      );
      if (!possible.length)
        return t(
          "No landing. Tap the same post to cancel.",
          "Sin destino. Toca el mismo poste para soltar.",
        );
      return (
        t("Move disc ", "Mueve el disco ") +
        s.pegs[s.pick].at(-1) +
        t(" to ", " a ") +
        possible.map((j) => posts[j]).join(t(" or ", " o ")) +
        "."
      );
    },
    view: (s, t) => {
      const towers = s.pegs
        .map((stack, i) => {
          const selected = s.pick === i;
          const state = selected
            ? "lifted"
            : s.pick < 0
              ? ""
              : allowed(mode, s.pegs, s.pick, i)
                ? "legal"
                : "blocked";
          const label =
            t("Post ", "Poste ") +
            posts[i] +
            (i === goal ? t(", goal", ", meta") : "") +
            " · " +
            (stack.length ? stack.join(", ") : t("empty", "vacío")) +
            (state === "legal"
              ? t(", valid destination", ", destino válido")
              : state === "blocked"
                ? t(", blocked", ", bloqueado")
                : "");
          const rings = stack
            .map(
              (d) =>
                `<span class="ring r${d}" data-disc="${d}"><b>${d}</b></span>`,
            )
            .join("");
          return button(
            i,
            `<span class="hn-cap">${i === goal ? "⚑ " + t("GOAL", "META") : ""}</span><span class="hn-pole"></span><span class="hn-pile">${rings}</span><span class="hn-base">${posts[i]}<i></i></span>`,
            state,
            label,
            `aria-pressed="${selected}" data-goal="${i === goal}"`,
          );
        })
        .join("");
      return `<div class="posts hn-size-${count}">${towers}</div>`;
    },
    help: [
      (stage.journey
        ? "Match the model on each post. Read numbers from the bottom up. "
        : "Gather all discs on C. ") +
        "Move only the top disc. A disc can land on an empty post or a larger disc. " +
        mode.description[0] +
        " Tap two posts, drag, or use 1–3. Tap the same post to cancel.",
      (stage.journey
        ? "Copia el modelo de cada poste. Lee los números de abajo arriba. "
        : "Reúne todos los discos en C. ") +
        "Solo puedes mover el disco superior a un poste vacío o sobre uno mayor. " +
        mode.description[1] +
        " Toca dos postes, arrastra o usa 1–3. Toca el mismo poste para cancelar.",
    ],
  };
}
