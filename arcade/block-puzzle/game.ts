import type { Game, GameContext } from "../kit/core";
import { ensureInteractiveStyle } from "../kit/game-style";
import { adaptLegacyPause, clearChallengeRoute } from "../kit/pause";
import { shapes, span } from "../quick/shapes";
import { Play, restore } from "./run";
import { daily, day, room, workshops, stageSeed, firstFit } from "./mosaic";
import { mount, name, mapHTML, star } from "./ui";
import { instrument } from "./sound";
export { Play };
type Request = { level: number; menu?: boolean; seed?: number };
let next: Request | undefined;
export async function create(ctx: GameContext): Promise<Game> {
  const { t, hud, variant, input, saved } = ctx,
    ui = mount(hud, t, ctx.reducedMotion),
    fx = instrument(ctx.audio);
  const { root, grid, get } = ui;
  await ensureInteractiveStyle(
    "block-puzzle",
    grid,
    () =>
      getComputedStyle(root).getPropertyValue("--glass-ready").trim() === "1",
  );
  const intent = variant ? undefined : next;
  next = undefined;
  const current =
    Number.isInteger(saved.glassLevel) &&
    saved.glassLevel >= 0 &&
    saved.glassLevel <= daily
      ? saved.glassLevel
      : 1;
  const scope = new AbortController(),
    opts = { signal: scope.signal };
  const key = (n: number) =>
    "ats.glass.2." + (variant ? variant + "." + (ctx.dailyDay ?? ctx.seed) : n);
  let r: Play,
    paused = false,
    finished = false,
    held: Play | undefined,
    modal: HTMLDialogElement | undefined;
  let hintAt = -1,
    message = "",
    show = false,
    tipUndo = false,
    finishIn = 0,
    guide = false;
  let pointer: number | undefined,
    drag = false;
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
      saved["glassOpen" + r.level] !== +(!r.over && r.active)
    )
      ctx.save({ ["glassOpen" + r.level]: +(!r.over && r.active) });
  };
  function aimGuide() {
    if (!guide) return;
    const m = r.glass.path[r.log.length];
    if (m) {
      r.choose(m.id);
      r.at = m.at;
      show = true;
    }
  }
  function resetUI() {
    hintAt = -1;
    pointer = undefined;
    message = "";
    show = tipUndo = false;
    finishIn = 0;
    guide =
      !!held ||
      (r.level === 1 &&
        !saved.glassTaught &&
        r.log.every(
          (a, j) =>
            a.id === r.glass.path[j]?.id && a.at === r.glass.path[j]?.at,
        ));
    aimGuide();
    paint();
  }
  function load(n: number, force?: number) {
    const seed = force ?? (n ? stageSeed(n) : ctx.seed);
    let raw = null;
    if (force === undefined)
      try {
        raw = localStorage.getItem(key(n));
      } catch {}
    r = restore(raw, n, seed, t);
    if (!variant && saved.glassLevel !== n) ctx.save({ glassLevel: n });
    resetUI();
    if (force !== undefined) save();
  }
  const controlHint = () =>
    input.method === "pad"
      ? t(
          "X swaps · Move with D-pad · A places",
          "X cambia · Cruceta mueve · A coloca",
        )
      : input.method === "keyboard"
        ? t(
            "X swaps · Arrows move · Space places",
            "X cambia · Flechas mueven · Espacio coloca",
          )
        : t(
            "Drag a piece or tap a space.",
            "Arrastra una pieza o toca un hueco.",
          );
  function objective() {
    if (!r.level)
      return ctx.variant === "daily"
        ? t("Goal ", "Meta ") +
            ctx.dailyTarget +
            t(" points · Complete lines", " puntos · Completa líneas")
        : controlHint();
    switch (room(r.level)) {
      case 1:
        return t(
          "Fill vertical lines to free the stars.",
          "Completa columnas para liberar las estrellas.",
        );
      case 2:
      case 4:
      case 5:
        return t(
          "Save the crossing for last. Clear both ways.",
          "Reserva el cruce para el final. Cierra ambos ejes.",
        );
      case 3:
        return t(
          "Two hands. Leave room for the next three.",
          "Dos tandas. Deja espacio para las siguientes piezas.",
        );
      default:
        return t(
          "Clear the lines with ★ before pieces run out.",
          "Completa las líneas con ★ antes de agotar las piezas.",
        );
    }
  }
  function paint() {
    const teach = [
      t(
        "Tap the outline to fill the row and collect ★",
        "Toca el contorno para cerrar la fila y ganar ★",
      ),
      t(
        "Now fit the pair into the second row.",
        "Encaja el par en la segunda fila marcada.",
      ),
      t(
        "Finish the last row with the corner.",
        "Completa la última fila con la esquina.",
      ),
    ];
    const tip =
      message ||
      (guide
        ? teach[r.log.length]
        : show && r.preview.length
          ? t("Clear ", "Completar ") +
            r.preview.length +
            t(" · Combo ×", " · Combo ×") +
            (r.chain + 1)
          : !r.active
            ? objective()
            : controlHint());
    ui.paint(r, title(), show, guide ? r.slot : -1, tip, tipUndo);
    get("#bpHelp").textContent = guide
      ? t("Skip", "Omitir")
      : t("Rules", "Reglas");
    get("#bpHint").textContent = r.level
      ? t("Hint", "Pista")
      : t("Find fit", "Ver hueco");
  }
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
    el.className = "bp-dialog";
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
      el.querySelector<HTMLButtonElement>("#bpContinue,#bpCancel") ??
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
      `<h2>${text}</h2><footer><button id="bpCancel">${t("Cancel", "Cancelar")}</button><button id="bpAccept" class="bp-primary">${t("Confirm", "Confirmar")}</button></footer>`,
      text,
      parent,
    );
    d.querySelector<HTMLButtonElement>("#bpCancel")!.onclick = close;
    d.querySelector<HTMLButtonElement>("#bpAccept")!.onclick = () => {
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
      returnToGame(root);
      return;
    }
    restoreHeld();
    const z = group ?? room(r.level);
    const el = dialog(mapHTML(z, r, saved, t), t("Workshops", "Talleres"));
    el.onclick = (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (!b) return;
      if (b.dataset.dir) {
        const dir = Number(b.dataset.dir);
        open((z + dir + workshops.length) % workshops.length);
        modal
          ?.querySelector<HTMLButtonElement>('[data-dir="' + dir + '"]')
          ?.focus();
        return;
      }
      if (b.id === "bpTeach") {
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
      ctx.save({ glassTaught: 1 });
      guide = false;
      message = "";
      show = false;
      paint();
      return;
    }
    const instructions = r.level
      ? t(
          "Clear every ★ by completing its row or column. You get three pieces at a time. Save the piece that joins two lines for last.",
          "Recoge cada ★ completando su fila o columna. Recibes tres piezas por tanda. Reserva la pieza que une dos líneas para el final.",
        )
      : t(
          "Fill rows or columns. Clear on consecutive turns for a combo. Keep space for large pieces. The run ends when none fit.",
          "Completa filas o columnas en turnos seguidos para hacer combos. Guarda espacio para piezas grandes. Termina cuando ya no quepa ninguna.",
        );
    const score = t(
      "Three stars without help, two with undo, one with a hint.",
      "Tres estrellas sin ayuda, dos al deshacer y una al pedir pista.",
    );
    const d = dialog(
      `<h2>${title()}</h2><p>${instructions}</p><p>${r.level ? score : t("Five points per square. Line bonus = 80 × lines² × combo.", "Cinco puntos por casilla. Bono de 80 × líneas² × combo.")}</p><p>${controlHint()}</p><button class="bp-primary" id="bpContinue">${t("Continue", "Continuar")}</button>`,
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
    if (r.won) {
      if (n === daily) {
        if (saved.glassDay !== r.seed && r.seed === day())
          ctx.save({
            glassDay: r.seed,
            glassStreak:
              saved.glassDay === r.seed - 1 ? saved.glassStreak + 1 : 1,
          });
      } else {
        ctx.save({
          ["glassStars" + n]: Math.max(saved["glassStars" + n] || 0, r.grade),
          glassLevel: Math.min(daily - 1, n + 1),
          glassTaught: 1,
        });
      }
    }
    const detail = r.won
      ? title() +
        " · " +
        star.repeat(r.grade) +
        "☆".repeat(3 - r.grade) +
        (n === daily ? t(" · Streak ", " · Racha ") + saved.glassStreak : "")
      : n
        ? (r.left
            ? t("No room", "Sin espacio")
            : t("Out of pieces", "Sin piezas")) +
          " · ★ " +
          r.lit +
          "/" +
          r.glass.stars.length
        : t("No room · Lines ", "Sin espacio · Líneas ") +
          r.lines +
          " · ×" +
          r.peak;
    ctx.finish(r.score, detail, r.won);
  }
  function reject(msg: string) {
    message = msg;
    fx.no();
    aimGuide();
    paint();
  }
  function play() {
    if (!enabled()) return;
    const m = r.glass.path[r.log.length];
    if (guide && (r.slot !== m.id || r.at !== m.at)) {
      reject(
        t(
          "Use the gold outline. Tap its leftmost cell.",
          "Sigue el contorno dorado. Toca su extremo izquierdo.",
        ),
      );
      return;
    }
    const a = r.place();
    if (!a) {
      show = true;
      reject(
        t("Overlap. Try an empty space.", "Se superponen. Busca otro hueco."),
      );
      return;
    }
    hintAt = -1;
    tipUndo = false;
    show = false;
    message = "";
    if (r.over) finishIn = 0.68;
    else if (guide) aimGuide();
    else if (a.clear.length)
      message =
        (a.lit ? "★ +" + a.lit + "  ·  " : "") +
        t("Lines +", "Líneas +") +
        a.clear.length +
        "  ·  ×" +
        r.chain;
    else if (r.level && r.left === 3)
      message = t(
        "Final hand. Clear the remaining stars.",
        "Última tanda. Recoge las estrellas que quedan.",
      );
    if (!r.over) save();
    fx.set(r.at, a.clear.length, r.chain);
    paint();
    ui.impact(a, a.points);
  }
  function enabled() {
    return !paused && !finished && !modal && !r.over && input.playing;
  }
  function choose(id: number) {
    if (guide && id !== r.glass.path[r.log.length].id) {
      reject(
        t("First use the outlined piece.", "Usa primero la pieza señalada."),
      );
      return;
    }
    hintAt = -1;
    r.choose(id);
    show = false;
    tipUndo = false;
    message =
      firstFit(r.cells, r.shape) < 0
        ? t(
            "No space yet. Clear a line first.",
            "Aún no cabe. Despeja una línea primero.",
          )
        : "";
    aimGuide();
    fx.pick();
    paint();
  }
  function hint() {
    if (guide) {
      aimGuide();
      message = "";
    } else if (r.level) {
      tipUndo = !r.hint();
      show = !tipUndo;
      message = tipUndo
        ? t(
            "Undo your last move to recover the route.",
            "Deshaz la última jugada para recuperar la ruta.",
          )
        : t("Try the outlined spot.", "Prueba el hueco señalado.");
    } else {
      const id = r.rack.findIndex((k) => firstFit(r.cells, k) >= 0);
      r.choose(id);
      r.at = firstFit(r.cells, r.shape);
      show = true;
      message = t("One possible fit.", "Un hueco posible.");
    }
    hintAt = show ? r.at : -1;
    fx.pick();
    paint();
    save();
  }
  function undo() {
    if (!r.level || !r.active) return;
    r = r.undo();
    tipUndo = false;
    show = true;
    message = "";
    aimGuide();
    fx.pick();
    paint();
    save();
  }
  function move(e: PointerEvent) {
    const box = grid.getBoundingClientRect();
    let x = Math.floor(((e.clientX - box.x) * 8) / box.width),
      y = Math.floor(((e.clientY - box.y) * 8) / box.height);
    if (x < 0 || x >= 8 || y < 0 || y >= 8) {
      show = false;
      return false;
    }
    if (
      !guide &&
      show &&
      pointer !== undefined &&
      !drag &&
      r.legal &&
      r.ghost.includes(y * 8 + x) &&
      e.pointerType === "touch" &&
      hintAt === r.at
    )
      return true;
    if (guide && pointer !== undefined) {
      const m = r.glass.path[r.log.length];
      if (
        r.slot === m.id &&
        shapes[r.shape].some(([u, v]) => m.at + u + 8 * v === y * 8 + x)
      ) {
        r.at = m.at;
        show = true;
        return true;
      }
    }
    if (drag && pointer !== undefined) {
      x -= Math.floor(span(shapes[r.shape]) / 2);
      y -= Math.floor(span(shapes[r.shape], 1) / 2);
    }
    r.aim(x, y);
    show = true;
    message = "";
    return true;
  }
  root.addEventListener(
    "pointerdown",
    (e) => {
      if (!enabled() || pointer !== undefined || e.button !== 0) return;
      const b = (e.target as Element).closest<HTMLButtonElement>(
        "[data-piece]",
      );
      if (b && !b.disabled) {
        const id = Number(b.dataset.piece);
        choose(id);
        if (r.slot !== id) return;
      } else if (!grid.contains(e.target as Node)) return;
      drag = !!b;
      pointer = e.pointerId;
      root.setPointerCapture(pointer);
      if (!drag) {
        move(e);
        paint();
      }
    },
    opts,
  );
  root.addEventListener(
    "pointermove",
    (e) => {
      if (
        !enabled() ||
        (pointer !== e.pointerId &&
          (pointer !== undefined ||
            guide ||
            e.pointerType !== "mouse" ||
            !grid.contains(e.target as Node)))
      )
        return;
      const last = r.at,
        was = show;
      move(e);
      if (last !== r.at || was !== show) paint();
    },
    opts,
  );
  function cancel() {
    pointer = undefined;
    show = false;
    aimGuide();
    paint();
  }
  root.addEventListener(
    "pointerup",
    (e) => {
      if (pointer !== e.pointerId || !enabled()) return;
      const ok = move(e);
      pointer = undefined;
      if (ok) play();
      else {
        cancel();
        save();
      }
    },
    opts,
  );
  for (const event of ["pointercancel", "lostpointercapture"])
    root.addEventListener(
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
      if (b.dataset.piece && e.detail === 0) choose(Number(b.dataset.piece));
      if (b.id === "bpUndo") undo();
      if (b.id === "bpHint") hint();
      if (b.id === "bpHelp") help();
      if (b.id === "bpMenu") open();
      if (b.id === "bpPlace") play();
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
  const panel: NonNullable<Game["panel"]> = (parent, kind, resume) => {
    const restart = parent.querySelector<HTMLButtonElement>("#restart");
    if (!restart || parent.querySelector("#bpHome")) return;
    const done = kind === "end";
    const card = parent.querySelector("section")!;
    card.classList.add("bp-card");
    if (done) {
      const note = document.createElement("small");
      note.className = "bp-advice";
      note.textContent = r.won
        ? r.grade < 3
          ? t(
              "Try again without hints or undo for ★★★.",
              "Repite sin pistas ni deshacer para lograr ★★★.",
            )
          : t("Perfect · ", "Perfecto · ") +
            r.log.length +
            t(" pieces", " piezas")
        : r.level
          ? t(
              "Check which lines share a gap before placing.",
              "Busca huecos compartidos antes de colocar.",
            )
          : t(
              "Keep space for a 3 × 3 piece.",
              "Deja sitio para una pieza de 3 × 3.",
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
    if (done && r.won && r.level < daily - 1)
      add("bpNext", t("Next window", "Siguiente vitral"), () =>
        leave({ level: r.level + 1 }),
      );
    add("bpHome", t("Game menu", "Menú del juego"), () => {
      if (done) leave({ level: variant ? current : r.level, menu: true });
      else if (variant) returnToGame(parent);
      else {
        resume();
        open();
      }
    });
    if (done) {
      if (!variant)
        restart.onclick = () =>
          leave({ level: r.level, seed: r.level === daily ? day() : r.seed });
      if (parent.querySelector("#bpNext")) restart.classList.remove("primary");
      if (!r.level && !variant)
        add("bpNew", t("New draw", "Otro reparto"), () =>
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
        if (r.active)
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
      if (!enabled() || pointer !== undefined) return;
      if (input.tap("secondary"))
        choose(
          [1, 2, 3].map((d) => (r.slot + d) % 3).find((i) => r.rack[i] >= 0)!,
        );
      if (input.tap("use")) hint();
      for (const a of ["left", "right", "up", "down", "gas", "brake"])
        if (input.tap(a)) {
          r.key(a === "gas" ? "up" : a === "brake" ? "down" : a);
          show = true;
          message = "";
          paint();
        }
      if (input.tap("boost") || input.tap("ok")) play();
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
      scope.abort();
      modal?.remove();
      root.remove();
    },
    snapshot: () => ({ ...r.snapshot(), active: r.active, over: r.over }),
    recordKey: () => (r.level ? "glassBest" + r.level : "best"),
    canChallenge: () => !r.level,
    replay: () => ({ seed: r.seed, level: 1 }),
    panel,
    resultSound: fx.result,
  };
}
