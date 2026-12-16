import { type GameContext, type Game } from "../kit/core";
import { mappings } from "../kit/input";
import { ensureInteractiveStyle } from "../kit/game-style";
import { dirs } from "../quick/model";
import { Play, awake, N, row, column, duration, stages } from "./maze";
import { journey, campaign } from "./progress";
import { navigation, stars } from "./menu";
import { painter } from "./art";
export { Play };
let returnToMenu = false;
const direction = (x: number, y: number) =>
  Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : 2) : y > 0 ? 1 : 3;
const actions = [["right"], ["brake", "down"], ["left"], ["gas", "up"]];
const pad = (n: number) => String(n).padStart(2, "0");

export async function create(ctx: GameContext): Promise<Game> {
  const { t, input, hud, audio } = ctx;
  hud.innerHTML = `<div class="mc">
 <button id="mc-menu">☰  ${t("Menu", "Menú")}</button>
 <div class="mc-head"><div><small id="mc-title"></small><b id="mc-world"></b></div><div><small>${t("Score", "Puntos")}</small><strong></strong></div></div>
 <div class="mc-stats"><span id="mc-count"></span><span id="mc-turn"></span></div>
 <div class="well" tabindex="-1" role="group" aria-label="${t("Maze. Tap or swipe to move.", "Laberinto. Toca o desliza para avanzar.")}"></div>
 <div class="mc-bar"><div><small>${t("Next turn", "Siguiente turno")}</small><div id="mc-status"></div></div><button id="mc-pulse"></button></div>
 <div id="mc-hint" role="status"></div>
 <div id="mc-end" hidden></div></div><dialog class="mc-dialog" aria-label="Maze Chaser"></dialog>`;
  const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
    hud.querySelector<T>(selector)!;
  const root = get(".mc"),
    well = get(".well"),
    pulse = get<HTMLButtonElement>("#mc-pulse"),
    hint = get("#mc-hint"),
    end = get("#mc-end"),
    dialog = get<HTMLDialogElement>("dialog");
  await ensureInteractiveStyle("maze-chaser", well);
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
    if (run.pos.ice)
      return t(
        "Frozen. Avoid touching the bats.",
        "Congelados. Evita tocarlos.",
      );
    if (dirs.some((_, d) => run.preview(d)?.caught))
      return t("× Capture! Take another path.", "× ¡Captura! Busca otro paso.");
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
    get("#mc-turn").textContent =
      t("Steps ", "Pasos ") +
      pad(pos.turns) +
      "  ·  " +
      t("Target ", "Meta ") +
      run.par;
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
    hint.textContent = message();
  }
  function sound(kind: string) {
    const play = (hz: number, to: number, s: number, v: number, delay = 0) =>
      audio.tone(hz, to, s, v, "sine", delay);
    if (kind === "blocked") play(155, 78, 0.09, 0.09);
    if (kind === "step") play(run.pos.turns % 2 ? 360 : 290, 160, 0.065, 0.045);
    if (kind === "gate" || kind === "freeze") {
      play(240, 960, 0.3, 0.11);
      play(710, 1420, 0.32, 0.06, 0.09);
    }
    if (kind === "lost") {
      play(350, 75, 0.48, 0.16);
      play(195, 45, 0.53, 0.12, 0.14);
    }
    if (kind === "gem" || kind === "won") {
      const note =
        523 * Math.pow(2, (run.board.crystals.length - run.gems.size) / 12);
      play(note, note, 0.19, 0.12);
      play(note * 1.5, note * 1.5, 0.34, 0.09, 0.08);
    }
    if (
      kind !== "lost" &&
      !run.over &&
      dirs.some((_, d) => run.preview(d)?.caught)
    )
      play(165, 125, 0.15, 0.065, 0.09);
  }
  function act(a: string) {
    if (dialog.open || paused || run.over) return false;
    const before = run.pos,
      kind = run.key(a);
    if (!kind) return false;
    view.action(run, before, dirs.indexOf(a), kind);
    sound(kind);
    notice = 0;
    if (kind !== "blocked") save.record(run, a);
    refresh();
    if (kind === "blocked" || kind === "gate" || kind === "gem") {
      notice = 0.64;
      hint.textContent =
        kind === "blocked"
          ? t("Wall · No step lost", "Muro · No gastaste un paso")
          : kind === "gate"
            ? t("Portal crossed", "Portal cruzado")
            : "+100 ◆";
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
          : t("Caught!", "¡Te atraparon!")) +
        "</b><span>" +
        (run.won ? stars(run.stars) : t("Watch for the ×", "Fíjate en la ×")) +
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
          ? stars(earned)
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
      if (notice > 0 && (notice -= dt) <= 0) hint.textContent = message();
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
      const restart = panel.querySelector<HTMLButtonElement>("#restart")!;
      function add(id: string, label: string, action: () => void) {
        const b = document.createElement("button");
        b.id = id;
        b.textContent = label;
        b.onclick = action;
        restart.before(b);
        return b;
      }
      if (
        kind === "end" &&
        run.won &&
        !ctx.variant &&
        campaign(run.level) &&
        run.level < stages
      ) {
        const next = add("mc-next", t("Next level", "Siguiente nivel"), () =>
          ctx.openGameMenu?.(),
        );
        next.className = "primary";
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
