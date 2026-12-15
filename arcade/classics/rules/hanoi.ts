import { adaptLegacyPause, clearChallengeRoute } from "../../kit/pause";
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
import {
  challengeMenu,
  bestMoves,
  recordKey,
  confirmReset,
  stageTitle,
  slotFor,
  moveCount,
} from "../hanoi/menu";
import { dragDiscs } from "../hanoi/interaction";

export const rules = towerRules(standard);
// Legacy invitations use level 1. Level 2 stores the board id in the seed,
// which is otherwise unused by a deterministic Hanoi board.
const challengeLevel = 2;
let showMenuOnLaunch = false;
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
    menu: ReturnType<typeof challengeMenu> | undefined,
    cancelDrag: (() => void) | undefined;
  let stopped = false;
  const openMenu = () => {
    cancelDrag?.();
    ctx.input.reset();
    menu?.open((table.snapshot!() as Tower).steps);
  };
  const leave = () => {
    showMenuOnLaunch = true;
    if (ctx.openGameMenu) ctx.openGameMenu();
    else {
      clearChallengeRoute();
      location.reload();
    }
  };
  function navigation(
    root: HTMLElement,
    kind: "paused" | "end",
    resume: () => void,
  ) {
    if (root.querySelector("#hn-home")) return;
    const restart = root.querySelector<HTMLButtonElement>("#restart")!;
    const home = document.createElement("button");
    home.id = "hn-home";
    home.textContent = t("Main menu", "Menú principal");
    root.querySelector("section")!.classList.add("hn-panel");
    if (kind === "end") {
      home.onclick = leave;
      restart.after(home);
      return;
    }
    const moves = (table.snapshot!() as Tower).steps;
    root.querySelector("section > p")!.textContent =
      stageTitle(ctx, stage) + " · " + moveCount(ctx, moves);
    restart.before(home);
    home.onclick = () => {
      resume();
      openMenu();
    };
    if (moves || variant) {
      const reset = restart.onclick!;
      confirmReset(ctx, restart, (event) => reset.call(restart, event));
      if (variant && ctx.quit)
        confirmReset(ctx, root.querySelector("#exit")!, ctx.quit);
    }
  }
  const scope = new AbortController();
  // While the chooser is open, keep shortcuts from reaching the hidden board.
  window.addEventListener(
    "keydown",
    (e) => {
      // A held key must never confirm the destructive action it just armed.
      if (
        e.repeat &&
        e.key === "Enter" &&
        e.target instanceof HTMLElement &&
        e.target.matches("[data-sure]")
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (!menu?.sheet.open) return;
      e.stopImmediatePropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        menu.sheet.close();
      }
    },
    { capture: true, signal: scope.signal },
  );
  const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
    hud.querySelector<T>(selector)!;
  async function mount(selected: Stage, restart = false) {
    menu?.sheet.close();
    cancelDrag?.();
    table?.destroy();
    stage = selected;
    const slot = slotFor(stage);
    if (!variant) ctx.save({ classicSlot: slot, hanoiNext: 0 });
    const min = minimum(stage),
      best = bestMoves(ctx, stage);
    let lastSteps = -1;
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
        if (lastSteps >= 0 && s.steps > lastSteps && !help) {
          const landed = s.pegs.findIndex((stack) => stack.at(-1) === held);
          if (landed >= 0) {
            ctx.audio.tone(
              740 - held * 46,
              600 - held * 36,
              0.135,
              0.07,
              "sine",
              0.07,
            );
            if (!ctx.reducedMotion)
              q(`[data-move="${landed}"] .hn-base`).animate(
                [
                  { filter: "brightness(1)" },
                  { filter: "brightness(1.52)" },
                  { filter: "brightness(1)" },
                ],
                {
                  duration: 320,
                  delay: hud.querySelector(".hn-dropping") ? 0 : 195,
                },
              );
          }
        }
        lastSteps = s.steps;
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
    const title = stageTitle(ctx, stage);
    q(".tabletop").dataset.path = String(stage.mode.id);
    wrap.insertAdjacentHTML(
      "afterbegin",
      `<div class="hn-overview">
    <div class="hn-heading"><div><strong>${title}</strong><span>${stage.mode.path[lang]}</span></div>
    ${variant ? "" : `<button id="hn-stages" aria-haspopup="dialog">${t("Menu", "Menú")} ▾</button>`}</div>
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
    menu = challengeMenu(
      ctx,
      stage,
      (s) => {
        void mount(s);
      },
      leave,
    );
    if (!variant) q("#hn-stages").onclick = openMenu;
    q("#hn-hint").onclick = () => {
      if (variant || showHelp || state.end) return;
      const step = advice(stage, state.pegs);
      if (!step) return;
      const select = (i: number) =>
        q<HTMLButtonElement>(`[data-move="${i}"]`).click();
      if (state.pick >= 0 && state.pick !== step.from) select(state.pick);
      if (state.pick < 0) select(step.from);
      hint = step;
      ctx.audio.tone(640, 920, 0.12, 0.065, "sine");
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
    start() {
      if (showMenuOnLaunch) {
        showMenuOnLaunch = false;
        openMenu();
      }
    },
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
      menu?.sheet.close();
      table.pause();
      if (!ctx.openGameMenu) adaptLegacyPause(hud, navigation);
    },
    resume() {
      table.resume();
    },
    destroy() {
      stopped = true;
      scope.abort();
      menu?.sheet.close();
      cancelDrag?.();
      table.destroy();
    },
    back() {
      if (menu?.sheet.open) {
        menu.sheet.close();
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
    panel(root, kind, resume) {
      navigation(root, kind, resume);
      if (kind !== "end" || variant) return;
      const moves = (table.snapshot() as Tower).steps;
      const best = bestMoves(ctx, stage) ?? moves;
      const details = root.querySelector<HTMLParagraphElement>("section > p");
      if (details)
        details.textContent = [
          stageTitle(ctx, stage),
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
        t("Next", "Siguiente") + " · " + stageTitle(ctx, target);
      advance.onclick = () => {
        ctx.save({ hanoiNext: target.id });
        restart.click();
      };
      restart.classList.remove("primary");
      restart.before(advance);
    },
  };
}
