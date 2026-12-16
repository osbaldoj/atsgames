import type { Game, GameContext } from "../../kit/core";
import { ensureInteractiveStyle } from "../../kit/game-style";
import { adaptLegacyPause, clearChallengeRoute } from "../../kit/pause";
import { Run, keyFor, read, persist, bestKey, starKey } from "./run";
import { daily, make, seedFor, grade, nowDay, type Pair } from "./puzzle";
import { chart, confirm, title, marks, count } from "./interface";
import { mount } from "./board";
import { cue } from "./sound";

type Launch = { slot: number; seed?: number; menu?: boolean };
let next: Launch | undefined;
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, t, audio, variant, saved } = ctx;
  const ui = mount(ctx);
  await ensureInteractiveStyle(
    "magic-square",
    ui.menu,
    () =>
      getComputedStyle(ui.root).getPropertyValue("--ms-ready").trim() === "1",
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
    inspect = -1;
  let recommendation: Pair | undefined;
  const learning = () =>
    !run.done &&
    (!!held ||
      (!variant &&
        run.level.slot === 1 &&
        !saved.orbitTaught &&
        !run.helped &&
        run.steps < 2));
  const remember = () => {
    if (!held) {
      persist(run, slotKey(run.level.slot));
      if (
        !variant &&
        run.steps &&
        !run.done &&
        saved.classicSlot !== run.level.slot
      )
        ctx.save({ classicSlot: run.level.slot });
    }
  };

  function paint(message = "", hint?: Pair) {
    ui.paint(run, {
      message,
      hint: hint ?? (inspect < 0 ? recommendation : undefined),
      learning: learning(),
      practice: !!held,
      inspect,
    });
  }
  function resetView() {
    recommendation = undefined;
    ui.el(".oblique").inert = false;
    ui.btn("rules").textContent = t("Rules", "Reglas");
    help = false;
    inspect = -1;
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
    if (paused || menu || ended) return;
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
    const rating = grade(par, moves, run.helped);
    const data: Record<string, number> = {};
    if (slot && slot !== daily) {
      data[starKey(slot)] = Math.max(saved[starKey(slot)] || 0, rating);
      data[bestKey(slot)] = Math.min(saved[bestKey(slot)] || Infinity, moves);
      if (slot === 1) data.orbitTaught = 1;
      if (slot + 1 < daily && !saved[starKey(slot + 1)])
        data.classicSlot = slot + 1;
    }
    let extra = "";
    if (slot === daily && seedFor(daily) === seed) {
      const day = nowDay();
      data.orbitDay = day;
      data.orbitStreak =
        saved.orbitDay === day
          ? saved.orbitStreak || 1
          : saved.orbitDay === day - 1
            ? (saved.orbitStreak || 0) + 1
            : 1;
      data.dailyBest =
        saved.orbitDay === day
          ? Math.min(saved.dailyBest || Infinity, moves)
          : moves;
      extra =
        "<br>" +
        t("Streak ", "Racha ") +
        data.orbitStreak +
        t(" · Best ", " · Mejor ") +
        data.dailyBest;
    }
    if (Object.keys(data).length) ctx.save(data);
    remember();
    const detail =
      (slot ? title(slot, t) : t("Eight lines of 15", "Ocho líneas de 15")) +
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
  type Touch = { id: number; i: number; x: number; y: number; drag: boolean };
  let touch: Touch | undefined;
  function cancelDrag() {
    const dragging = touch?.drag;
    touch = undefined;
    ui.drag();
    if (dragging) paint();
  }
  function commit(i: number, j: number) {
    if (!run.legal(i, j)) {
      cue(audio, "miss");
      paint(
        !run.level.groups[i] || !run.level.groups[j]
          ? t("Pinned tile · choose another", "Ficha fija · elige otra")
          : t("Match the symbols", "Une símbolos iguales"),
      );
      return;
    }
    const before = run.sums;
    if (!run.change(i, j)) return;
    recommendation = undefined;
    const hits = run.sums.filter(
      (s, k) => s === run.level.goal && s !== before[k],
    ).length;
    inspect = -1;
    if (!run.done) remember();
    paint();
    ui.animate([i, j], hits);
    cue(audio, hits ? "lock" : "swap", hits);
    if (run.done) finish();
  }
  function choose(i: number) {
    if (blocked() || help) return;
    if (!run.level.groups[i]) {
      cue(audio, "miss");
      paint(t("Pinned tile · choose another", "Ficha fija · elige otra"));
      return;
    }
    if (run.pick >= 0 && run.pick !== i) {
      commit(run.pick, i);
      return;
    }
    inspect = -1;
    run.pick = run.pick === i ? -1 : i;
    cue(audio, "select", i);
    remember();
    paint();
  }
  function historyMove(key: "undo" | "redo") {
    if (blocked() || help) return;
    inspect = -1;
    recommendation = undefined;
    const move = run[key]();
    remember();
    paint();
    if (move) ui.animate(move, 0);
    cue(audio, "undo");
  }
  function toggleHelp() {
    help = !help;
    ui.instructions(run);
    ui.slider.inert = help;
    for (const key of ["undo", "redo", "msHint"]) ui.btn(key).disabled = help;
    if (!help) paint();
  }
  function suggest() {
    if (blocked() || help) return;
    if (!held) run.helped = true;
    run.pick = inspect = -1;
    remember();
    const pair = run.suggest();
    recommendation = pair;
    paint(
      t("Swap ", "Cambia ") + run.values[pair[0]] + " ↔ " + run.values[pair[1]],
      pair,
    );
    cue(audio, "hint");
  }
  ui.menu.onclick = open;
  ui.btn("rules").onclick = toggleHelp;
  ui.btn("undo").onclick = () => historyMove("undo");
  ui.btn("redo").onclick = () => historyMove("redo");
  ui.btn("msHint").onclick = suggest;
  ui.root.addEventListener("click", (e) => {
    const target = e.target as HTMLElement,
      id = target.id;
    if (id === "msSkip") {
      if (held) {
        restore();
        if (!variant) open();
      } else {
        ctx.save({ orbitTaught: 1 });
        paint();
      }
    }
    if (id === "msPractice") {
      toggleHelp();
      practice();
    }
    const line = target.closest<HTMLElement>("[data-sum]");
    if (line && !blocked() && !help) {
      const n = Number(line.dataset.sum);
      inspect = inspect === n ? -1 : n;
      paint();
      cue(audio, "select", n);
    }
  });
  const tileAt = (el: Element | null) =>
    Number(el?.closest<HTMLElement>("[data-move]")?.dataset.move);
  let suppress = false;
  // A touch is already handled by pointerup. WebKit can otherwise
  // target a second, synthetic click at the newly opened results panel.
  ui.slider.addEventListener(
    "touchstart",
    (e) => {
      if (touch && e.cancelable) e.preventDefault();
    },
    { passive: false, signal: scope.signal },
  );
  ui.slider.onpointerdown = (e) => {
    if (blocked() || !e.isPrimary || e.button !== 0 || help) return;
    const i = tileAt(e.target as Element);
    suppress = false;
    if (!Number.isInteger(i)) return;
    touch = { id: e.pointerId, i, x: e.clientX, y: e.clientY, drag: false };
    ui.slider.setPointerCapture(e.pointerId);
  };
  ui.slider.onpointermove = (e) => {
    if (!touch || touch.id !== e.pointerId || blocked()) return;
    const dx = e.clientX - touch.x,
      dy = e.clientY - touch.y;
    if (!touch.drag && Math.hypot(dx, dy) < 10) return;
    touch.drag = true;
    const j = tileAt(document.elementFromPoint(e.clientX, e.clientY));
    ui.drag(touch.i, j, dx, dy, run);
  };
  ui.slider.onpointerup = (e) => {
    if (!touch || touch.id !== e.pointerId) return;
    const { i, drag } = touch;
    const j = tileAt(document.elementFromPoint(e.clientX, e.clientY));
    cancelDrag();
    suppress = true;
    if (blocked() || help) return;
    if (!drag) choose(i);
    else if (Number.isInteger(j) && i !== j) commit(i, j);
    else paint();
  };
  ui.slider.onpointercancel = () => {
    cancelDrag();
    suppress = true;
    paint();
  };
  ui.slider.onclick = (e) => {
    if (e.detail && suppress) return;
    const i = tileAt(e.target as Element);
    if (Number.isInteger(i)) choose(i);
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
        target.matches("button,[data-sum]")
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
            arrowdown: row < n - 1 ? n : 0,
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
    if (!restart || root.querySelector("#msHome")) return;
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
      add("msNext", t("Next stage", "Siguiente nivel"), () =>
        leave({ slot: slot + 1 }),
      );
    if (done && !slot && !variant)
      add("msShuffle", t("New shuffle", "Nueva mezcla"), () =>
        leave({ slot, seed: crypto.getRandomValues(new Uint32Array(1))[0] }),
      );
    add("msHome", t("Game menu", "Menú del juego"), () => {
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
      if (run.steps || run.future.length || run.pick >= 0)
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
      cancelDrag();
    },
    pause() {
      paused = true;
      cancelDrag();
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
      if (inspect >= 0 || run.pick >= 0) {
        inspect = run.pick = -1;
        remember();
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
      cancelDrag();
      scope.abort();
      menu?.remove();
      ui.root.remove();
    },
    snapshot: () => ({
      b: run.b.slice(),
      steps: run.steps,
      seed: run.level.seed,
      slot: run.level.slot,
    }),
    replay: () => ({ seed: run.level.seed, level: 1 }),
    canChallenge: () => !run.level.slot,
    recordKey: () => (run.level.slot ? "orbitBest" + run.level.slot : "best"),
    resultSound: () => cue(audio, "win"),
    panel,
  };
}
