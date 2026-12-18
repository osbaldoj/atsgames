import { validMix, originalMask } from "./pieces";
import { mixName, bindPicker, pickerHTML } from "./picker";
import { mappings } from "../kit/input";
import type { Game, GameContext } from "../kit/core";
import { ensureInteractiveStyle } from "../kit/game-style";
import { adaptLegacyPause, clearChallengeRoute } from "../kit/pause";
import { turns, width } from "./district";
import { Play, restore } from "./run";
import { daily, day, room, districts, stageSeed } from "./district";
import { mount, name, mapHTML } from "./ui";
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
    "falling-blocks",
    grid,
    () => getComputedStyle(root).getPropertyValue("--sky-ready").trim() === "2",
  );
  const intent = variant ? undefined : next;
  next = undefined;
  const current =
    Number.isInteger(saved.skyLevel) &&
    saved.skyLevel >= 0 &&
    saved.skyLevel <= daily
      ? saved.skyLevel
      : 1;
  const scope = new AbortController(),
    opts = { signal: scope.signal };
  let mix = !variant && validMix(saved.skyMix) ? saved.skyMix : originalMask;
  // Each mix owns its board. Preserve the original classic and invitation keys.
  const key = (n: number) =>
    "ats.sky.2." +
    (variant
      ? variant + "." + (ctx.dailyDay ?? ctx.seed)
      : !n && mix !== originalMask
        ? "mix." + mix
        : n);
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
    sx = 0,
    sy = 0,
    dragged = false;
  const title = () =>
    held
      ? t("Guide", "Guía")
      : variant === "daily"
        ? "ATS Daily"
        : variant
          ? t("Duel", "Duelo")
          : r.level
            ? name(r.level, t)
            : mixName(r.mix, t);
  const save = () => {
    if (held || finished) return;
    try {
      if (r.over) localStorage.removeItem(key(r.level));
      else localStorage.setItem(key(r.level), JSON.stringify(r.snapshot()));
    } catch {}
    if (
      !variant &&
      r.level &&
      saved["skyOpen" + r.level] !== +(!r.over && r.active)
    )
      ctx.save({ ["skyOpen" + r.level]: +(!r.over && r.active) });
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
        !saved.skyTaught &&
        !r.helped &&
        !r.undone &&
        !!r.suggestion);
    paint();
  }
  function load(n: number, force?: number) {
    const seed = force ?? (n ? stageSeed(n) : ctx.seed);
    let raw = null;
    if (force === undefined)
      try {
        raw = localStorage.getItem(key(n));
      } catch {}
    r = restore(raw, n, seed, t, !!variant, mix);
    if (r.falling) r.wait = -0.42;
    if (!variant && saved.skyLevel !== n) ctx.save({ skyLevel: n });
    resetUI();
    if (force !== undefined) save();
  }

  const controlHint = () =>
    input.method === "pad"
      ? t(
          "D-pad moves · X turns · A drops",
          "Cruceta mueve · X gira · A suelta",
        )
      : input.method === "keyboard"
        ? t(
            "← → Move · ↑ Turn · Space drops",
            "← → Mover · ↑ Girar · Espacio suelta",
          )
        : t(
            "Drag to move · Tap to turn · Swipe ↓ to drop",
            "Arrastra · Toca para girar · Desliza ↓ para soltar",
          );
  function aligned() {
    const m = r.suggestion;
    return (
      !!m &&
      r.x === m.x &&
      r.piece.every(([x, y]) =>
        turns[m.id][m.angle].some(([a, b]) => a === x && b === y),
      )
    );
  }
  function paint() {
    let tip = message || controlHint();
    if (!message && r.mission)
      tip =
        t("Clear all rows · Pieces ", "Completa las filas · Piezas ") +
        r.remaining;
    if (!message && variant === "daily")
      tip =
        t("Score ", "Consigue ") + ctx.dailyTarget + t(" points", " puntos");
    if (guide || assist) {
      const m = r.suggestion;
      if (!m)
        tip = t("Undo to recover the route", "Deshaz para recuperar la ruta");
      else if (aligned())
        tip = t(
          "Drop into the gold outline · ⇊",
          "Suelta en el contorno dorado · ⇊",
        );
      else if (r.x !== m.x)
        tip =
          (r.x > m.x ? "← " : "→ ") +
          Math.abs(r.x - m.x) +
          t(" · Move to the gold outline", " · Mueve al contorno dorado");
      else tip = t("Turn ↻ to fit the gap", "Gira ↻ para encajar");
    }
    ui.paint(r, title(), guide, tip, saved[r.record] || 0, assist);
  }
  const grace = () => {
    if (r.falling) r.wait = -0.42;
  };
  const close = () => {
    grace();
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
    el.className = "fb-dialog";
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
      nav(
        el,
        ["ArrowUp", "ArrowLeft"].includes(e.code) ? -1 : 1,
        ["ArrowUp", "ArrowDown"].includes(e.code),
      );
    };
    input.reset();
    pointer = undefined;
    if (!paused && !finished) ctx.round?.("pause");
    el.showModal();
    (
      el.querySelector<HTMLButtonElement>("#fbContinue,#fbCancel") ??
      el.querySelector("button")
    )?.focus();
    return el;
  }
  function nav(el: HTMLElement, d: number, vertical = false) {
    const all = Array.from(
      el.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
    );
    const index = all.indexOf(document.activeElement as HTMLButtonElement);
    const current = all[index];
    if (vertical && current && el.querySelector(".fb-picker")) {
      const center = (button: HTMLButtonElement) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return { x: x + width / 2, y: y + height / 2 };
      };
      const origin = center(current);
      let closest: HTMLButtonElement | undefined,
        best = Infinity;
      for (const b of all) {
        const p = center(b),
          dy = d * (p.y - origin.y);
        const cost = dy + Math.abs(p.x - origin.x);
        if (dy > current.offsetHeight / 2 && cost < best) {
          closest = b;
          best = cost;
        }
      }
      if (closest) {
        closest.focus();
        return;
      }
    }
    all[(index + d + all.length) % all.length]?.focus();
  }
  function ask(parent: HTMLElement, text: string, action: () => void) {
    const d = dialog(
      `<h2>${text}</h2><footer><button id="fbCancel">${t("Cancel", "Cancelar")}</button><button id="fbAccept" class="fb-primary">${t("Confirm", "Confirmar")}</button></footer>`,
      text,
      parent,
    );
    d.querySelector<HTMLButtonElement>("#fbCancel")!.onclick = close;
    d.querySelector<HTMLButtonElement>("#fbAccept")!.onclick = () => {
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
  function choosePieces(group: number) {
    const el = dialog(pickerHTML(t), t("Classic pieces", "Piezas del clásico"));
    const back = () => {
      open(group);
      get("#fbPieces").focus();
    };
    el.oncancel = (e) => {
      e.preventDefault();
      back();
    };
    bindPicker(
      el,
      mix,
      t,
      back,
      (selection) => {
        fx.pick();
        if (r.level || selection !== mix) {
          save();
          mix = selection;
          ctx.save({ skyMix: mix });
          ctx.round?.("reset");
          load(0);
          save();
        }
        close();
      },
      () => fx.move(false),
    );
  }
  function open(group?: number) {
    if (variant) {
      const d = dialog(
        `<h2>${title()} · ${r.score}</h2><p>${controlHint()}</p>
 <button id="fbContinue" class="fb-primary">${t("Continue", "Continuar")}</button>
 <button id="fbLeave">${t("Leave challenge", "Salir del reto")}</button>`,
        title(),
      );
      d.querySelector<HTMLButtonElement>("#fbContinue")!.onclick = close;
      d.querySelector<HTMLButtonElement>("#fbLeave")!.onclick = () =>
        returnToGame(root);

      return;
    }
    restoreHeld();
    const z = group ?? room(r.level);
    const el = dialog(
      mapHTML(z, mix, r, saved, t),
      t("Districts", "Distritos"),
    );
    el.onclick = (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (!b) return;
      if (b.id === "fbPieces") {
        choosePieces(z);
        return;
      }
      if (b.dataset.dir) {
        const dir = Number(b.dataset.dir);
        open((z + dir + districts.length) % districts.length);
        modal
          ?.querySelector<HTMLButtonElement>('[data-dir="' + dir + '"]')
          ?.focus();
        return;
      }
      if (b.id === "fbTeach") {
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
      ctx.save({ skyTaught: 1 });
      guide = false;
      message = "";
      paint();
      return;
    }
    const text = r.level
      ? t(
          "Fill every gap before the set runs out. Each new piece waits for your first move. Undo limits you to two stars and hints to one.",
          "Llena los huecos antes de agotar la serie. Cada pieza espera tu primer movimiento. Deshacer limita a dos estrellas y las pistas a una.",
        )
      : t(
          "Complete rows to clear them. Keep below the top. Each landing earns five points plus 100 times the number of simultaneous rows squared.",
          "Completa filas sin tocar el techo. Cada pieza suma cinco puntos más 100 por el cuadrado de las filas que cierres a la vez.",
        );
    const d = dialog(
      `<h2>${title()}</h2><p>${text}</p><p>${controlHint()}</p><button class="fb-primary" id="fbContinue">${t("Continue", "Continuar")}</button>`,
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
        if (saved.skyDay !== r.seed && r.seed === day())
          ctx.save({
            skyDay: r.seed,
            skyStreak: saved.skyDay === r.seed - 1 ? saved.skyStreak + 1 : 1,
          });
      } else {
        ctx.save({
          ["skyStars" + n]: Math.max(saved["skyStars" + n] || 0, r.grade),
          skyLevel: n + 1 < daily && !saved["skyStars" + (n + 1)] ? n + 1 : n,
          skyTaught: 1,
        });
      }
    }
    const detail = r.won
      ? title() +
        " · " +
        "★".repeat(r.grade) +
        "☆".repeat(3 - r.grade) +
        (n === daily ? t(" · Streak ", " · Racha ") + saved.skyStreak : "")
      : n
        ? t("Set incomplete · Rows ", "Serie incompleta · Filas ") +
          r.lines +
          "/" +
          r.mission!.target
        : (r.custom ? title() + " · " : "") +
          t("Skyline reached · Rows ", "Llegaste al techo · Filas ") +
          r.lines;
    ctx.finish(r.score, detail, r.won);
  }
  function enabled() {
    return !paused && !finished && !modal && !r.over && input.playing;
  }
  function changed() {
    const hit = r.impact;
    if (hit) {
      r.impact = undefined;
      assist = false;
      pointer = undefined;
      message =
        hit.rows.length && r.chain >= 2 && !r.level
          ? t("Chain ×", "Racha ×") + r.chain + " · +" + hit.points
          : hit.rows.length
            ? t("Rows +", "Filas +") + hit.rows.length + " · +" + hit.points
            : !r.level && r.grid.cells.slice(0, width * 4).some(Boolean)
              ? t("Watch the ceiling!", "¡Cuidado con el techo!")
              : "";
      if (r.over) finishIn = ctx.reducedMotion ? 0.18 : 0.61;
      fx.set(hit.rows.length);
    }
    if (!r.over) save();
    paint();
    if (hit) ui.impact(hit);
  }
  function act(a: string) {
    if (!enabled()) return;
    if ((guide || assist) && (a === "boost" || a === "down") && !aligned()) {
      fx.no();
      paint();
      return;
    }
    if (guide || assist) {
      if (a === "down") a = "boost";
      if (a === "boost" && r.suggestion) r.angle = r.suggestion.angle;
    }
    const x = r.x,
      angle = r.angle;
    message = "";
    r.key(a);
    if (!r.impact) {
      if (a !== "down" && x === r.x && angle === r.angle) fx.no();
      else fx.move(a === "up");
    }
    changed();
  }
  function hint() {
    if (!r.level || guide || !enabled()) return;
    assist = !assist;
    if (assist) {
      r.helped = true;
      fx.pick();
      r.y = 0;
      r.wait = 0;
    }
    save();
    paint();
  }
  function cancel() {
    pointer = undefined;
    dragged = false;
  }
  grid.addEventListener(
    "pointerdown",
    (e) => {
      if (!enabled() || pointer !== undefined || e.button !== 0) return;
      pointer = e.pointerId;
      grid.setPointerCapture(pointer);
      sx = e.clientX;
      sy = e.clientY;
      dragged = false;
    },
    opts,
  );
  grid.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== pointer || !enabled()) return;
      const size = grid.clientWidth / width;
      const delta = Math.trunc((e.clientX - sx) / size);
      if (!delta) return;
      dragged = true;
      for (let j = 0; j < Math.min(Math.abs(delta), width); j++)
        act(delta > 0 ? "right" : "left");
      sx += delta * size;
    },
    opts,
  );
  grid.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerId !== pointer || !enabled()) return;
      pointer = undefined;
      const dy = e.clientY - sy;
      if (dy > Math.max(40, grid.clientHeight * 0.12)) act("boost");
      else if (!dragged && Math.abs(dy) < 18) act("up");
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
      if (b.id === "fbUndo" && r.log.length && !guide) {
        r = r.undo();
        assist = false;
        message = "";
        fx.pick();
        save();
        paint();
      }
      if (b.id === "fbMenu") open();
      if (b.id === "fbHelp") help();
      if (b.id === "fbHint") hint();
      if (b.dataset.act && !e.detail) act(b.dataset.act);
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
    secondary: "up",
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
  window.addEventListener(
    "pointerdown",
    (e) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>(
        "[data-act]",
      );
      if (target && root.contains(target)) consume(target.dataset.act!);
    },
    opts,
  );
  const panel: NonNullable<Game["panel"]> = (parent, kind, resume) => {
    const restart = parent.querySelector<HTMLButtonElement>("#restart");
    if (!restart || parent.querySelector("#fbHome")) return;
    const done = kind === "end";
    const card = parent.querySelector("section")!;
    card.classList.add("fb-card");
    if (done) {
      const note = document.createElement("small");
      note.className = "fb-advice";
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
              "Check the next piece before you drop.",
              "Mira la siguiente pieza antes de soltar.",
            )
          : t("Build low on both sides.", "Mantén bajos los dos lados.");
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
      add("fbNext", t("Next stage", "Siguiente nivel"), () =>
        leave({ level: r.level + 1 }),
      );
    add("fbHome", t("Game menu", "Menú del juego"), () => {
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
      if (parent.querySelector("#fbNext")) restart.classList.remove("primary");
      if (!r.level && !variant)
        add("fbNew", t("New game", "Otra partida"), () =>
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
        const y = Number(input.tap("down")) - Number(input.tap("up"));
        const x = Number(input.tap("right")) - Number(input.tap("left"));
        if (x || y) nav(modal, y || x, !!y);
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
      if (r.over) return;
      if (guide || assist) return;
      const x = r.x,
        y = r.y;
      r.step(
        dt,
        +input.down("right") - +input.down("left"),
        +(input.down("down") || input.down("brake")),
      );
      if (x !== r.x || y !== r.y || r.impact) changed();
    },
    draw() {},
    resize() {
      if (pointer !== undefined) cancel();
    },
    back() {
      if (modal) {
        const back = modal.querySelector<HTMLButtonElement>("#fbMixBack");
        if (back) back.click();
        else close();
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
      grace();
      paint();
    },
    destroy() {
      if (!r.over) save();
      scope.abort();
      modal?.remove();
      root.remove();
    },
    snapshot: () => ({ ...r.snapshot(), active: r.active, over: r.over }),
    recordKey: () => r.record,
    canChallenge: () => !r.level && !r.custom,
    replay: () => ({ seed: r.seed, level: 1 }),
    panel,
    resultSound: fx.result,
  };
}
