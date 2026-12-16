import type { Game, GameContext } from "../../kit/core";
import { ensureInteractiveStyle } from "../../kit/game-style";
import { adaptLegacyPause, clearChallengeRoute } from "../../kit/pause";
import { Run, keyFor, read, persist, bestKey, starKey } from "./run";
import { daily, make, seedFor, grade, nowDay } from "./puzzle";
import { chart, confirm, title, marks, count } from "./interface";
import { mount } from "./board";
import { cue } from "./sound";

type Launch = { slot: number; seed?: number; menu?: boolean };
let next: Launch | undefined;
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, t, audio, variant, saved } = ctx;
  const ui = mount(ctx);
  await ensureInteractiveStyle(
    "pairs",
    ui.menu,
    () =>
      getComputedStyle(ui.root).getPropertyValue("--pm-ready").trim() === "1",
  );
  const request = variant ? undefined : next;
  next = undefined;
  const scope = new AbortController();
  const slotKey = (slot: number) =>
    keyFor(slot, variant === "friend" ? "friend." + ctx.seed : variant);
  const exists = () => {
    try {
      return !!localStorage.getItem(keyFor(0));
    } catch {
      return false;
    }
  };
  const previous = saved.classicSlot;
  const current =
    Number.isInteger(previous) && previous >= 0 && previous <= daily
      ? previous
      : exists()
        ? 0
        : 1;
  let run: Run, held: Run | undefined, menu: HTMLDialogElement | undefined;
  let paused = false,
    ended = false,
    help = false,
    delay = 0;
  const learning = () =>
    !run.done &&
    (!!held ||
      (!variant && run.level.slot === 1 && !saved.forestTaught && !run.helped));
  function remember() {
    if (held) return;
    persist(run, slotKey(run.level.slot));
    if (
      !variant &&
      run.log.length &&
      !run.done &&
      saved.classicSlot !== run.level.slot
    )
      ctx.save({ classicSlot: run.level.slot });
  }
  function paint(hint = false) {
    ui.paint(run, learning(), !!held, hint);
  }
  function resetView() {
    delay = 0;
    ui.btn("rules").textContent = t("Rules", "Reglas");
    help = false;

    ui.slider.inert = false;
    ui.el(".rule-sheet")?.remove();
    ui.btn("rules").setAttribute("aria-expanded", "false");
    ui.setup(run);
    paint();
  }
  function load(slot: number, retry?: number) {
    const key = slotKey(slot);
    const seed = retry ?? (slot ? seedFor(slot) : ctx.seed);
    let old = retry === undefined ? read(key, slot, seed) : undefined;
    if (!old && variant === "friend" && retry === undefined) {
      const previous = keyFor(0, "friend");
      old = read(previous, 0, seed);
      if (old) {
        persist(old, key);
        try {
          if (localStorage.getItem(key)) localStorage.removeItem(previous);
        } catch {}
      }
    }
    run = old ?? new Run(make(slot, seed));
    if (!variant && saved.classicSlot !== slot && (!request?.menu || run.steps))
      ctx.save({ classicSlot: slot });
    remember();
    resetView();
  }
  const slot = variant ? 0 : (request?.slot ?? current);
  load(
    slot,
    request?.seed ??
      (ctx.restart ? (slot ? seedFor(slot) : ctx.seed) : undefined),
  );
  function home() {
    if (menu) {
      menu.close();
      menu.remove();
      menu = undefined;
    }
    ctx.input.reset();
    ctx.round?.("play");
  }
  function practice() {
    if (!held) held = run;
    run = new Run(make(1, seedFor(1)));
    resetView();
    home();
  }
  function restore() {
    if (!held) return;
    run = held;
    held = undefined;
    resetView();
  }
  function leave(dest: Launch) {
    next = dest;
    if (ctx.openGameMenu) ctx.openGameMenu();
    else {
      clearChallengeRoute();
      location.reload();
    }
  }
  function askLeave(parent: HTMLElement) {
    confirm(
      parent,
      t,
      t("Leave challenge?", "¿Salir del reto?"),
      t(
        "Reopen the challenge to resume.",
        "Vuelve a abrir el reto para continuar.",
      ),
      () => leave({ slot: current, menu: true }),
    );
  }
  function open() {
    if (paused || menu || ended || delay) return;
    restore();
    if (variant) {
      askLeave(ui.root);
      return;
    }
    if (help) toggleHelp();
    paint();
    ctx.input.reset();
    ctx.round?.("pause");
    menu = chart(
      run,
      saved,
      t,
      (n, shuffle) => {
        if (
          n === run.level.slot &&
          !shuffle &&
          (n !== daily || run.level.seed === seedFor(daily))
        ) {
          home();
          return;
        }
        ctx.round?.("reset");
        load(
          n,
          shuffle ? crypto.getRandomValues(new Uint32Array(1))[0] : undefined,
        );
        home();
      },
      practice,
      home,
    );
    ui.root.append(menu);
    menu.showModal();
  }
  function finish() {
    if (held) {
      restore();
      if (!variant) open();
      return;
    }
    ended = true;
    const { slot, seed, par } = run.level,
      moves = run.steps;
    const rating = grade(par, moves, run.helped, run.undone);
    const data: Record<string, number> = {};
    if (slot && slot !== daily) {
      data[starKey(slot)] = Math.max(saved[starKey(slot)] || 0, rating);
      data[bestKey(slot)] = Math.min(saved[bestKey(slot)] || Infinity, moves);
      if (slot === 1) data.forestTaught = 1;
      if (slot + 1 < daily && !saved[starKey(slot + 1)])
        data.classicSlot = slot + 1;
    }
    let extra = "";
    if (slot === daily && seedFor(daily) === seed) {
      const day = nowDay();
      data.forestDay = day;
      data.forestStreak =
        saved.forestDay === day
          ? saved.forestStreak || 1
          : saved.forestDay === day - 1
            ? (saved.forestStreak || 0) + 1
            : 1;
      data.dailyBest =
        saved.forestDay === day
          ? Math.min(saved.dailyBest || Infinity, moves)
          : moves;
      extra =
        "<br>" +
        t("Streak ", "Racha ") +
        data.forestStreak +
        t(" · Best ", " · Mejor ") +
        data.dailyBest;
    }
    if (Object.keys(data).length) ctx.save(data);
    remember();
    const detail =
      (slot ? title(slot, t) : t("All pairs found", "Todas las parejas")) +
      " · " +
      count(moves, t) +
      (par
        ? "<br><span class=pm-award>" +
          marks(rating) +
          "</span>" +
          " · " +
          t("Target ", "Meta ") +
          par +
          (run.helped ? t(" · Hint used", " · Con pista") : "")
        : "") +
      extra;
    ctx.finish(Math.max(1, 1000 - moves), detail, true);
  }
  const blocked = () =>
    paused ||
    ended ||
    delay > 0 ||
    !!menu ||
    !!ui.root.querySelector("dialog[open]") ||
    hud.inert;

  function historyMove(key: "undo" | "redo") {
    if (blocked() || help) return;
    run[key]();
    remember();
    paint();
    cue(audio, "undo");
  }
  function toggleHelp() {
    help = !help;
    ui.instructions(run, help);
    ui.slider.inert = help;
    for (const key of ["undo", "redo", "pmHint"]) ui.btn(key).disabled = help;
    if (!help) paint();
  }
  function suggest() {
    if (blocked() || help || variant) return;
    run.helped = true;
    remember();
    paint(true);
    cue(audio, "hint");
  }
  ui.menu.onclick = open;
  ui.btn("rules").onclick = toggleHelp;
  ui.btn("undo").onclick = () => historyMove("undo");
  ui.btn("redo").onclick = () => historyMove("redo");
  ui.btn("pmHint").onclick = suggest;
  ui.root.addEventListener("click", (e) => {
    const id = (e.target as HTMLElement).id;
    if (id === "pmSkip") {
      if (held) {
        restore();
        open();
      } else {
        ctx.save({ forestTaught: 1 });
        paint();
      }
    }
    if (id === "pmPractice") {
      toggleHelp();
      practice();
    }
  });
  const tileAt = (el: Element | null) =>
    Number(el?.closest<HTMLElement>("[data-move]")?.dataset.move);
  ui.slider.onclick = (e) => {
    const i = tileAt(e.target as Element);
    if (blocked() || help || !run.change(i)) return;
    const match = !run.open.length;
    if (!run.done) remember();
    paint();
    ui.animate(run, i);
    cue(
      audio,
      match ? "match" : run.missed ? "miss" : "flip",
      match ? run.chain : run.open.length,
    );
    if (run.done) delay = ctx.reducedMotion ? 0.18 : 0.56;
  };
  window.addEventListener(
    "keydown",
    (e) => {
      if (blocked() || e.altKey) return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (["z", "y"].includes(k)) {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat) historyMove(k === "y" || e.shiftKey ? "redo" : "undo");
        }
        return;
      }
      const target = e.target as HTMLElement;
      if (
        (k === "enter" || k === " ") &&
        ui.root.contains(target) &&
        target.matches("button")
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) target.click();
        return;
      }
      if (help) return;
      if (k === "h") {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) suggest();
        return;
      }
      if (!k.startsWith("arrow")) return;
      e.preventDefault();
      e.stopPropagation();
      const i = tileAt(document.activeElement),
        n = run.level.n;
      const row = Math.floor(i / n),
        col = i % n;
      const step =
        (
          {
            arrowleft: col > 0 ? -1 : 0,
            arrowright: col < n - 1 ? 1 : 0,
            arrowup: row > 0 ? -n : 0,
            arrowdown: row < run.b.length / n - 1 ? n : 0,
          } as Record<string, number>
        )[k] || 0;
      ui.tiles[Number.isInteger(i) ? i + step : 0].focus({
        preventScroll: true,
      });
    },
    { capture: true, signal: scope.signal },
  );
  const panel: NonNullable<Game["panel"]> = (root, kind, resume) => {
    const restart = root.querySelector<HTMLButtonElement>("#restart");
    if (!restart || root.querySelector("#pmHome")) return;
    const original = restart.onclick;
    const done = kind === "end";
    const { slot, seed } = run.level;
    function add(id: string, text: string, fn: () => void) {
      const b = document.createElement("button");
      b.id = id;
      b.textContent = text;
      b.onclick = fn;
      restart!.before(b);
    }
    if (done && slot > 0 && slot < daily - 1)
      add("pmNext", t("Next stage", "Siguiente nivel"), () =>
        leave({ slot: slot + 1 }),
      );
    if (done && !slot && !variant)
      add("pmShuffle", t("New shuffle", "Nueva mezcla"), () =>
        leave({ slot, seed: crypto.getRandomValues(new Uint32Array(1))[0] }),
      );
    add("pmHome", t("Game menu", "Menú del juego"), () => {
      if (variant) {
        if (done) leave({ slot: current, menu: true });
        else askLeave(root);
      } else if (done) leave({ slot, menu: true });
      else {
        resume();
        open();
      }
    });
    if (!done) {
      const text = root.querySelector("p");
      if (text)
        text.textContent =
          (held
            ? t("Guide", "Guía")
            : variant === "daily"
              ? "ATS Daily"
              : title(slot, t)) +
          " · " +
          count(run.steps, t);
    }
    restart.textContent = t("Retry board", "Repetir tablero");
    restart.onclick = () => {
      if (done) {
        if (variant) {
          restart.onclick = original;
          restart.click();
        } else leave({ slot, seed });
        return;
      }
      const retry = () => {
        resume();
        if (held) {
          practice();
          return;
        }
        ctx.round?.("reset");
        load(slot, seed);
        ctx.round?.("play");
      };
      if (run.log.length || run.future.length)
        confirm(
          root,
          t,
          t("Retry this board?", "¿Repetir el tablero?"),
          t(
            "Clears your moves. Stars are kept.",
            "Se borrarán las jugadas. Conservas las estrellas.",
          ),
          retry,
        );
      else retry();
    };
  };
  return {
    start() {
      if (request?.menu) open();
    },
    update(dt) {
      if (delay > 0 && (delay = Math.max(0, delay - dt)) === 0) finish();
    },
    draw() {},
    resize() {},
    pause() {
      paused = true;

      adaptLegacyPause(hud, panel);
    },
    resume() {
      paused = false;
    },
    suspend: () =>
      delay > 0 || !!menu || !!ui.root.querySelector("dialog[open]"),
    back() {
      if (ui.root.querySelector("dialog[open]")) return true;
      if (help) {
        toggleHelp();
        return true;
      }
      if (held) {
        restore();
        if (!variant) open();
        return true;
      }
      return false;
    },
    destroy() {
      scope.abort();
      menu?.remove();
      ui.root.remove();
    },
    snapshot: () => ({
      open: run.open.slice(),
      cleared: run.cleared.slice(),
      steps: run.steps,
      seed: run.level.seed,
      slot: run.level.slot,
    }),
    replay: () => ({ seed: run.level.seed, level: 1 }),
    canChallenge: () => !run.level.slot,
    recordKey: () => (run.level.slot ? "forestBest" + run.level.slot : "best"),
    resultSound: () => cue(audio, "win"),
    panel,
  };
}
