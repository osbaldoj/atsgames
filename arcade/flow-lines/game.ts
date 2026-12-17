import { mappings } from "../kit/input";
import type { Game, GameContext } from "../kit/core";
import { ensureInteractiveStyle } from "../kit/game-style";
import { adaptLegacyPause, clearChallengeRoute } from "../kit/pause";

import { Play, restore } from "./run";
import { daily, day, room, zones, stageSeed } from "./routes";
import { mount, name, mapHTML } from "./ui";
import { instrument } from "./sound";
export { Play };
type Request = { level: number; menu?: boolean; seed?: number };
let next: Request | undefined;
export async function create(ctx: GameContext): Promise<Game> {
  const { t, hud, variant, input, saved } = ctx,
    ui = mount(hud, t, ctx.reducedMotion),
    fx = instrument(ctx.audio);
  const { root, grid } = ui;
  await ensureInteractiveStyle(
    "flow-lines",
    grid,
    () =>
      getComputedStyle(root).getPropertyValue("--flux-ready").trim() === "1",
  );
  const intent = variant ? undefined : next;
  next = undefined;
  const current =
    Number.isInteger(saved.fluxLevel) &&
    saved.fluxLevel >= 0 &&
    saved.fluxLevel <= daily
      ? saved.fluxLevel
      : 1;
  const scope = new AbortController(),
    opts = { signal: scope.signal };
  const key = (n: number) =>
    "ats.flux.2." + (variant ? variant + "." + (ctx.dailyDay ?? ctx.seed) : n);
  let r: Play,
    paused = false,
    finished = false,
    held: Play | undefined,
    modal: HTMLDialogElement | undefined;
  let message = "",
    assist = false,
    finishIn = 0,
    guide = false;
  let pointer: number | undefined,
    focus = false;
  const title = () =>
    held
      ? t("Guide", "Guía")
      : variant === "daily"
        ? "ATS Daily"
        : variant
          ? t("Duel", "Duelo")
          : name(r.level, t);
  const save = () => {
    if (held || finished) return;
    try {
      if (r.over) localStorage.removeItem(key(r.level));
      else localStorage.setItem(key(r.level), JSON.stringify(r.snapshot()));
    } catch {}
    if (
      !variant &&
      r.level &&
      saved["fluxOpen" + r.level] !== +(!r.over && r.active)
    )
      ctx.save({ ["fluxOpen" + r.level]: +(!r.over && r.active) });
  };

  function resetUI() {
    pointer = undefined;
    message = "";
    assist = false;
    finishIn = 0;
    guide =
      !!held ||
      (!variant &&
        r.level === 1 &&
        !saved.fluxTaught &&
        !r.helped &&
        !r.undone &&
        !r.connected);
    focus = false;
    paint();
  }
  function load(n: number, force?: number) {
    const seed = force ?? (n ? stageSeed(n) : ctx.seed);
    let raw = null;
    if (force === undefined)
      try {
        raw = localStorage.getItem(key(n));
      } catch {}
    r = restore(raw, n, seed, t, !!variant);

    if (!variant && saved.fluxLevel !== n) ctx.save({ fluxLevel: n });
    resetUI();
    if (force !== undefined) save();
  }

  const controlHint = () =>
    input.method === "pad"
      ? t("D-pad · A draws · X undoes", "Cruceta · A traza · X deshace")
      : input.method === "keyboard"
        ? t(
            "Arrows · Space draws · X undoes",
            "Flechas · Espacio traza · X deshace",
          )
        : t(
            "Link matching pearls · Fill every space",
            "Une perlas iguales y llena todo",
          );

  const close = () => {
    modal?.close();
    modal?.remove();
    modal = undefined;
    input.reset();
    if (!paused && !finished && !held) ctx.round?.("play");
  };
  function dialog(html: string, label: string, parent: HTMLElement = root) {
    if (modal) {
      modal.close();
      modal.remove();
    }
    const el = document.createElement("dialog");
    el.className = "fl-dialog";
    el.setAttribute("aria-label", label);
    el.innerHTML = html;
    parent.append(el);
    modal = el;
    el.oncancel = (e) => {
      e.preventDefault();
      close();
    };
    el.onclose = () => {
      if (modal === el) close();
    };
    el.onkeydown = (e) => {
      if (!["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"].includes(e.code))
        return;
      e.preventDefault();
      nav(el, ["ArrowUp", "ArrowLeft"].includes(e.code) ? -1 : 1);
    };
    input.reset();
    pointer = undefined;
    if (!paused && !finished) ctx.round?.("pause");
    el.showModal();
    (
      el.querySelector<HTMLButtonElement>("#flContinue,#flCancel") ??
      el.querySelector("button")
    )?.focus();
    return el;
  }
  function nav(el: HTMLElement, d: number) {
    const all = Array.from(
      el.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
    );
    const index = all.indexOf(document.activeElement as HTMLButtonElement);
    all[(index + d + all.length) % all.length]?.focus();
  }
  function ask(parent: HTMLElement, text: string, action: () => void) {
    const d = dialog(
      `<h2>${text}</h2><footer><button id="flCancel">${t("Cancel", "Cancelar")}</button><button id="flAccept" class="fl-primary">${t("Confirm", "Confirmar")}</button></footer>`,
      text,
      parent,
    );
    d.querySelector<HTMLButtonElement>("#flCancel")!.onclick = close;
    d.querySelector<HTMLButtonElement>("#flAccept")!.onclick = () => {
      close();
      action();
    };
  }
  function leave(req: Request) {
    next = req;
    clearChallengeRoute();
    if (ctx.openGameMenu) ctx.openGameMenu();
    else
      hud.parentElement?.querySelector<HTMLButtonElement>("#restart")?.click();
  }
  function returnToGame(parent: HTMLElement) {
    ask(
      parent,
      t(
        "Leave challenge? Reopen it to resume.",
        "¿Salir del reto? Puedes retomarlo al abrirlo.",
      ),
      () => leave({ level: current, menu: true }),
    );
  }
  function restoreHeld() {
    if (held) {
      r = held;
      held = undefined;
      resetUI();
    }
  }
  function open(group?: number) {
    if (variant) {
      const d = dialog(
        `<h2>${title()} · ${r.score}</h2><p>${controlHint()}</p>
 <button id="flContinue" class="fl-primary">${t("Continue", "Continuar")}</button>
 <button id="flLeave">${t("Leave challenge", "Salir del reto")}</button>`,
        title(),
      );
      d.querySelector<HTMLButtonElement>("#flContinue")!.onclick = close;
      d.querySelector<HTMLButtonElement>("#flLeave")!.onclick = () =>
        returnToGame(root);

      return;
    }
    restoreHeld();
    const z = group ?? room(r.level);
    const el = dialog(mapHTML(z, r, saved, t), t("Zones", "Zonas"));
    el.onclick = (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (!b) return;
      if (b.dataset.dir) {
        const dir = Number(b.dataset.dir);
        open((z + dir + zones.length) % zones.length);
        modal
          ?.querySelector<HTMLButtonElement>('[data-dir="' + dir + '"]')
          ?.focus();
        return;
      }
      if (b.id === "flTeach") {
        close();
        held = r;
        r = new Play(stageSeed(1), t, "", 1);
        resetUI();
        ctx.round?.("pause");
        return;
      }
      if (b.dataset.stage !== undefined) {
        const n = Number(b.dataset.stage);
        if (n !== r.level || (n === daily && r.seed !== day())) {
          ctx.round?.("reset");
          load(n);
        }
      }
      close();
    };
  }

  function help() {
    if (guide) {
      if (held) {
        restoreHeld();
        open();
        return;
      }
      ctx.save({ fluxTaught: 1 });
      guide = false;
      message = "";
      paint();
      return;
    }
    const text = t(
      "Drag or tap matching pearls. Cross the small rings of the same shape, leave no gaps and never cross lines. Tap a line to shorten it. Undo costs one star and hints cost two.",
      "Une perlas iguales tocando o arrastrando. Pasa por los aros de la misma forma sin dejar huecos ni cruzarte. Toca un trazo para acortarlo. Deshacer cuesta una estrella y las pistas dos.",
    );
    const d = dialog(
      `<h2>${title()}</h2><p>${text}</p><p>${controlHint()}</p><button class="fl-primary" id="flContinue">${t("Continue", "Continuar")}</button>`,
      title(),
    );
    d.querySelector("button")!.onclick = close;
  }
  function finish() {
    if (held) {
      restoreHeld();
      open();
      return;
    }
    finished = true;
    const n = r.level;
    if (n && !variant) {
      if (n === daily) {
        if (saved.fluxDay !== r.seed && r.seed === day())
          ctx.save({
            fluxDay: r.seed,
            fluxStreak: saved.fluxDay === r.seed - 1 ? saved.fluxStreak + 1 : 1,
          });
      } else {
        ctx.save({
          ["fluxStars" + n]: Math.max(saved["fluxStars" + n] || 0, r.grade),
          fluxLevel: n + 1 < daily && !saved["fluxStars" + (n + 1)] ? n + 1 : n,
          fluxTaught: 1,
        });
      }
    }

    const detail =
      title() +
      " · " +
      "★".repeat(r.grade) +
      "☆".repeat(3 - r.grade) +
      (n === daily && saved.fluxStreak
        ? t(" · Streak ", " · Racha ") + saved.fluxStreak
        : "");
    ctx.finish(r.score, detail, r.won);
  }
  function enabled() {
    return !paused && !finished && !modal && !r.over && input.playing;
  }
  function paint() {
    const hint = r.hint;
    let tip = message || controlHint();
    if (r.won) tip = t("Every space filled!", "¡Tablero completo!");
    else if (guide || assist) {
      const j = hint.length ? r.pair(hint[0]) : -1;
      const path = r.routes[j];
      tip = path?.some((x, i) => x !== hint[i])
        ? t(
            "Tap the circled end to redraw",
            "Toca el extremo marcado para rehacer",
          )
        : r.selected < 0
          ? t(
              "Start at the ring · Follow the dots",
              "Empieza en el aro y sigue los puntos",
            )
          : t(
              "Trace the dots to the matching pearl",
              "Sigue los puntos hasta la perla igual",
            );
    } else if (!message && r.connected === r.solution.length)
      tip = t(
        "Spaces left! Extend a line to fill them",
        "¡Quedan huecos! Alarga una línea",
      );
    else if (!message && r.gates.length)
      tip = t(
        "Pass through each matching small ring",
        "Pasa por cada aro pequeño de tu color",
      );
    ui.paint(r, title(), guide, tip, assist, focus);
  }
  function undo() {
    if (!r.log.length) return;
    r.undo();
    message = "";
    fx.play("erase", 0);
    save();
    paint();
  }
  function trace(i: number, start: boolean) {
    const color = r.selected;
    const result = r.choose(i, start);
    if (result === "idle") return;
    message =
      result === "gate"
        ? t("Match the small ring first", "Pasa por el aro pequeño de tu color")
        : result === "blocked"
          ? t("Move one space · No crossing", "Avanza una casilla sin cruzar")
          : result === "next"
            ? t("+500 · Next board", "+500 · Nuevo tablero")
            : "";
    fx.play(result, Math.max(0, r.selected < 0 ? color : r.selected));
    if (result === "joined" || result === "next" || result === "win") {
      pointer = undefined;
      assist = false;
      if (guide) {
        if (held) {
          r.over = true;
          finishIn = ctx.reducedMotion ? 0.16 : 0.4;
          paint();
          ui.impact(i, r.side);
          return;
        }
        ctx.save({ fluxTaught: 1 });
        guide = false;
        message = t(
          "Now connect the rest and fill every space",
          "Ahora une los demás y llena todo",
        );
      }
      if (r.over) finishIn = ctx.reducedMotion ? 0.18 : 0.65;
    }
    if (!r.over) save();
    paint();
    if (result === "joined" || result === "win") ui.impact(i, r.side);
  }
  function act(a: string) {
    if (!enabled()) return;
    focus = true;
    if (a === "secondary") {
      undo();
      return;
    }
    if (a === "boost") {
      trace(r.cursor, true);
      return;
    }
    r.key(a);
    save();
    paint();
  }
  function hint() {
    if (guide || !enabled()) return;
    assist = !assist;
    message = "";
    if (assist) {
      r.helped = true;
      fx.play("joined", 0);
    }
    save();
    paint();
  }
  function cancel() {
    pointer = undefined;
  }
  function cell(e: PointerEvent) {
    const box = grid.getBoundingClientRect(),
      w = r.side,
      x = Math.floor(((e.clientX - box.x) * w) / box.width),
      y = Math.floor(((e.clientY - box.y) * w) / box.height);
    return x < 0 || x >= w || y < 0 || y >= w ? -1 : y * w + x;
  }
  grid.addEventListener(
    "pointerdown",
    (e) => {
      if (!enabled() || pointer !== undefined || e.button !== 0) return;
      focus = false;
      if (e.isTrusted) grid.setPointerCapture(e.pointerId);
      pointer = e.pointerId;
      trace(cell(e), true);
    },
    opts,
  );
  function drag(e: PointerEvent) {
    if (!enabled() || e.pointerId !== pointer || r.selected < 0) return;
    r.extend(cell(e), (i) => trace(i, false));
  }
  grid.addEventListener("pointermove", drag, opts);
  grid.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerId === pointer) {
        drag(e);
        cancel();
      }
    },
    opts,
  );
  for (const event of ["pointercancel", "lostpointercapture"])
    grid.addEventListener(
      event,
      (e) => {
        if ((e as PointerEvent).pointerId === pointer) cancel();
      },
      opts,
    );

  root.addEventListener(
    "click",
    (e) => {
      const b = (e.target as Element).closest("button");
      if (!enabled() || !b) return;
      if (e.detail) b.blur();
      if (b.id === "flUndo") undo();
      if (b.id === "flMenu") open();
      if (b.id === "flHelp") help();
      if (b.id === "flHint") hint();
    },
    opts,
  );
  root.addEventListener(
    "keydown",
    (e) => {
      if (
        (e.target as HTMLElement).closest("button") &&
        ["Enter", "Space"].includes(e.code)
      )
        e.stopPropagation();
    },
    opts,
  );
  window.addEventListener(
    "pagehide",
    () => {
      if (!r.over) save();
    },
    opts,
  );

  // Consume individual keyboard and button edges immediately, before the next
  // input poll can merge consecutive presses of the same physical control.
  const bindings: Record<string, string> = {
    left: "left",
    right: "right",
    up: "up",
    secondary: "secondary",
    gas: "up",
    brake: "down",
    down: "down",
    boost: "boost",
    ok: "boost",
    use: "use",
  };
  const controlNames = Object.keys(bindings);
  function consume(a: string) {
    if (!enabled() || !bindings[a] || !input.tap(a)) return;
    if (a === "use") hint();
    else act(bindings[a]);
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (!e.repeat && e.defaultPrevented) consume(mappings[e.code]);
    },
    opts,
  );

  const panel: NonNullable<Game["panel"]> = (parent, kind, resume) => {
    const restart = parent.querySelector<HTMLButtonElement>("#restart");
    if (!restart || parent.querySelector("#flHome")) return;
    const done = kind === "end";
    const card = parent.querySelector("section")!;
    card.classList.add("fl-card");
    if (done) {
      const note = document.createElement("small");
      note.className = "fl-advice";
      note.textContent =
        r.grade < 3
          ? t(
              "Try again without hints or undo for ★★★.",
              "Repite sin pistas ni deshacer para lograr ★★★.",
            )
          : t(
              "Perfect · All pearls linked",
              "Perfecto · Todas las perlas unidas",
            );
      card.querySelector("p")!.after(note);
    }
    const add = (id: string, label: string, fn: () => void) => {
      const b = document.createElement("button");
      b.id = id;
      b.textContent = label;
      b.onclick = fn;
      restart.before(b);
    };
    if (done && r.won && r.level > 0 && r.level < daily - 1)
      add("flNext", t("Next stage", "Siguiente nivel"), () =>
        leave({ level: r.level + 1 }),
      );
    add("flHome", t("Game menu", "Menú del juego"), () => {
      if (done) leave({ level: variant ? current : r.level, menu: true });
      else {
        resume();
        open();
      }
    });
    if (done) {
      if (!variant)
        restart.onclick = () =>
          leave({ level: r.level, seed: r.level === daily ? day() : r.seed });
      if (parent.querySelector("#flNext")) restart.classList.remove("primary");

      restart.textContent = t("Try again", "Reintentar");
    } else {
      const p = parent.querySelector("p");
      if (p) p.textContent = title() + " · " + r.score;
      restart.onclick = () => {
        const again = () => {
          resume();
          ctx.round?.("reset");
          if (held) {
            r = new Play(stageSeed(1), t, "", 1);
            resetUI();
          } else {
            load(r.level, r.seed);
            ctx.round?.("play");
          }
        };
        if (r.active || r.helped || r.undone)
          ask(
            parent,
            t("Restart and clear this board?", "¿Reiniciar este tablero?"),
            again,
          );
        else again();
      };
    }
  };
  load(variant ? 0 : (intent?.level ?? current), intent?.seed);
  return {
    start() {
      if (intent?.menu) open();
    },
    update(dt) {
      if (modal) {
        const dir =
          +(input.tap("down") || input.tap("right")) -
          +(input.tap("left") || input.tap("up"));
        if (dir) nav(modal, dir);
        if (input.tap("boost"))
          (document.activeElement as HTMLElement)?.click();
        return;
      }
      if (finishIn > 0) {
        finishIn -= dt;
        if (finishIn <= 0) {
          save();
          finish();
        }
        return;
      }

      if (!enabled()) return;
      for (const a of controlNames) consume(a);
    },
    draw() {},
    resize() {
      if (pointer !== undefined) cancel();
    },
    back() {
      if (modal) {
        close();
        return true;
      }
      return false;
    },
    suspend: () => !!modal || r.over,
    pause() {
      paused = true;
      cancel();
      save();
      adaptLegacyPause(hud, panel);
    },
    resume() {
      paused = false;

      paint();
    },
    destroy() {
      if (!r.over) save();
      scope.abort();
      modal?.remove();
      root.remove();
    },
    snapshot: () => ({ ...r.snapshot(), active: r.active, over: r.over }),
    recordKey: () => (r.level ? "fluxBest" + r.level : "best"),
    canChallenge: () => !r.level,
    replay: () => ({ seed: r.seed, level: 1 }),
    panel,
    resultSound: fx.result,
  };
}
