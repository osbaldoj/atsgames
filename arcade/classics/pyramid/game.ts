import type { GameContext, Game } from "../../kit/core";
import { ensureInteractiveStyle } from "../../kit/game-style";
import { adaptLegacyPause } from "../../kit/pause";
import { tabletop } from "../table";
import { rank } from "../rules/patience";
import { rules, exposed, type Position } from "./model";
import {
  dayAt,
  guide,
  explain,
  starsFor,
  seedOf,
  trail,
  todaySlot,
  faces,
} from "./strategy";
import { readProgress, persist } from "./progress";
import { menu, nameOf, chapterOf } from "./menu";
import { scene, cue } from "./theme";

// The host creates a new round after a result. Pass only the next destination,
// never a live board, across that remount.
type Start = { slot: number; menu?: boolean; seed?: number };
let next: Start | undefined;
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, t, variant } = ctx,
    book = readProgress(),
    request = variant ? undefined : next;
  next = undefined;
  const probe = document.createElement("section");
  probe.className = "tabletop pyramid";
  hud.replaceChildren(probe);
  await ensureInteractiveStyle(
    "pyramid",
    probe,
    () => getComputedStyle(probe).getPropertyValue("--py-ready").trim() === "1",
  );
  let board: Game,
    dialog: HTMLDialogElement | undefined,
    slot = variant ? 0 : (request?.slot ?? book.slot);
  let seed = ctx.seed,
    day = dayAt(),
    paused = false,
    dead = false,
    loading = false,
    help = false,
    lastSteps = -1,
    complete = false;
  const find = <T extends HTMLElement = HTMLElement>(s: string) =>
    hud.querySelector<T>(s)!;
  const state = () => board.snapshot() as Position;
  const isStage = () => slot > 0 && slot < todaySlot;
  function highlight(m: readonly number[]) {
    for (const el of hud.querySelectorAll(".py-guide"))
      el.classList.remove("py-guide");
    for (const i of m)
      find('[data-move="' + i + '"]')?.classList.add("py-guide");
  }
  function hint() {
    if (
      loading ||
      help ||
      paused ||
      complete ||
      state().end ||
      find<HTMLButtonElement>("#finish-cards").disabled
    )
      return;
    const s = state();
    if (s.pick >= 0) find("#undo").click();
    const current = state(),
      tip = guide(current);
    highlight(tip.move);
    find(".readout strong").textContent = explain(
      current,
      tip,
      t,
      rules.cards!.moves(current).length > 0,
    );
    if (isStage() && !book.helped.includes(slot)) {
      book.helped.push(slot);
      persist(book);
    }
    cue(ctx, "hint");
  }
  function paint(s: Position, rulesOpen: boolean) {
    help = rulesOpen;
    const bar = find<HTMLButtonElement>("#pyHint");
    bar.disabled =
      help || !!s.end || find<HTMLButtonElement>("#finish-cards").disabled;
    const left = s.p.filter(Boolean).length;
    const used = 24 - s.stock.length;
    const goal = trail[slot - 1]?.[1];
    find(".py-score").textContent =
      28 -
      left +
      "/28 · " +
      t("Draws ", "Robos ") +
      used +
      (goal !== undefined ? " / " + goal : "");
    find(".py-progress").style.setProperty(
      "--cleared",
      String((28 - left) / 28),
    );
    const message = find(".readout strong");
    const stuck = !s.end && !s.stock.length && !rules.cards!.moves(s).length;
    find(".tabletop").classList.toggle("py-stuck", stuck);
    if (!help) {
      highlight([]);
      const invalid = message.textContent === rules.rejection!(s, t);
      if (slot === 1 && s.steps < 3 && !s.end && !invalid) {
        if (s.pick < 0) {
          const tip = guide(s);
          highlight(tip.move);
          message.textContent =
            s.steps === 0
              ? t("Tap A + Q to make 13", "Toca A + Q para sumar 13")
              : explain(s, tip, t, true);
        } else if (s.steps === 0 && [24, 26].includes(s.pick))
          message.textContent =
            t("A + Q = 13 · Tap ", "A + Q = 13 · Toca ") +
            (s.pick === 24 ? "Q" : "A");
      }
      if (!invalid && s.pick >= 0 && !stuck && rules.cards!.targets(s).length) {
        const n = rank(exposed(s, s.pick));
        message.textContent = faces[n] + " + " + faces[13 - n] + " = 13";
      }
      if (lastSteps >= 0 && s.steps > lastSteps && !ctx.reducedMotion) {
        const meter = find(".py-progress i");
        meter.getAnimations().forEach((a) => a.cancel());
        meter.animate([{ filter: "brightness(2.5)" }, { filter: "none" }], {
          duration: 360,
        });
      }
      lastSteps = s.steps;
    }
  }
  function finish(score: number, details: string, win?: boolean) {
    if (complete || dead) return;
    complete = true;
    const n = 24 - state().stock.length;
    if (!variant) {
      if (isStage()) {
        const target = trail[slot - 1][1],
          assisted = book.helped.includes(slot);
        const stars = starsFor(n, target, assisted);
        book.stars[slot - 1] = Math.max(book.stars[slot - 1], stars);
        book.helped = book.helped.filter((x) => x !== slot);
        details =
          "★".repeat(stars) +
          "☆".repeat(3 - stars) +
          " · " +
          t("Draws ", "Robos ") +
          n +
          "/" +
          target +
          " · " +
          (assisted
            ? t("Hint used", "Con pista")
            : t("No hints", "Sin pistas"));
      } else if (slot === todaySlot) {
        book.won = day;
        details = t("Daily deal cleared", "Reto diario superado");
      } else delete book.classicSeed;
      persist(book);
    }
    ctx.finish(score, details, win);
  }
  function closeDialog() {
    dialog?.close();
    dialog?.remove();
    dialog = undefined;
  }
  async function load(n: number, reset = false, repeat?: number) {
    if (dead || loading) return;
    loading = true;
    closeDialog();
    board?.destroy();
    complete = false;
    help = false;
    slot = n;
    lastSteps = -1;
    paused = false;
    day = dayAt();
    if (!variant) {
      book.slot = n;
      if (n === todaySlot) {
        reset ||= book.day !== day;
        book.day = day;
      }
      if (reset) book.helped = book.helped.filter((x) => x !== n);
      persist(book);
    }
    seed = seedOf(
      n,
      day,
      repeat ??
        (variant
          ? ctx.seed
          : reset
            ? Date.now() >>> 0
            : (book.classicSeed ?? ctx.seed)),
    );
    const game = await tabletop(rules, {
      slot: n,
      fixedSeed: n > 0,
      painted: paint,
      feedback: (s, i, result) =>
        cue(
          ctx,
          result < 0
            ? "blocked"
            : !result
              ? "lift"
              : i === 28
                ? "deal"
                : "pair",
        ),
    })({ ...ctx, seed, restart: reset, finish });
    if (dead) {
      game.destroy();
      return;
    }
    board = game;
    seed = game.replay!().seed;
    if (!n && !variant) {
      book.classicSeed = seed;
      persist(book);
    }
    const root = find(".tabletop");
    root.dataset.zone = String(
      isStage() ? chapterOf(n) : slot === todaySlot ? 1 : 0,
    );
    root.insertAdjacentHTML("afterbegin", scene());
    find(".table-title").innerHTML =
      `<button id="pyMenu">☰ &nbsp;${variant ? t("Menu", "Menú") : nameOf(n, t)}</button>`;
    find(".table-wrap").insertAdjacentHTML(
      "afterbegin",
      `<div class="py-head"><span>${t("Pyramid", "Pirámide")}</span><span class="py-score"></span></div><div class="py-progress"><i></i></div>`,
    );
    find("#rules").insertAdjacentHTML(
      "beforebegin",
      `<button id="pyHint">${t("Hint", "Pista")}</button>`,
    );
    find("#pyHint").onclick = hint;
    find("#finish-cards").addEventListener("click", () => {
      find<HTMLButtonElement>("#pyHint").disabled = true;
    });
    find("#pyMenu").onclick = show;
    board.start();
    loading = false;
    ctx.round?.("play");
  }
  function resumeMenu() {
    closeDialog();
    board.resume();
    ctx.round?.("play");
    find("#pyMenu").focus({ preventScroll: true });
  }
  function show() {
    if (dead || loading || paused || dialog || state().end) return;
    if (variant) {
      ctx.openGameMenu?.();
      return;
    }
    board.pause();
    ctx.round?.("pause");
    dialog = menu(
      book,
      t,
      (newSlot, reset) => {
        if (
          newSlot === slot &&
          !reset &&
          (slot !== todaySlot || dayAt() === day)
        )
          return resumeMenu();
        ctx.round?.("reset");
        void load(newSlot, reset);
      },
      resumeMenu,
      false,
    );
    hud.append(dialog);
    dialog.showModal();
  }
  const panel: NonNullable<Game["panel"]> = (panel, kind, resume) => {
    const restart = panel.querySelector<HTMLButtonElement>("#restart");
    if (!restart || panel.querySelector("#pyHome") || dead) return;
    const ended = kind === "end";
    const add = (id: string, title: string, action: () => void) => {
      const el = document.createElement("button");
      el.id = id;
      el.textContent = title;
      el.onclick = action;
      restart.before(el);
    };
    if (!ended && state().end) {
      restart.textContent = t("See result", "Ver resultado");
      restart.onclick = resume;
      return;
    }
    const leave = (dest: Start) => {
      next = dest;
      if (ctx.openGameMenu) ctx.openGameMenu();
      else {
        restart.onclick = original;
        restart.click();
      }
    };
    const original = restart.onclick;
    if (ended && isStage() && slot < trail.length)
      add("pyNext", t("Next stage", "Siguiente etapa"), () =>
        leave({ slot: slot + 1 }),
      );
    add("pyHome", t("Game menu", "Menú del juego"), () => {
      if (variant) {
        if (ctx.openGameMenu) ctx.openGameMenu();
        else resume();
        return;
      }
      if (ended) leave({ slot, menu: true });
      else {
        resume();
        show();
      }
    });
    if (!ended) {
      const text = panel.querySelector("p");
      if (text)
        text.textContent =
          nameOf(slot, t) +
          " · " +
          state().p.filter(Boolean).length +
          t(" cards left", " cartas restantes");
    }
    restart.textContent = t("Retry deal", "Repetir reparto");
    restart.onclick = () => {
      if (ended) {
        if (variant) {
          restart.onclick = original;
          restart.click();
          return;
        }
        leave({ slot, seed });
        return;
      }
      const retry = () => {
        resume();
        ctx.round?.("reset");
        void load(slot, true, seed);
      };
      if (!state().steps) return retry();
      const question = document.createElement("dialog");
      question.className = "py-dialog py-confirm";
      question.setAttribute("aria-labelledby", "py-question");
      question.innerHTML = `<h2 id="py-question">${t("Retry this deal?", "¿Repetir este reparto?")}</h2><p>${t("Current moves will be erased. Your stars stay safe.", "Se borrarán las jugadas actuales. Conservas tus estrellas.")}</p><footer><button id="pyKeep">${t("Cancel", "Cancelar")}</button><button id="pyRetry">${t("Retry", "Repetir")}</button></footer>`;
      panel.append(question);
      const dismiss = () => {
        question.close();
        question.remove();
        restart.focus();
      };
      question.oncancel = (e) => {
        e.preventDefault();
        dismiss();
      };
      question.querySelector<HTMLButtonElement>("#pyKeep")!.onclick = dismiss;
      question.querySelector<HTMLButtonElement>("#pyRetry")!.onclick = () => {
        dismiss();
        retry();
      };
      question.showModal();
    };
  };
  await load(slot, !!ctx.restart || request?.seed !== undefined, request?.seed);
  return {
    start() {
      if (request?.menu) show();
    },
    update(dt) {
      if (!loading && !dialog && !paused) board.update(dt);
    },
    draw() {},
    resize() {},
    suspend: () => !!dialog,
    pause() {
      paused = true;
      board.pause();
      adaptLegacyPause(hud, panel);
    },
    resume() {
      paused = false;
      if (!dialog) board.resume();
    },
    back() {
      if (dialog) {
        resumeMenu();
        return true;
      }
      if (help) {
        find("#rules").click();
        return true;
      }
      return false;
    },
    destroy() {
      dead = true;
      closeDialog();
      board.destroy();
    },
    snapshot: () => board.snapshot(),
    panel,
    replay: () => board.replay!(),
    resultSound: () => cue(ctx, "win"),
  };
}
