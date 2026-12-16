import { type GameContext, type Game } from "../kit/core";
import { mappings } from "../kit/input";
import { ensureInteractiveStyle } from "../kit/game-style";
import { dirs } from "../quick/model";
import { Play, awake, N, row, column, duration, hasNext } from "./maze";
import { journey, campaign } from "./progress";
import { navigation, stars } from "./menu";
import { guidance, cues } from "./cues";
import { painter } from "./art";
export { Play };
let returnToMenu = false;
const direction = (x: number, y: number) =>
  Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : 2) : y > 0 ? 1 : 3;
const actions = [["right"], ["brake", "down"], ["left"], ["gas", "up"]];
const lowSteps = 5;
const pad = (n: number) => String(n).padStart(2, "0");

export async function create(ctx: GameContext): Promise<Game> {
  const { t, input, hud, audio } = ctx;
  hud.innerHTML = `<div class="mc-budget">
 <button id="mc-menu">☰  ${t("Menu", "Menú")}</button>
 <button id="mc-undo" aria-label="${t("Undo", "Deshacer")}" title="${t("Undo", "Deshacer")}">↶</button>
 <div class="mc-head"><div><small id="mc-title"></small><b id="mc-world"></b></div><div><small>${t("Score", "Puntos")}</small><strong></strong></div></div>
 <div class="mc-stats">
   <div class="mc-totals"><span id="mc-count"></span><span id="mc-target"></span><span id="mc-turn"></span></div>
   <progress id="mc-steps" aria-label="${t("Steps remaining", "Pasos restantes")}" hidden></progress>
 </div>
 <div class="well" tabindex="-1" role="group" aria-label="${t("Maze. Tap or swipe to move.", "Laberinto. Toca o desliza para avanzar.")}"></div>
 <div class="mc-bar"><div><small>${t("Next turn", "Siguiente turno")}</small><div id="mc-status"></div></div><button id="mc-pulse"></button></div>
 <div class="mc-tip"><span id="mc-hint" role="status"></span><button id="mc-skip" hidden aria-label="${t("Skip tips", "Omitir consejos")}">×</button></div>
 <div id="mc-end" hidden></div></div><dialog class="mc-dialog" aria-label="Maze Chaser"></dialog>`;
  const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
    hud.querySelector<T>(selector)!;
  const root = get(".mc-budget"),
    stats = get(".mc-stats"),
    target = get("#mc-target"),
    turn = get("#mc-turn"),
    steps = get<HTMLProgressElement>("#mc-steps"),
    well = get(".well"),
    pulse = get<HTMLButtonElement>("#mc-pulse"),
    undo = get<HTMLButtonElement>("#mc-undo"),
    skip = get<HTMLButtonElement>("#mc-skip"),
    hint = get("#mc-hint"),
    end = get("#mc-end"),
    dialog = get<HTMLDialogElement>("dialog");
  await ensureInteractiveStyle("maze-chaser", root);
  root.classList.add("mc");
  const save = journey(ctx),
    view = painter(ctx.canvas, well, ctx.reducedMotion);
  let run = save.open(save.first, ctx.restart),
    dpr = 1,
    remaining = 0,
    notice = 0,
    paused = false;
  let finger: number | undefined,
    ox = 0,
    oy = 0,
    held = -1,
    repeat = 0;
  function cancel() {
    finger = undefined;
    held = -1;
    input.reset();
  }
  function fit() {
    view.fit(run, dpr);
  }
  function select(level: number) {
    ctx.round?.("reset");
    run = save.open(level);
    notice = 0;
    view.start();
    fit();
    refresh();
  }
  const menu = navigation(
    ctx,
    dialog,
    () => run,
    select,
    () => {
      cancel();
      well.focus({ preventScroll: true });
      notice = 0;
      refresh();
      ctx.round?.("play");
    },
  );
  function open() {
    if (run.over || paused) return;
    cancel();
    ctx.round?.("pause");
    menu.show();
  }
  get("#mc-menu").onclick = open;
  function message() {
    if (run.over) return "";
    if (run.ready && run.board.mission)
      return t(
        "Exit open! Reach the arch ↑",
        "¡Salida abierta! Llega al arco ↑",
      );
    if (run.pos.ice)
      return t(
        "Frozen. Avoid touching the bats.",
        "Congelados. Evita tocarlos.",
      );
    if (dirs.some((_, d) => run.preview(d)?.caught))
      return t("× Capture! Take another path.", "× ¡Captura! Busca otro paso.");
    if (run.board.mission) {
      if (run.ready)
        return t("Reach the green arch ↑", "Llega al arco verde ↑");
      if (!run.unlocked && !run.gems.size)
        return t("Find the key", "Busca la llave");
      if (run.left <= lowSteps)
        return t(
          "Low on steps · Undo with ↶",
          "Quedan pocos pasos · Deshaz con ↶",
        );
      return !run.unlocked
        ? t(
            "Collect the key and every ◆, then reach ↑",
            "Recoge la llave y todos los ◆, luego llega a ↑",
          )
        : t(
            "Gather every ◆ and finish at ↑",
            "Recoge todos los ◆ y termina en ↑",
          );
    }
    if (run.board.gates.length && run.pos.turns < 4)
      return t(
        "Blue portals are shortcuts only you can use.",
        "Solo tú puedes usar los portales azules.",
      );
    if (run.pos.turns < 3)
      return t(
        "Collect ◆ · Tap, swipe or use arrows",
        "Recoge ◆ · Toca, desliza o usa flechas",
      );
    return run.spent
      ? t("× marks a dangerous step", "La × marca un paso peligroso")
      : t(
          "Pulse freezes bats for " + duration + " steps",
          "Pulso congela por " + duration + " pasos",
        );
  }
  function showHint() {
    const tip =
      run.pos.ice || dirs.some((_, d) => run.preview(d)?.caught)
        ? ""
        : guidance(ctx, run);
    skip.hidden = !tip;
    hint.textContent = tip || message();
  }
  skip.onclick = () => {
    ctx.save({ mazeTips: 1 });
    showHint();
  };
  function refresh() {
    const { pos, board, gems } = run;
    get("#mc-title").textContent = menu.name(run);
    get("#mc-world").textContent = menu.world(run);
    get("strong").textContent = String(run.score).padStart(5, "0");
    get("#mc-count").textContent =
      "◆  " +
      (board.crystals.length - gems.size) +
      " / " +
      board.crystals.length;
    undo.hidden = !board.mission;
    undo.disabled = run.over || (!pos.turns && !run.spent);
    steps.hidden = target.hidden = !board.mission;
    if (board.mission) {
      const left = run.left;
      steps.max = run.stepLimit;
      steps.value = left;
      stats.dataset.supply =
        left <= lowSteps ? "low" : left <= steps.max / 3 ? "warning" : "normal";
      target.textContent = "★ " + run.par;
      target.title = t("Step target", "Meta de pasos");
      turn.textContent =
        left === 1
          ? t("1 step left", "Queda 1 paso")
          : t(left + " steps left", "Quedan " + left + " pasos");
      steps.setAttribute("aria-valuetext", turn.textContent);
    } else {
      delete stats.dataset.supply;
      turn.textContent =
        t("Steps ", "Pasos ") +
        pad(pos.turns) +
        "  ·  " +
        t("Target ", "Meta ") +
        run.par;
    }
    get("#mc-status").innerHTML = pos.ice
      ? t("Frozen", "Congelados") + " × " + pos.ice
      : pos.hunters
          .map((_, i) =>
            awake(board, pos, i)
              ? "<b>! " + t("Moves", "Avanza") + "</b>"
              : '<b class="rest">Ⅱ ' + t("Rests", "Pausa") + "</b>",
          )
          .join(" · ");
    pulse.disabled = run.spent;
    pulse.textContent = pos.ice
      ? "❄ × " + pos.ice
      : run.spent
        ? t("Used", "Usado")
        : "❄ " + t("Pulse", "Pulso");
    pulse.title = t(
      "Freeze for " + duration + " steps · Space",
      "Congelar " + duration + " pasos · Espacio",
    );
    showHint();
  }
  const sound = cues(ctx);
  function reverse() {
    if (paused || dialog.open || run.over || !run.board.mission) return;
    cancel();
    const prev = save.undo(run);
    if (prev === run) return;
    run = prev;
    notice = 0;
    view.start();
    fit();
    refresh();
    sound("undo", run);
  }
  undo.onclick = reverse;
  function act(a: string) {
    if (dialog.open || paused || run.over) return false;
    const before = run.pos,
      kind = run.key(a);
    if (!kind) return false;
    view.action(run, before, dirs.indexOf(a), kind);
    sound(kind, run);
    notice = 0;
    if (before !== run.pos) save.record(run, a);
    refresh();
    const feedback: Record<string, string> = {
      blocked: t("Wall · No step lost", "Muro · No gastaste un paso"),
      locked: t("Locked · Find the gold key", "Reja cerrada · Busca la llave"),
      broken: t("Bridge gone · Undo with ↶", "Puente roto · Deshaz con ↶"),
      collapse: t(
        "Bridge collapsed behind you",
        "El puente se rompió detrás de ti",
      ),
      unlock: run.ready
        ? t("Exit open · Head to ↑", "Salida abierta · Ve a ↑")
        : t("Key found · Bars open", "¡Llave! Se abrieron las rejas"),
      gate: t("Portal crossed", "Portal cruzado"),
      gem: "+100 ◆",
    };
    if (feedback[kind]) {
      notice = kind === "gem" ? 0.56 : 1;
      hint.textContent = feedback[kind];
      skip.hidden = true;
    }
    if (run.over) {
      cancel();
      remaining = ctx.reducedMotion ? 0.45 : 1.55;
      end.hidden = false;
      end.classList.toggle("lost", !run.won);
      end.innerHTML =
        "<b>" +
        (run.won
          ? t("Maze cleared!", "¡Laberinto superado!")
          : run.expired
            ? t("Out of steps", "Sin pasos")
            : t("Caught!", "¡Te atraparon!")) +
        "</b><span>" +
        (run.won
          ? stars(run.stars)
          : run.expired
            ? t("Try a shorter route", "Busca una ruta más corta")
            : t("Watch for the ×", "Fíjate en la ×")) +
        "</span>";
    }
    return kind === "step";
  }
  pulse.onclick = () => {
    cancel();
    act("boost");
  };
  well.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || paused || dialog.open) return;
    if (run.over) {
      remaining = 0.01;
      return;
    }
    finger = e.pointerId;
    ox = e.clientX;
    oy = e.clientY;
    well.setPointerCapture(finger);
  };
  function swipe(e: PointerEvent) {
    if (finger !== e.pointerId || held >= 0) return;
    const x = e.clientX - ox,
      y = e.clientY - oy;
    if (
      Math.hypot(x, y) <
      Math.max(12, (well.clientWidth / N) * 0.33) / ctx.sensitivity
    )
      return;
    held = direction(x, y);
    repeat = act(dirs[held]) ? 0.36 : Infinity;
  }
  well.onpointermove = swipe;
  well.onpointerup = (e) => {
    swipe(e);
    if (e.pointerId !== finger) return;
    if (held < 0) {
      const b = well.getBoundingClientRect(),
        s = b.width / N;
      const x = (e.clientX - b.left) / s - column(run.pos.at) - 0.5,
        y = (e.clientY - b.top) / s - row(run.pos.at) - 0.5;
      if (Math.max(Math.abs(x), Math.abs(y)) > 0.46) act(dirs[direction(x, y)]);
    }
    held = -1;
    finger = undefined;
  };
  well.onpointercancel = well.onlostpointercapture = (e) => {
    if (e.pointerId === finger) {
      held = -1;
      finger = undefined;
    }
  };
  function finish() {
    const { pos, won, stars: earned, score } = run;
    ctx.finish(
      score,
      menu.name(run) +
        " · " +
        pos.turns +
        " " +
        t("steps", "pasos") +
        "<br>" +
        (won
          ? stars(earned) +
            (run.board.mission
              ? "<br>" +
                t("Target ", "Meta ") +
                run.par +
                " · " +
                (run.spent
                  ? t("Pulse used", "Pulso usado")
                  : t("Pulse saved", "Pulso guardado"))
              : "")
          : run.expired
            ? t(
                "Save steps by planning the exit first.",
                "Planea la salida para ahorrar pasos.",
              )
            : t(
                "Avoid × or freeze the bats.",
                "Evita la × o congela a los murciélagos.",
              )),
      won,
    );
  }
  // Consume keyboard edges at dispatch time. A Set polled once per frame
  // loses repeated taps and can reorder quick turns on slow displays.
  function onKey(event: KeyboardEvent) {
    if (event.repeat || paused || dialog.open || run.over || !input.playing)
      return;
    const code =
      event.code && event.code !== "Unidentified"
        ? event.code
        : event.key === " "
          ? "Space"
          : event.key.length === 1
            ? "Key" + event.key.toUpperCase()
            : event.key;
    if (code === "KeyZ" && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      reverse();
      return;
    }
    const action = mappings[code];
    const d = actions.findIndex((set) => set.includes(action));
    if ((d < 0 && action !== "boost") || !input.tap(action)) return;
    held = -1;
    act(d < 0 ? "boost" : dirs[d]);
  }
  const observer = new ResizeObserver(() => {
    cancel();
    fit();
  });
  root.classList.add("quick-play");
  return {
    start() {
      refresh();
      observer.observe(well);
      window.addEventListener("keydown", onKey);
      if (returnToMenu) {
        returnToMenu = false;
        open();
      }
    },
    resize(value) {
      dpr = value;
      fit();
    },
    update(dt) {
      if (paused) return;
      const d = actions.findIndex((set) => set.some((a) => input.tap(a)));
      if (dialog.open) {
        if (d >= 0) menu.navigate(d);
        if (input.tap("boost") || input.tap("ok"))
          (document.activeElement as HTMLButtonElement)?.click();
        return;
      }
      if (run.over) {
        remaining -= dt;
        if (remaining <= 0 || input.tap("boost") || input.tap("ok")) finish();
        return;
      }
      if (notice > 0 && (notice -= dt) <= 0) showHint();
      if (input.tap("secondary")) {
        reverse();
        return;
      }
      if (input.tap("boost")) {
        cancel();
        act("boost");
      } else if (d >= 0) {
        held = -1;
        act(dirs[d]);
      } else if (held >= 0 && (repeat -= dt) <= 0) {
        const next = run.preview(held);
        repeat = next && !next.caught && act(dirs[held]) ? 0.215 : Infinity;
      }
    },
    draw(dt) {
      if (!dialog.open) view.draw(run, dt);
    },
    suspend() {
      return dialog.open;
    },
    pause() {
      paused = true;
      cancel();
    },
    resume() {
      paused = false;
      cancel();
    },
    back() {
      if (dialog.open) {
        menu.back();
        return true;
      }
      if (run.over) {
        finish();
        return true;
      }
      return false;
    },
    destroy() {
      observer.disconnect();
      window.removeEventListener("keydown", onKey);
      dialog.close();
      cancel();
      root.remove();
      dialog.remove();
    },
    panel(panel, kind, resume) {
      const card = panel.querySelector("section")!;
      card.classList.add("mc-panel");
      const title = card.querySelector("h2")!;
      const caption = document.createElement("small");
      caption.className = "mc-label";
      caption.textContent = menu.world(run) + " · " + menu.name(run);
      title.before(caption);
      if (kind === "paused") {
        card.querySelector("p")!.textContent =
          "◆ " +
          (run.board.crystals.length - run.gems.size) +
          "/" +
          run.board.crystals.length +
          " · " +
          run.pos.turns +
          " " +
          t("steps", "pasos") +
          (run.board.mission
            ? " · " + run.left + t(" left", " restantes")
            : "");
      } else {
        title.textContent = run.won
          ? t("Maze cleared", "¡Laberinto superado!")
          : run.expired
            ? t("Out of steps", "Sin pasos")
            : t("Caught!", "¡Te atraparon!");
        card.classList.toggle("mc-failed", !run.won);
      }
      const restart = panel.querySelector<HTMLButtonElement>("#restart")!;
      function add(id: string, label: string, action: () => void) {
        const b = document.createElement("button");
        b.id = id;
        b.textContent = label;
        b.onclick = action;
        restart.before(b);
        return b;
      }
      if (kind === "end" && run.won && !ctx.variant && hasNext(run.level)) {
        const next = add("mc-next", t("Next level", "Siguiente nivel"), () =>
          ctx.openGameMenu?.(),
        );
        next.className = "primary";
        restart.classList.remove("primary");
      }
      add("mc-home", t("Main menu", "Menú principal"), () => {
        if (kind === "paused" && !run.over) {
          resume();
          open();
        } else {
          returnToMenu = true;
          ctx.openGameMenu?.();
        }
      });
      if (kind === "end" && !run.won)
        card.querySelector(".panel-actions")!.prepend(restart);
      const go = restart.onclick!;
      restart.onclick = (e) => {
        if (kind === "paused" && !restart.dataset.sure) {
          restart.dataset.sure = "1";
          restart.textContent = t("Confirm restart", "Confirmar reinicio");
          return;
        }
        if (!ctx.variant) ctx.save({ mazeChoice: run.level });
        go.call(restart, e);
      };
    },
    replay: () => ({
      seed: run.seed,
      level: run.level === 0 ? 1 : campaign(run.level) ? 0 : 2,
    }),
    snapshot: () => ({
      level: run.level,
      seed: run.seed,
      ...run.pos,
      score: run.score,
      won: run.won,
      over: run.over,
      gems: [...run.gems],
      menu: dialog.open,
    }),
  };
}
