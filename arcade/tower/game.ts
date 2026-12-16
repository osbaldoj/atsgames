import type { Game, GameContext } from "../kit/core";
import { adaptLegacyPause } from "../kit/pause";
import { ensureInteractiveStyle } from "../kit/game-style";
import { Stack, height, margin } from "./sim";
import { remix, stageSeed, stageCount } from "./plans";
import { checkpoint, readSlot, savedRun, starKey } from "./journal";
import { controls, districtMenu, confirmReset } from "./interface";
import { release, impact, finishSound } from "./sound";
import { Skyline } from "./view";

type Launch = { stage: number; seed?: number; menu?: boolean };
let launch: Launch | undefined;
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, canvas, input, t, audio, variant } = ctx;
  const journal = variant === "friend" ? "friend." + ctx.seed : variant;
  const ui = controls(ctx);
  await ensureInteractiveStyle(
    "tower-builder",
    ui.menu,
    () =>
      getComputedStyle(ui.root).getPropertyValue("--tower-ready").trim() ===
      "1",
  );
  const first = variant ? undefined : launch;
  launch = undefined;
  function make(stage: number, seed?: number) {
    if (variant) {
      const saved = !ctx.restart ? savedRun(0, journal) : undefined;
      return saved?.seed === ctx.seed ? saved : new Stack(ctx.seed);
    }
    const prior = seed === undefined ? savedRun(stage) : undefined;
    return (
      prior ??
      new Stack(
        stage && stage !== remix ? stageSeed(stage) : (seed ?? ctx.seed),
        stage,
      )
    );
  }
  let s = make(variant ? 0 : (first?.stage ?? readSlot()), first?.seed),
    held: Stack | undefined;
  let fall = 0,
    paused = false,
    ended = false,
    dialog: HTMLDialogElement | undefined,
    dirty = true;
  const view = new Skyline(canvas, s, ctx.reducedMotion);
  const scope = new AbortController();
  const teaching = () =>
    !!held || (!s.stage && !ctx.saved.towerTaught && !variant && s.count < 5);
  // Keep the last release while the closing animation is running.
  // Reloading it must still settle the round before clearing its journal.
  const persist = () => {
    if (!held && (!s.done || ended)) checkpoint(s, journal);
  };
  function refresh() {
    ui.update(s, teaching());
    ui.draw(s, 0, teaching());
    dirty = true;
  }
  function close() {
    dialog?.close();
    dialog?.remove();
    dialog = undefined;
  }
  function switchTo(game: Stack) {
    close();
    s = game;
    fall = 0;
    ended = false;
    view.reset(s);
    ui.tell("");
    refresh();
    persist();
  }
  function returnGuide() {
    if (!held) return;
    const previous = held;
    held = undefined;
    switchTo(previous);
  }
  function continueGame() {
    close();
    ctx.round?.("play");
    ui.drop.focus({ preventScroll: true });
  }
  function select(stage: number, replace = false) {
    if (!replace && stage === s.stage) {
      continueGame();
      return;
    }
    const open = () => {
      persist();
      ctx.round?.("reset");
      switchTo(make(stage, replace ? Date.now() >>> 0 : undefined));
      ctx.round?.("play");
    };
    if (replace && (s.count || s.flight >= 0)) confirmReset(dialog!, ctx, open);
    else open();
  }
  function showMenu() {
    if (dialog || paused || ended || s.done) return;
    if (variant) {
      const leave = () => {
        launch = { stage: readSlot(), menu: true };
        ctx.openGameMenu?.();
      };
      if (!s.count && s.flight < 0) return leave();
      persist();
      ctx.round?.("pause");
      dialog = confirmReset(hud, ctx, leave, true);
      dialog.addEventListener("close", () => {
        if (dialog && !dialog.open) {
          dialog = undefined;
          ctx.round?.("play");
        }
      });
      return;
    }
    returnGuide();
    persist();
    ctx.round?.("pause");
    dialog = districtMenu(ctx, s, select, continueGame, () => {
      held = s;
      switchTo(new Stack(ctx.seed));
      ctx.round?.("play");
    });
    hud.append(dialog);
    dialog.showModal();
  }
  function drop() {
    if (paused || dialog || ended || !input.playing || !s.drop()) return;
    release(audio);
    ui.brake.disabled = true;
    persist();
  }
  function brake() {
    if (paused || dialog || ended || !input.playing || !s.brake()) return;
    audio.tone(540, 224, 0.19, 0.08, "triangle");
    refresh();
    persist();
  }
  ui.drop.onpointerdown = (e) => {
    if (e.isPrimary && e.button === 0) drop();
  };
  ui.drop.onclick = (e) => {
    if (!e.detail) drop();
  };
  ui.menu.onclick = showMenu;
  ui.brake.onclick = brake;
  ui.skip.onclick = () => {
    ctx.save({ towerTaught: 1 });
    if (held) returnGuide();
    refresh();
  };
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.isPrimary && e.button === 0) drop();
    },
    { signal: scope.signal },
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        !paused &&
        !dialog &&
        !ended &&
        !s.done &&
        e.target instanceof HTMLButtonElement &&
        ui.root.contains(e.target) &&
        e.target !== ui.drop &&
        (e.code === "Space" || e.code === "Enter")
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) e.target.click();
      }
    },
    { capture: true, signal: scope.signal },
  );
  function reason() {
    if (s.failed === s.count) return t("Missed the roof", "Fuera del techo");
    if (s.failed)
      return t("Overload at floor ", "Sobrecarga en el piso ") + s.failed;
    return s.stars
      ? t("Blueprint complete", "Obra terminada")
      : t("More bullseyes needed", "Faltaron aciertos");
  }
  function result() {
    if (held) {
      returnGuide();
      showMenu();
      return;
    }
    ended = true;
    persist();

    const grade = s.plan
      ? " · " +
        s.hits +
        t(" hits", " aciertos") +
        (s.stars ? " · " + "★".repeat(s.stars) + "☆".repeat(3 - s.stars) : "")
      : "";
    const lesson = s.failed
      ? s.failed === s.count
        ? t(
            "Wait for the marker to enter the band.",
            "Espera a que la marca entre en la franja.",
          )
        : t("Shift weight back toward the base.", "Acerca el peso a la base.")
      : s.stars
        ? ""
        : t("Brake before a gold mark.", "Frena antes de la marca dorada.");
    ctx.finish(
      s.score,
      s.built +
        t(" floors", " pisos") +
        " · " +
        reason() +
        grade +
        (lesson ? "<br>" + lesson : ""),
      s.stars > 0,
    );
  }
  function settled() {
    impact(audio, s);
    if (!ctx.reducedMotion)
      view.dust.burst(s.top.x, s.count * height, !!s.failed, s.perfect);
    if (s.done && !held) {
      if (
        s.stage &&
        s.stage !== remix &&
        s.stars > (ctx.saved[starKey(s.stage)] || 0)
      )
        ctx.save({ [starKey(s.stage)]: s.stars });
      if (!s.stage && s.built > (ctx.saved.floors || 0))
        ctx.save({ floors: s.built });
    }
    if (s.done) ui.tell(reason(), 2);
    else if (margin(s.pieces).worst < 0.36)
      ui.tell(
        t("Lean · Aim back toward the base", "Inclinado · Vuelve al centro"),
      );
    else if (s.perfect)
      ui.tell(
        t("Perfect!", "¡Perfecto!") +
          " ×" +
          s.combo +
          (s.combo % 3 === 0 ? " · " + t("Brake ready", "Freno listo") : ""),
      );
    else
      ui.tell(
        s.plan
          ? t("Stable · Missed mark", "Estable · Fuera de marca")
          : t("Stable", "Estable"),
        0.8,
      );
    if (s.built >= 5 && !ctx.saved.towerTaught && !variant && !s.stage)
      ctx.save({ towerTaught: 1 });
    refresh();
    persist();
    if (held && s.count === 5 && !s.failed) {
      returnGuide();
      showMenu();
    }
  }
  const panel: NonNullable<Game["panel"]> = (panel, kind, resume) => {
    const retry = panel.querySelector<HTMLButtonElement>("#restart");
    if (!retry || panel.querySelector("#towerHome")) return;
    const done = kind === "end",
      original = retry.onclick;
    if (!done && s.done) {
      retry.onclick = resume;
      retry.textContent = t("See result", "Ver resultado");
      return;
    }
    function open(req: Launch) {
      launch = req;
      if (ctx.openGameMenu) ctx.openGameMenu();
      else if (retry) {
        retry.onclick = original;
        retry.click();
      }
    }
    function add(id: string, text: string, act: () => void) {
      const b = document.createElement("button");
      b.id = id;
      b.textContent = text;
      b.onclick = act;
      retry!.before(b);
    }
    if (done && s.stars && s.stage < stageCount)
      add("towerNext", t("Next blueprint", "Siguiente obra"), () =>
        open({ stage: s.stage + 1 }),
      );
    if (done && s.stage === remix)
      add("towerNew", t("Another blueprint", "Otro plano"), () =>
        open({ stage: remix, seed: Date.now() >>> 0 }),
      );
    add("towerHome", t("Game menu", "Menú del juego"), () => {
      if (done) open({ stage: variant ? readSlot() : s.stage, menu: true });
      else {
        resume();
        showMenu();
      }
    });
    if (!done)
      panel.querySelector("p")!.textContent =
        "Tower Builder · " +
        s.built +
        t(" floors", " pisos") +
        " · " +
        s.score +
        " pts";
    retry.textContent = t("Retry tower", "Repetir torre");
    retry.onclick = () => {
      if (done) {
        if (variant) {
          retry.onclick = original;
          retry.click();
        } else open({ stage: s.stage, seed: s.seed });
        return;
      }
      const reset = () => {
        resume();
        ctx.round?.("reset");
        switchTo(new Stack(s.seed, s.stage));
        ctx.round?.("play");
      };
      if (s.count || s.flight >= 0) confirmReset(panel, ctx, reset);
      else reset();
    };
  };
  function pad() {
    const modal =
      hud.querySelector<HTMLDialogElement>("dialog[open] dialog[open]") ??
      dialog!;
    const buttons = Array.from(
      modal.querySelectorAll<HTMLButtonElement>("button:enabled"),
    );
    const index = buttons.findIndex((b) => document.activeElement === b);
    const delta =
      input.tap("up") || input.tap("left")
        ? -1
        : input.tap("down") || input.tap("right")
          ? 1
          : 0;
    if (delta)
      buttons[
        (Math.max(0, index) + delta + buttons.length) % buttons.length
      ]?.focus();
    if (input.tap("boost")) buttons[index]?.click();
  }
  return {
    start() {
      refresh();
      persist();
      if (first?.menu) showMenu();
    },
    update(dt) {
      if (paused || ended) return;
      if (dialog) {
        pad();
        return;
      }
      if (s.done) {
        fall += dt;
        if (fall >= (ctx.reducedMotion ? 0.48 : s.failed ? 1.46 : 0.92))
          result();
        return;
      }
      if (input.tap("use")) {
        showMenu();
        return;
      }
      if (input.tap("secondary")) brake();
      if (input.tap("boost") || input.tap("ok")) drop();
      if (s.step(dt)) settled();
    },
    draw(dt) {
      if (dialog && !dirty) return;
      dirty = false;
      ui.draw(s, dt, teaching());
      view.draw(dt, fall);
    },
    resize(dpr) {
      view.resize(dpr);
      dirty = true;
    },
    suspend: () => !!dialog,
    back() {
      if (!dialog) return false;
      if (variant) {
        dialog.close();
        return true;
      }
      const nested = dialog.querySelector<HTMLDialogElement>("dialog[open]");
      if (nested) nested.close();
      else continueGame();
      return true;
    },
    pause() {
      paused = true;
      persist();
      adaptLegacyPause(hud, panel);
    },
    resume() {
      paused = false;
    },
    panel,
    recordKey: () => (s.stage ? "towerBest" + s.stage : "best"),
    canChallenge: () => !s.stage,
    replay: () => ({ seed: s.seed, level: 1 }),
    resultSound: (won) => finishSound(audio, won),
    destroy() {
      persist();
      scope.abort();
      close();
      view.destroy();
    },
    snapshot: () => ({
      count: s.built,
      score: s.score,
      x: s.predicted,
      top: s.top.x,
      flight: s.flight,
      ready: s.ready,
      failed: s.failed,
      stage: s.stage,
      target: s.target,
      safe: s.stable,
      hits: s.hits,
      charges: s.charges,
      slow: s.slow,
      seed: s.seed,
    }),
  };
}
