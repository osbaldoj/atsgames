import { mappings } from "../kit/input";
import type { Game, GameContext } from "../kit/core";
import { ensureInteractiveStyle } from "../kit/game-style";
import { adaptLegacyPause, clearChallengeRoute } from "../kit/pause";

import { Play, restore } from "./run";
import { daily, day, room, zones, stageSeed } from "./missions";
import { mount, name, mapHTML } from "./ui";
import { instrument } from "./sound";
import { hit, place, rock } from "./forge";
export { Play };
type Request = { level: number; menu?: boolean; seed?: number };
let next: Request | undefined;
export async function create(ctx: GameContext): Promise<Game> {
  const { t, hud, variant, input, saved } = ctx,
    ui = mount(hud, t, ctx.reducedMotion),
    fx = instrument(ctx.audio);
  const { root, grid } = ui;
  await ensureInteractiveStyle(
    "hex-merge",
    grid,
    () =>
      getComputedStyle(root).getPropertyValue("--geode-ready").trim() === "1",
  );
  root.classList.toggle("duel", !!variant);
  const intent = variant ? undefined : next;
  next = undefined;
  const current =
    Number.isInteger(saved.geodeLevel) &&
    saved.geodeLevel >= 0 &&
    saved.geodeLevel <= daily
      ? saved.geodeLevel
      : 1;
  const scope = new AbortController(),
    opts = { signal: scope.signal };
  const key = (n: number) =>
    "ats.geode.2." + (variant ? variant + "." + (ctx.dailyDay ?? ctx.seed) : n);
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
    focus = false,
    preview = -1,
    tipIndex = -1;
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
      saved["geodeOpen" + r.level] !== +(!r.over && r.active)
    )
      ctx.save({ ["geodeOpen" + r.level]: +(!r.over && r.active) });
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
        !saved.geodeTaught &&
        !r.helped &&
        !r.undone &&
        r.turn < 2);
    focus = false;
    preview = -1;
    ui.clear();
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

    if (!variant && saved.geodeLevel !== n) ctx.save({ geodeLevel: n });
    resetUI();
    if (force !== undefined) save();
  }

  const controlHint = () =>
    input.method === "pad"
      ? t("D-pad aims · A places", "Cruceta apunta · A coloca")
      : input.method === "keyboard"
        ? t(
            "Arrows aim · Space places",
            "Flechas para apuntar · Espacio coloca",
          )
        : t(
            "Hold to preview · Join 3 matching gems",
            "Mantén para prever · Une 3 gemas iguales",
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
    el.className = "hm-dialog";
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
    cancel();
    ui.clear();
    if (!paused && !finished) ctx.round?.("pause");
    el.showModal();
    (
      el.querySelector<HTMLButtonElement>("#hmContinue,#hmCancel") ??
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
      `<h2>${text}</h2><footer><button id="hmCancel">${t("Cancel", "Cancelar")}</button><button id="hmAccept" class="hm-primary">${t("Confirm", "Confirmar")}</button></footer>`,
      text,
      parent,
    );
    d.querySelector<HTMLButtonElement>("#hmCancel")!.onclick = close;
    d.querySelector<HTMLButtonElement>("#hmAccept")!.onclick = () => {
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
 <button id="hmContinue" class="hm-primary">${t("Continue", "Continuar")}</button>
 <button id="hmLeave">${t("Leave challenge", "Salir del reto")}</button>`,
        title(),
      );
      d.querySelector<HTMLButtonElement>("#hmContinue")!.onclick = close;
      d.querySelector<HTMLButtonElement>("#hmLeave")!.onclick = () =>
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
      if (b.id === "hmTeach") {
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
      ctx.save({ geodeTaught: 1 });
      guide = false;
      message = "";
      paint();
      return;
    }
    const text =
      t(
        "Join at least three equal neighbors. They double where you placed the last gem, and can merge again.",
        "Une tres o más gemas iguales. Se duplican donde pongas la última y pueden volver a fusionarse.",
      ) +
      (r.level
        ? t(
            " Make the target on ★ before the tray empties. Rocks block play. Undo costs one star, hints two.",
            " Crea el valor indicado en ★ antes de agotar las gemas. Las rocas bloquean casillas. Deshacer cuesta una estrella y la pista dos.",
          )
        : t(
            " Keep space open. The board ends when full.",
            " Deja espacios libres. El tablero lleno termina la partida.",
          ));
    const d = dialog(
      `<h2>${title()}</h2><p>${text}</p><p>${controlHint()}</p><button class="hm-primary" id="hmContinue">${t("Continue", "Continuar")}</button>`,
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
    if (r.won && n && !variant) {
      if (n === daily) {
        if (saved.geodeDay !== r.seed && r.seed === day())
          ctx.save({
            geodeDay: r.seed,
            geodeStreak:
              saved.geodeDay === r.seed - 1 ? saved.geodeStreak + 1 : 1,
          });
      } else {
        ctx.save({
          ["geodeStars" + n]: Math.max(saved["geodeStars" + n] || 0, r.grade),
          geodeLevel:
            n + 1 < daily && !saved["geodeStars" + (n + 1)] ? n + 1 : n,
          geodeTaught: 1,
        });
      }
    }

    const detail = r.won
      ? title() +
        " · " +
        "★".repeat(r.grade) +
        "☆".repeat(3 - r.grade) +
        (n === daily
          ? t(" · Streak ", " · Racha ") + (saved.geodeStreak || 1)
          : "")
      : reason() + " · " + r.turn + t(" moves", " jugadas");
    ctx.finish(r.score, detail, r.won);
  }
  function enabled() {
    return !paused && !finished && !modal && !r.over && input.playing;
  }
  function paint() {
    const index = guide ? r.puzzle!.path[r.turn] : assist ? tipIndex : -1;
    let tip = message || controlHint();
    if (r.won) tip = t("Crystal forged!", "¡Cristal forjado!");
    else if (r.over) tip = reason();
    else if (guide && !message)
      tip =
        r.turn === 0
          ? t("1/2 · Tap the outlined 2", "1/2 · Toca el 2 marcado")
          : t("2/2 · Join three 2s on ★", "2/2 · Une tres 2 en ★");
    else if (assist)
      tip =
        index >= 0
          ? t("Try the marked hex", "Prueba el hexágono marcado")
          : r.level
            ? t(
                "No route found · Undo a move",
                "Sin ruta clara · Deshaz una jugada",
              )
            : t("No match yet · Set up a pair", "Sin fusión · Prepara un par");
    else if (!message && r.puzzle)
      tip =
        t("Forge ", "Crea ") +
        r.puzzle.target +
        t(" on ★ · ", " en ★ · ") +
        r.hand.length +
        t(" left", " restantes");
    const aim = preview >= 0 ? preview : focus ? r.cursor : -1;
    const forecast =
      aim >= 0 && !r.cells[aim] && !r.over
        ? place(r.cells, aim, r.value)
        : undefined;
    ui.paint(r, title(), guide, tip, assist, index, aim, forecast);
  }
  function reason() {
    return r.cells.every(Boolean)
      ? t("No space left", "Tablero lleno")
      : t("Out of gems · Goal ★ ", "Sin gemas · Meta ★ ") + r.puzzle?.target;
  }
  function undo() {
    if (!r.log.length || guide) return;
    r = r.undo(t);
    assist = false;
    message = "";
    preview = -1;
    ui.clear();
    fx.back();
    save();
    paint();
  }
  function trace(i: number) {
    if (!enabled() || i < 0) return;
    preview = -1;
    assist = false;
    if (r.cells[i] || (guide && r.puzzle!.path[r.turn] !== i)) {
      message = guide
        ? t("Follow the pulsing outline", "Sigue el contorno que late")
        : r.cells[i] === rock
          ? t("Rock · Choose an empty hex", "Roca · Busca un espacio libre")
          : t(
              "Occupied · Try an empty hex",
              "Ocupado · Busca un espacio libre",
            );
      fx.miss();
      paint();
      ui.reject(i);
      return;
    }
    const result = r.choose(i)!;
    message = result.waves.length
      ? (result.waves.length > 1
          ? t("Chain ×", "Cadena ×") + result.waves.length + " · "
          : "") +
        result.value +
        " → " +
        result.cells[i] +
        "   +" +
        result.points
      : "";
    if (r.over) {
      guide = false;
      finishIn = ctx.reducedMotion
        ? 0.24
        : Math.max(0.6, 0.38 + result.waves.length * 0.16);
      if (!held && r.level === 1) ctx.save({ geodeTaught: 1 });
    }
    save();
    paint();
    ui.impact(result);
    fx.drop(result);
  }
  function act(a: string) {
    if (!enabled()) return;
    focus = true;
    preview = -1;
    message = "";
    if (a === "secondary") {
      undo();
      return;
    }
    if (a === "boost") {
      trace(r.cursor);
      return;
    }
    r.key(a);
    paint();
    save();
  }
  function hint() {
    if (guide || !enabled() || variant) return;
    assist = !assist;
    message = "";
    if (assist) {
      tipIndex = r.hint();
      if (r.level && tipIndex >= 0) r.helped = true;
      fx.back();
    }
    save();
    paint();
  }
  function cancel() {
    pointer = undefined;
    preview = -1;
    if (r) paint();
  }
  function cell(e: PointerEvent) {
    const b = grid.getBoundingClientRect();
    return hit(
      ((e.clientX - b.x) * 320) / b.width,
      ((e.clientY - b.y) * 320) / b.height,
    );
  }
  grid.addEventListener(
    "pointerdown",
    (e) => {
      if (!enabled() || pointer !== undefined || e.button !== 0) return;
      if (e.isTrusted) grid.setPointerCapture(e.pointerId);
      e.preventDefault();
      pointer = e.pointerId;
      focus = false;
      preview = cell(e);
      message = "";
      paint();
    },
    opts,
  );
  grid.addEventListener(
    "pointermove",
    (e) => {
      if (
        !enabled() ||
        (pointer !== e.pointerId &&
          (pointer !== undefined || e.pointerType !== "mouse"))
      )
        return;
      const i = cell(e);
      if (i === preview) return;
      preview = i;
      focus = false;
      paint();
    },
    opts,
  );
  grid.addEventListener(
    "pointerleave",
    () => {
      if (pointer === undefined && preview >= 0) cancel();
    },
    opts,
  );
  grid.addEventListener(
    "pointerup",
    (e) => {
      if (pointer !== e.pointerId) return;
      pointer = undefined;
      const i = cell(e);
      if (i < 0) cancel();
      else trace(i);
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
      if (b.id === "hmUndo") undo();
      if (b.id === "hmMenu") open();
      if (b.id === "hmHelp") help();
      if (b.id === "hmHint") hint();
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
    if (!restart || parent.querySelector("#hmHome")) return;
    const done = kind === "end";
    const card = parent.querySelector("section")!;
    card.classList.add("hm-card");
    if (done) {
      if (r.level && !r.won)
        card.querySelector("h2")!.textContent = t(
          "Goal missed",
          "Meta pendiente",
        );
      const note = document.createElement("small");
      note.className = "hm-advice";
      note.textContent = r.won
        ? r.grade < 3
          ? t("Retry without help for ★★★", "Repite sin ayudas para lograr ★★★")
          : t("Perfect forge", "Forja perfecta")
        : r.level
          ? t(
              "Save the star for the last merge.",
              "Reserva la estrella para la última fusión.",
            )
          : t(
              "Build pairs near the center.",
              "Prepara pares cerca del centro.",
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
      add("hmNext", t("Next stage", "Siguiente nivel"), () =>
        leave({ level: r.level + 1 }),
      );
    add("hmHome", t("Game menu", "Menú del juego"), () => {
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
      if (parent.querySelector("#hmNext")) restart.classList.remove("primary");

      if (!variant && !r.level)
        add("hmNew", t("New sequence", "Nueva serie"), () =>
          leave({
            level: 0,
            seed: crypto.getRandomValues(new Uint32Array(1))[0],
          }),
        );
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
      ui.clear();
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
      ui.clear();
      scope.abort();
      modal?.remove();
      root.remove();
    },
    snapshot: () => ({ ...r.snapshot(), active: r.active, over: r.over }),
    recordKey: () => (r.level ? "geodeBest" + r.level : "best"),
    canChallenge: () => !r.level,
    replay: () => ({ seed: r.seed, level: 1 }),
    panel,
    resultSound: fx.result,
  };
}
