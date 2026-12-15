import { tabletop } from "../table";
import type { Game, GameContext } from "../../kit/core";
import { towerRules, type Tower } from "../hanoi/board";
import {
  advice,
  minimum,
  distance,
  posts,
  stages,
  stageById,
  standard,
  type Stage,
} from "../hanoi/puzzle";
import { challengeMenu, bestMoves, recordKey } from "../hanoi/menu";
import { dragDiscs } from "../hanoi/interaction";

export const rules = towerRules(standard);
// Legacy invitations use level 1. Level 2 stores the board id in the seed,
// which is otherwise unused by a deterministic Hanoi board.
const challengeLevel = 2;
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, t, variant } = ctx,
    lang = Number(t("0", "1"));
  const next = ctx.saved.hanoiNext;
  let stage = variant
    ? variant === "friend" && ctx.fixedLevel === challengeLevel
      ? stageById(ctx.seed)
      : standard
    : stageById(next || ctx.saved.classicSlot);
  let table: Game,
    menu: HTMLDialogElement | undefined,
    cancelDrag: (() => void) | undefined;
  let stopped = false;
  const scope = new AbortController();
  // While the chooser is open, keep shortcuts from reaching the hidden board.
  window.addEventListener(
    "keydown",
    (e) => {
      if (!menu?.open) return;
      e.stopImmediatePropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        menu.close();
      }
    },
    { capture: true, signal: scope.signal },
  );
  const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
    hud.querySelector<T>(selector)!;
  async function mount(selected: Stage, restart = false) {
    menu?.close();
    cancelDrag?.();
    table?.destroy();
    stage = selected;
    const slot = stage === standard ? 0 : stage.id;
    if (!variant) ctx.save({ classicSlot: slot, hanoiNext: 0 });
    const min = minimum(stage),
      best = bestMoves(ctx, stage);
    let state: Tower,
      showHelp = false;
    let hint: ReturnType<typeof advice>;
    let origin: DOMRect | undefined,
      held = -1;
    const controller = await tabletop(towerRules(stage), {
      historyLimit: Math.max(80, 2 * min),
      slot,
      painted(s, help) {
        state = s;
        showHelp = help;
        const board = q(".tabletop");
        board.classList.toggle("hn-help", help);
        board.classList.toggle("hn-error", !!s.error && !help);
        q<HTMLButtonElement>("#hn-hint").disabled = help || !!variant;
        q("#hn-left").textContent = String(distance(stage, s.pegs));
        if (help) {
          hint = undefined;
          held = -1;
          return;
        }
        if (hint && (s.pick !== hint.from || s.error)) hint = undefined;
        if (hint) q(`[data-move="${hint.to}"]`).classList.add("hn-tip");
        // Animate the real disc from its prior position over the post tops.
        if (
          !ctx.reducedMotion &&
          !hud.querySelector(".hn-dropping") &&
          origin &&
          held > 0 &&
          s.pick === -1
        ) {
          const ring = q(`[data-disc="${held}"]`);
          const end = ring.getBoundingClientRect();
          const dx = origin.left - end.left,
            dy = origin.top - end.top;
          if (Math.abs(dx) > 2) {
            const high =
              q(".hn-pole").getBoundingClientRect().top - end.bottom - 4;
            ring.animate(
              [
                { transform: `translate(${dx}px,${dy}px)` },
                { transform: `translate(${dx}px,${high}px)`, offset: 0.28 },
                { transform: `translate(0,${high}px)`, offset: 0.72 },
                { transform: "none" },
              ],
              { duration: 280, easing: "ease-in-out" },
            );
          }
        }
        held = s.pegs[s.pick]?.at(-1) ?? -1;
        origin =
          held > 0
            ? q(`[data-disc="${held}"]`).getBoundingClientRect()
            : undefined;
      },
    })({ ...ctx, restart });
    if (stopped) {
      controller.destroy();
      return;
    }
    table = controller;
    const wrap = q(".table-wrap");
    const title =
      stage.mode.name[lang] + " · " + stage.count + t(" discs", " discos");
    wrap.insertAdjacentHTML(
      "afterbegin",
      `<div class="hn-overview">
    <div class="hn-heading"><div><strong>${title}</strong><span>${stage.mode.path[lang]}</span></div>
    ${variant ? "" : `<button id="hn-stages" aria-haspopup="dialog">${t("Challenges", "Retos")} ▾</button>`}</div>
    <div class="hn-stats"><span>${t("Minimum", "Mínimo")} <b>${min}</b></span><span>${t("Left", "Faltan")} <b id="hn-left"></b></span><span>${t("Best", "Récord")} <b>${best ?? "—"}</b></span></div></div>`,
    );
    q("#rules").insertAdjacentHTML(
      "beforebegin",
      `<button id="hn-hint" ${variant ? "hidden" : ""}>${t("Hint", "Pista")}</button>`,
    );
    q(".readout").insertAdjacentHTML(
      "beforebegin",
      `<div class="hn-goal">${t("Build the tower on C", "Monta la torre en C")}<span>${t("Small discs on top of larger ones", "Los discos pequeños van encima de los grandes")}</span></div>`,
    );
    if (!variant) {
      menu = challengeMenu(ctx, stage, (s) => {
        void mount(s);
      });
      q("#hn-stages").onclick = () => {
        cancelDrag?.();
        menu?.showModal();
      };
    }
    q("#hn-hint").onclick = () => {
      if (variant || showHelp || state.end) return;
      const step = advice(stage, state.pegs);
      if (!step) return;
      const select = (i: number) =>
        q<HTMLButtonElement>(`[data-move="${i}"]`).click();
      if (state.pick >= 0 && state.pick !== step.from) select(state.pick);
      if (state.pick < 0) select(step.from);
      hint = step;
      q(".tabletop").classList.remove("hn-error");
      q(`[data-move="${step.to}"]`).classList.add("hn-tip");
      q(".readout strong").textContent =
        t("Disc ", "Disco ") +
        step.disc +
        " · " +
        posts[step.from] +
        " → " +
        posts[step.to] +
        t(" (shortest path)", " (ruta óptima)");
    };
    cancelDrag = dragDiscs(q(".surface"), stage, () => state);
    table.start();
  }
  await mount(stage, !!ctx.restart && (!next || !!variant));
  return {
    start() {},
    draw(dt) {
      table.draw(dt);
    },
    update(dt) {
      table.update(dt);
    },
    resize(dpr) {
      table.resize(dpr);
    },
    pause() {
      cancelDrag?.();
      menu?.close();
      table.pause();
    },
    resume() {
      table.resume();
    },
    destroy() {
      stopped = true;
      scope.abort();
      menu?.close();
      cancelDrag?.();
      table.destroy();
    },
    back() {
      if (menu?.open) {
        menu.close();
        return true;
      }
      return false;
    },
    snapshot: () => table.snapshot(),
    replay: () =>
      stage === standard
        ? table.replay!()
        : { seed: stage.id, level: challengeLevel },
    recordKey: () => recordKey(stage),
    panel(root, kind) {
      if (kind !== "end" || variant) return;
      const moves = (table.snapshot() as Tower).steps;
      const best = bestMoves(ctx, stage) ?? moves;
      const details = root.querySelector<HTMLParagraphElement>("section > p");
      if (details)
        details.textContent = [
          stage.mode.name[lang] + " · " + stage.count + t(" discs", " discos"),
          moves === minimum(stage)
            ? t("Perfect!", "¡Perfecto!")
            : t("Tower complete", "Torre completa"),
          moves +
            t(" moves", " jugadas") +
            " · " +
            t("Minimum ", "Mínimo ") +
            minimum(stage),
          t("Personal best ", "Récord personal ") +
            best +
            t(" moves", " jugadas"),
        ].join("\n");
      if (details) details.style.whiteSpace = "pre-line";
      const following = stages
        .slice(stages.indexOf(stage) + 1)
        .concat(stages.slice(0, stages.indexOf(stage)));
      const target =
        following.find((s) => bestMoves(ctx, s) === undefined) ?? following[0];
      const restart = root.querySelector<HTMLButtonElement>("#restart")!;
      const advance = document.createElement("button");
      advance.className = "primary";
      advance.textContent =
        t("Next", "Siguiente") +
        " · " +
        target.mode.name[lang] +
        " · " +
        target.count +
        t(" discs", " discos");
      advance.onclick = () => {
        ctx.save({ hanoiNext: target.id });
        restart.click();
      };
      restart.classList.remove("primary");
      restart.before(advance);
    },
  };
}
