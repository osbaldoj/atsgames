import { initial, button, type Rules } from "../table";
import { allowed, goal, opening, posts, minimum, type Stage } from "./puzzle";
const start = (stage: Stage) => ({
  ...initial(),
  pegs: opening(stage),
  error: "",
});
export type Tower = ReturnType<typeof start>;

// Scene art sits behind the tappable posts and never intercepts input.
const horizon = `<svg class="hn-sky" viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden="true">
<g class="hn-stars" fill="#fff2d0" opacity=".83">
<path d="M70 41h4l1-6 1 6h4l-4 1-1 5-1-5zM264 65h5l1-6 1 6h5l-5 1-1 6-1-6zM550 91h4l1-5 1 5h4l-4 1-1 5-1-5z"/>
${Array.from({ length: 30 }, (_, i) => `<circle cx="${(i * 113 + 33) % 598}" cy="${((i * i * 37) % 118) + 6}" r="${i % 3 === 0 ? 1.3 : 0.75}"/>`).join("")}
</g>
<path class="hn-mist" fill="#ffe2dc" opacity=".27" d="M0 104Q21 102 30 97Q48 88 70 97L172 105ZM335 102Q396 96 436 99Q488 90 528 97L600 101V104Z"/>
<path fill="none" stroke="#28325a" stroke-width="2.4" stroke-linecap="round" d="M182 88q8-2 12 4 5-8 12-8m10-15q6-2 10 3 4-6 10-6"/>
<g fill="#0c2039" opacity=".78">
${[0, 24, 41, 68, 163, 182, 222, 247, 365, 383, 435, 528, 553, 577, 599].map((x, i) => `<path transform="translate(${x} 261) scale(${0.58 + ((i * 23) % 71) / 100})" d="M-20 0L-9-23H-17L-7-44H-13L-4-64H-9L0-94L9-64H4L13-44H7L17-23H9L20 0Z"/>`).join("")}
</g>
<g class="hn-temple" fill="#292340">
<path d="M352 250h105v-7h-9v-10h-8v-59h-69v59h-10v10h-9Z"/>
<path d="M405 82l-2 23-26 16-13-3q11 13 41 13t41-13l-13 3-26-16Z"/>
${[0, 1, 2].map((i) => `<g transform="translate(405 ${128 + i * 25}) scale(${1 + i * 0.18} 1)"><rect x="-20" width="40" height="24"/><path d="M-21 12q-3 4-21 5l-8-3q9 13 50 13t50-13l-8 3q-18-1-21-5Z"/><path fill="#ffce72" d="M-14 4h4v7h-4Zm12 0h4v7h-4Zm12 0h4v7h-4Z"/></g>`).join("")}</g>
<g class="hn-bridge" fill="none" stroke="#16233e">
<path stroke-width="7" d="M-10 199Q125 71 259 201T610 191"/>
<path stroke-width="3" d="M-10 183Q125 55 259 185T610 175"/>
${Array.from({ length: 14 }, (_, i) => {
  const x = i * 20,
    y = 135 + (x - 124) ** 2 / 142;
  return `<path stroke-width="3" d="M${x} ${y}v-19"/>`;
}).join("")}
<path stroke-width="12" d="M36 166v100m165-114v110m333-29v51"/>
</g>
<g class="hn-lights">${[66, 183, 243, 354, 404, 518].map((x, i) => `<g transform="translate(${x} ${42 + ((i * 37) % 113)})"><path fill="#ff9066" d="M-7 0Q-8-10 0-10T7 0L4 9H-4Z"/><ellipse fill="#ffe694" rx="4" ry="7"/><path d="M-4 9h8" stroke="#872946" stroke-width="2"/></g>`).join("")}</g>
</svg>`;

// The goal flag stays fixed while the player moves the stack.
export function towerRules(stage: Stage): Rules<Tower> {
  const { mode, count } = stage;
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
      if (dest.length === count && i === goal) {
        const steps = s.steps + 1,
          best = minimum(stage);
        s.end =
          (steps === best
            ? t("Perfect!", "¡Perfecto!")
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
            `aria-pressed="${selected}"`,
          );
        })
        .join("");
      return `<div class="posts hn-size-${count}">${horizon}${towers}</div>`;
    },
    help: [
      "Gather all discs on C. Move only the top disc. A disc can land on an empty post or a larger disc. " +
        mode.description[0] +
        " Tap two posts, drag, or use 1–3. Tap the same post to cancel.",
      "Reúne todos los discos en C. Solo puedes mover el disco superior a un poste vacío o sobre uno mayor. " +
        mode.description[1] +
        " Toca dos postes, arrastra o usa 1–3. Toca el mismo poste para cancelar.",
    ],
  };
}
