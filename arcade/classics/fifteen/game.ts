import type { Game, GameContext } from "../../kit/core";
import { ensureInteractiveStyle } from "../../kit/game-style";
import { adaptLegacyPause, clearChallengeRoute } from "../../kit/pause";
import { Run, keyFor, read, persist, bestKey, starKey } from "./run";
import { tide, dive, seedFor, stars, dayNumber } from "./levels";
import {
  chart,
  confirm,
  title,
  marks,
  count,
  pattern as titlePattern,
} from "./interface";
import { mount } from "./board";
import { cue } from "./sound";

type Launch = { slot: number; seed?: number; menu?: boolean };
let next: Launch | undefined;
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, t, audio, variant, saved } = ctx;
  const ui = mount(ctx);
  await ensureInteractiveStyle(
    "fifteen",
    ui.menu,
    () =>
      getComputedStyle(ui.root).getPropertyValue("--ft-ready").trim() === "1",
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
    Number.isInteger(previous) && previous >= 0 && previous <= tide
      ? previous
      : exists()
        ? 0
        : 1;
  let run: Run, held: Run | undefined, menu: HTMLDialogElement | undefined;
  let paused = false,
    ended = false,
    preview = false,
    help = false,
    hint: number | undefined;
  const learning = () =>
    !!held ||
    (!variant &&
      run.level.slot === 1 &&
      !saved.diveTaught &&
      !run.helped &&
      run.log.length < 4);
  const remember = () => {
    if (!held) {
      persist(run, slotKey(run.level.slot));
      if (
        !variant &&
        run.log.length &&
        !run.done &&
        saved.classicSlot !== run.level.slot
      )
        ctx.save({ classicSlot: run.level.slot });
    }
  };
  function paint(message = "", highlight?: number) {
    hint = highlight;
    if (
      !message &&
      !preview &&
      !learning() &&
      !run.log.length &&
      run.level.shape
    ) {
      message =
        titlePattern(run.level.shape, t) +
        " · " +
        t("See Goal first", "Consulta Meta") +
        " · " +
        run.level.par;
    }
    if (learning() && !message && !preview) {
      hint = run.suggest();
      const tile = run.b[hint];
      message = [
        t("Tap ", "Toca ") + tile + t(" beside the gap", " junto al hueco"),
        t("Now slide ", "Ahora desliza ") + tile,
        t("A check means in place", "✓ indica su lugar"),
        t("Finish with ", "Termina con ") + tile,
      ][Math.min(3, run.log.length)];
    }
    ui.paint(run, preview, hint, learning(), message, !!held);
  }
  function resetView() {
    help = false;
    preview = false;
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
    run = old ?? new Run(dive(slot, seed));
    if (
      !variant &&
      saved.classicSlot !== slot &&
      (!request?.menu || run.log.length)
    )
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
    run = new Run(dive(1, seedFor(1)));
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
    if (paused || menu || ended) return;
    restore();
    if (variant) {
      askLeave(ui.root);
      return;
    }
    if (help) toggleHelp();
    preview = false;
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
          (n !== tide || run.level.seed === seedFor(tide))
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
      moves = run.log.length;
    const rating = stars(par, moves, run.helped);
    const data: Record<string, number> = {};
    if (slot && slot !== tide) {
      data[starKey(slot)] = Math.max(saved[starKey(slot)] || 0, rating);
      data[bestKey(slot)] = Math.min(saved[bestKey(slot)] || Infinity, moves);
      if (slot === 1) data.diveTaught = 1;
      if (slot + 1 < tide && !saved[starKey(slot + 1)])
        data.classicSlot = slot + 1;
    }
    let extra = "";
    if (slot === tide && seedFor(tide) === seed) {
      const day = dayNumber();
      data.diveDay = day;
      data.diveStreak =
        saved.diveDay === day
          ? saved.diveStreak || 1
          : saved.diveDay === day - 1
            ? (saved.diveStreak || 0) + 1
            : 1;
      data.tideBest =
        saved.diveDay === day
          ? Math.min(saved.tideBest || Infinity, moves)
          : moves;
      extra =
        "<br>" +
        t("Streak ", "Racha ") +
        data.diveStreak +
        t(" · Best ", " · Mejor ") +
        data.tideBest;
    }
    if (Object.keys(data).length) ctx.save(data);
    remember();
    const detail =
      (slot ? title(slot, t) : t("In order", "En orden")) +
      " · " +
      count(moves, t) +
      (par
        ? "<br>" +
          marks(rating) +
          " · " +
          t("Min. ", "Mín. ") +
          par +
          (run.helped ? t(" · Hint used", " · Con pista") : "")
        : "") +
      extra;
    ctx.finish(Math.max(1, 1000 - moves), detail, true);
  }
  const blocked = () =>
    paused ||
    ended ||
    !!menu ||
    !!ui.root.querySelector("dialog[open]") ||
    hud.inert;
  function slide(i: number, history?: "undo" | "redo") {
    if (blocked() || help || preview) return;
    const gap = run.space,
      value = run.b[i];
    const moved = history ? run[history]() : run.move(i) ? i : undefined;
    if (moved === undefined) {
      if (!history) {
        cue(audio, "miss");
        paint(t("Only a neighbor can slide", "Mueve solo fichas vecinas"));
      }
      return;
    }
    const lock = run.b[gap] === run.level.goal[gap];
    cue(audio, history ? "undo" : lock ? "lock" : "glide", value ?? 0);
    if (!run.done) remember();
    paint();
    ui.animate(moved, gap, lock);
    if (run.done) finish();
  }
  function toggleHelp() {
    if (preview) {
      preview = false;
      paint();
    }
    help = !help;
    ui.instructions(run);
    ui.slider.inert = help;
    for (const key of ["undo", "redo", "ftHint", "ftGoal"])
      ui.btn(key).disabled = help;
    if (!help) paint();
  }
  function suggest() {
    if (blocked() || preview || help) return;
    if (!held) {
      run.helped = true;
      remember();
    }
    const i = run.suggest();
    paint(
      t("Slide ", "Desliza ") +
        run.b[i] +
        (run.level.par && run.path.length + run.log.length > run.level.par
          ? t(" · Recovery", " · Rescate")
          : t(" to the gap", " al hueco")),
      i,
    );
    cue(audio, "hint");
  }
  ui.menu.onclick = open;
  ui.btn("rules").onclick = toggleHelp;
  ui.btn("undo").onclick = () => slide(-1, "undo");
  ui.btn("redo").onclick = () => slide(-1, "redo");
  ui.btn("ftHint").onclick = suggest;
  ui.btn("ftGoal").onclick = () => {
    preview = !preview;
    paint();
  };
  ui.root.addEventListener("click", (e) => {
    const id = (e.target as HTMLElement).id;
    if (id === "ftSkip") {
      if (held) {
        restore();
        if (!variant) open();
      } else {
        ctx.save({ diveTaught: 1 });
        paint();
      }
    }
    if (id === "ftPractice") {
      toggleHelp();
      practice();
    }
  });
  let touch: { id: number; i: number; x: number; y: number } | undefined,
    suppress = false;
  ui.slider.onpointerdown = (e) => {
    if (blocked() || !e.isPrimary || e.button !== 0 || preview || help) return;
    const i = Number((e.target as HTMLElement).closest("button")?.dataset.move);
    suppress = false;
    if (!Number.isInteger(i)) return;
    touch = { id: e.pointerId, i, x: e.clientX, y: e.clientY };
    ui.slider.setPointerCapture(e.pointerId);
  };
  ui.slider.onpointerup = (e) => {
    if (!touch || touch.id !== e.pointerId) return;
    const { i, x, y } = touch;
    touch = undefined;
    suppress = true;
    const dx = e.clientX - x,
      dy = e.clientY - y,
      z = run.space,
      n = run.level.size;
    if (Math.hypot(dx, dy) < 12) {
      slide(i);
      return;
    }
    const dir = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * n;
    if (i + dir === z && run.legal(i)) slide(i);
    else if (i === z && run.legal(i - dir)) slide(i - dir);
    else if (!blocked())
      paint(t("Slide toward the gap", "Desliza hacia el hueco"));
  };
  ui.slider.onpointercancel = () => {
    touch = undefined;
    suppress = true;
  };
  ui.slider.onclick = (e) => {
    if (e.detail && suppress) return;
    const i = Number((e.target as HTMLElement).closest("button")?.dataset.move);
    if (Number.isInteger(i)) slide(i);
  };
  window.addEventListener(
    "keydown",
    (e) => {
      if (blocked() || e.altKey) return;
      const k = e.key.toLowerCase();
      const undo = (e.ctrlKey || e.metaKey) && ["z", "y"].includes(k);
      if (!undo && (e.ctrlKey || e.metaKey)) return;
      const n = run.level.size;
      const delta = (
        { arrowleft: 1, arrowright: -1, arrowdown: -n, arrowup: n } as Record<
          string,
          number
        >
      )[k];
      if (!undo && !delta && k !== "h" && k !== "g") return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat || help) return;
      if (undo) slide(-1, k === "y" || e.shiftKey ? "redo" : "undo");
      else if (k === "h") suggest();
      else if (k === "g") ui.btn("ftGoal").click();
      else slide(run.space + delta);
    },
    { capture: true, signal: scope.signal },
  );
  const panel: NonNullable<Game["panel"]> = (root, kind, resume) => {
    const restart = root.querySelector<HTMLButtonElement>("#restart");
    if (!restart || root.querySelector("#ftHome")) return;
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
    if (done && slot > 0 && slot < tide - 1)
      add("ftNext", t("Next dive", "Siguiente nivel"), () =>
        leave({ slot: slot + 1 }),
      );
    if (done && !slot && !variant)
      add("ftShuffle", t("New shuffle", "Nueva mezcla"), () =>
        leave({ slot, seed: crypto.getRandomValues(new Uint32Array(1))[0] }),
      );
    add("ftHome", t("Game menu", "Menú del juego"), () => {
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
          count(run.log.length, t);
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
    update() {},
    draw() {},
    resize() {
      touch = undefined;
    },
    pause() {
      paused = true;
      touch = undefined;
      adaptLegacyPause(hud, panel);
    },
    resume() {
      paused = false;
    },
    suspend: () => !!menu || !!ui.root.querySelector("dialog[open]"),
    back() {
      if (ui.root.querySelector("dialog[open]")) return true;
      if (help) {
        toggleHelp();
        return true;
      }
      if (preview) {
        preview = false;
        paint();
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
      b: run.b.slice(),
      steps: run.log.length,
      seed: run.level.seed,
      slot: run.level.slot,
    }),
    replay: () => ({ seed: run.level.seed, level: 1 }),
    canChallenge: () => !run.level.slot,
    recordKey: () => (run.level.slot ? "diveBest" + run.level.slot : "best"),
    resultSound: () => cue(audio, "win"),
    panel,
  };
}
