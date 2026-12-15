import type { GameContext } from "../../kit/core";
import { minimum, modes, stages, standard, type Stage } from "./puzzle";
export const recordKey = (s: Stage) =>
  s.id === standard.id ? "best" : "hanoiBest" + s.id;
export const bestMoves = (ctx: GameContext, s: Stage) => {
  const score = ctx.saved[recordKey(s)];
  return score > 0 ? 1000 - score : undefined;
};
export function challengeMenu(
  ctx: GameContext,
  active: Stage,
  choose: (s: Stage) => void,
) {
  const { hud, t } = ctx,
    lang = Number(t("0", "1"));
  const sheet = document.createElement("dialog");
  sheet.className = "hn-menu";
  sheet.setAttribute("aria-labelledby", "hn-title");
  const complete = stages.filter(
    (stage) => bestMoves(ctx, stage) !== undefined,
  ).length;
  sheet.innerHTML = `<header><h2 id="hn-title">${t("Challenges", "Retos")} · ${complete}/${stages.length}</h2><button data-close aria-label="${t("Close", "Cerrar")}">×</button></header>
    ${modes
      .map(
        (
          mode,
        ) => `<section><h3>${mode.name[lang]} <span>${mode.path[lang]}</span></h3>
    <p>${mode.description[lang]}</p><div>${stages
      .filter((s) => s.mode === mode)
      .map((s) => {
        const best = bestMoves(ctx, s),
          min = minimum(s);
        const result =
          best === undefined
            ? t("Min. ", "Mín. ") + min
            : (best === min ? "★ " : "✓ ") + best;
        return `<button data-stage="${s.id}" aria-pressed="${active.id === s.id}" aria-label="${mode.name[lang]} · ${s.count} ${t("discs", "discos")} · ${result}"><b>${s.count}</b><small>${result}</small></button>`;
      })
      .join("")}</div></section>`,
      )
      .join("")}
    <footer>${t("Choose the disc count. Each board saves separately. ★ Perfect solution.", "Elige el número de discos. Cada tablero se guarda por separado. ★ Solución óptima.")}</footer>`;
  sheet.onclick = (e) => {
    const node = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (!node) return;
    const next = stages.find((s) => s.id === Number(node.dataset.stage));
    sheet.close();
    if (next && next !== active) choose(next);
  };
  hud.append(sheet);
  return sheet;
}
