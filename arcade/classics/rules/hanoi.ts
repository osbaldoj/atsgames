import { tabletop, initial, button, type Rules } from "../table";
const init = () => ({ ...initial(), pegs: [[4, 3, 2, 1], [], []] });
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    const dest = s.pegs[i];
    if (!dest) return -1;
    if (s.pick === i) {
      s.pick = -1;
      return 0;
    }
    if (s.pick < 0) {
      if (!dest.length) return -1;
      s.pick = i;
      return 0;
    }
    const src = s.pegs[s.pick];
    if ((dest.at(-1) ?? 5) < src.at(-1)!) return -1;
    dest.push(src.pop()!);
    s.pick = -1;
    if (s.pegs[2].length === 4) s.end = t("Tower complete", "Torre completa");
    return 1;
  },
  hint: (s, t) =>
    s.pick < 0
      ? t("Choose a ring", "Elige un disco")
      : t("Choose a post", "Elige un poste"),
  view: (s, t) =>
    `<div class="posts">${s.pegs.map((p, i) => button(i, p.map((d) => `<span class="ring r${d}"></span>`).join(""), s.pick === i ? "chosen" : "", t("Post ", "Poste ") + (i + 1) + " · " + (p.join(", ") || t("empty", "vacío")))).join("")}</div>`,
  help: [
    "Move the top ring between posts. Never put a wider ring on a narrower one. Rebuild the tower on the right.",
    "Mueve el disco superior de un poste a otro. Los grandes siempre van debajo de los pequeños. Completa la torre de la derecha.",
  ],
};
export const create = tabletop(rules);
