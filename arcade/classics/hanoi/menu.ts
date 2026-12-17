import { rateButton } from "../../kit/rate";
import type { GameContext } from "../../kit/core";
import { hasMoves } from "../../kit/progress";
import { minimum, modes, stages, standard, type Stage } from "./puzzle";
export const recordKey = (s: Stage) =>
  s.id === standard.id ? "best" : "hanoiBest" + s.id;
export const bestMoves = (ctx: GameContext, s: Stage) => {
  const score = ctx.saved[recordKey(s)];
  return score > 0 ? 1000 - score : undefined;
};
export const slotFor = (s: Stage) => (s === standard ? 0 : s.id);
export function stageTitle({ t }: GameContext, s: Stage) {
  return (
    s.mode.name[+t("0", "1")] +
    " · " +
    (s.ending
      ? t("Endgame ", "Final ") + s.ending
      : s.count + t(" discs", " discos"))
  );
}
export const moveCount = ({ t }: GameContext, n: number) =>
  n + (n === 1 ? t(" move", " jugada") : t(" moves", " jugadas"));
export function confirmReset(
  ctx: GameContext,
  button: HTMLButtonElement,
  discard: (event: PointerEvent) => void,
) {
  let pending = false;
  const label = button.textContent;
  const cancel = () => {
    pending = false;
    button.textContent = label;
    delete button.dataset.sure;
  };
  // WebKit may blur a tapped button on its second pointerdown. Only
  // disarm on a different action, focus moving away or dialog closure.
  const panel = button.closest("section,dialog")!;
  const disarm = (e: Event) => {
    if (pending && !button.contains(e.target as Node)) cancel();
  };
  panel.addEventListener("pointerdown", disarm, true);
  panel.addEventListener("focusin", (event) => {
    // Tapping the focused control in WebKit briefly focuses its dialog.
    if (event.target !== panel) disarm(event);
  });
  panel.addEventListener("close", cancel);
  button.onclick = (event) => {
    if (pending) {
      discard(event);
      return;
    }
    button.focus({ preventScroll: true });
    pending = true;
    button.dataset.sure = "true";
    button.textContent = ctx.t("Discard progress?", "¿Perder progreso?");
  };
}
export function challengeMenu(
  ctx: GameContext,
  active: Stage,
  choose: (s: Stage) => void,
  leave: () => void,
) {
  const { hud, t, variant } = ctx,
    lang = +t("0", "1");
  const sheet = document.createElement("dialog");
  sheet.className = "hn-menu";
  sheet.setAttribute("aria-labelledby", "hn-title");
  const done = stages.filter((s) => bestMoves(ctx, s) !== undefined).length;
  const tabs = [t("Towers", "Torres"), t("Endgames", "Finales")];
  const title =
    variant === "daily"
      ? t("Daily challenge", "Reto diario")
      : variant
        ? t("Friend challenge", "Duelo")
        : t("Challenges", "Retos") + " · " + done + "/" + stages.length;
  sheet.innerHTML = `<header><h2 id="hn-title">${title}</h2><button data-close aria-label="${t("Close", "Cerrar")}">×</button></header>
 <button id="hn-continue" autofocus><span>${t("Continue", "Continuar")}</span><small></small></button>
 ${
   variant
     ? `<p>${active.mode.description[lang]}</p><button id="hn-leave">${t("Leave challenge", "Salir del reto")}</button>`
     : `<div class="hn-tabs">${tabs.map((name, i) => `<button data-tab="${i}">${name}</button>`).join("")}</div><div class="hn-page"></div>${rateButton(t)}
 <footer>${t("● Saved · ✓ Solved · ★ Optimal", "● Guardado · ✓ Resuelto · ★ Óptimo")}</footer>`
 }`;
  const primary = sheet.querySelector<HTMLButtonElement>("#hn-continue")!;
  function page(ending: boolean) {
    if (variant) return;
    sheet
      .querySelectorAll<HTMLButtonElement>("[data-tab]")
      .forEach((b, i) =>
        b.setAttribute("aria-pressed", String(Boolean(i) === ending)),
      );
    const summary = ending
      ? t(
          "Start with split discs. Choose an endgame.",
          "Empieza con los discos repartidos. Elige un final.",
        )
      : t("Choose the number of discs.", "Elige el número de discos.");
    sheet.querySelector(".hn-page")!.innerHTML =
      `<p>${summary}</p>` +
      modes
        .map(
          (mode) =>
            `<section><h3>${mode.name[lang]} <span>${mode.path[lang]}</span></h3><div class="${ending ? "hn-endings" : ""}">${stages
              .filter((s) => s.mode === mode && !!s.ending === ending)
              .map((s) => {
                const best = bestMoves(ctx, s),
                  min = minimum(s),
                  saved = hasMoves("hanoi", undefined, slotFor(s));
                const flag = saved
                  ? "● "
                  : best === undefined
                    ? ""
                    : best === min
                      ? "★ "
                      : "✓ ";
                const result =
                  saved || best === undefined
                    ? t("Min. ", "Mín. ") + min
                    : String(best);
                return `<button data-stage="${s.id}" aria-pressed="${active.id === s.id}" aria-label="${stageTitle(ctx, s)} · ${saved ? t("Saved", "Guardado") + " · " : ""}${result}"><b>${s.ending ?? s.count}</b><small>${flag}${result}</small></button>`;
              })
              .join("")}</div></section>`,
        )
        .join("");
  }
  if (variant) confirmReset(ctx, sheet.querySelector("#hn-leave")!, leave);
  sheet.onclick = (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!button || button.id === "hn-leave") return;
    if (button.dataset.tab) {
      page(button.dataset.tab === "1");
      return;
    }
    const next = stages.find((s) => s.id === Number(button.dataset.stage));
    sheet.close();
    if (next && next !== active) choose(next);
  };
  hud.append(sheet);
  return {
    sheet,
    open(steps: number) {
      if (sheet.open) return;
      page(!!active.ending);
      primary.querySelector("small")!.textContent =
        stageTitle(ctx, active) + " · " + moveCount(ctx, steps);
      sheet.showModal();
      sheet.scrollTop = 0;
      primary.focus({ preventScroll: true });
    },
  };
}
