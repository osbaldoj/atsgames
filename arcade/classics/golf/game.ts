import type { Game, GameContext } from "../../kit/core";
import { ensureInteractiveStyle } from "../../kit/game-style";
import { finishPlan, takeCards } from "../card-assist";
import {
  classic,
  course,
  daily,
  dayNumber,
  deal,
  draw,
  face,
  greens,
  label,
  legal,
  remaining,
  rules,
  stars,
  targets,
} from "./model";
import {
  session,
  bestKey,
  initialSlot,
  keyFor,
  restore,
  type Resume,
  type Run,
} from "./session";
import { navigation } from "./menu";
import { landscape } from "./scenery";
import { effects } from "./fx";

// The shell mounts a new game after a result. Consume a navigation request once.
let pending: { slot: number; menu?: boolean; data?: Resume } | undefined;
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, t, input, saved, variant } = ctx;
  const launch = variant ? undefined : pending;
  pending = undefined;
  const root = document.createElement("section");
  root.className = "golf";
  hud.replaceChildren(root);
  await ensureInteractiveStyle("card-run", root);
  root.classList.add("tabletop");

  root.innerHTML =
    landscape() +
    `
 <button id="g-menu">☰ &nbsp;${t("Menu", "Menú")}</button>
 <aside class="g-score" aria-hidden="true"></aside>
 <div class="g-play">
 <div class="readout"><div><span id="g-region"></span><b id="g-level"></b></div><div><strong id="g-cards"></strong><small></small></div></div>
 <div class="g-goals"><span id="g-par"></span><span id="g-chain"></span></div>
 <div class="surface"><div class="cards run"></div></div>
 <div class="g-info"><span role="status" id="g-status"></span><button id="g-skip" aria-label="${t("Skip guide", "Omitir guía")}">×</button></div>
 <div class="g-actions">
 <button id="undo" aria-label="${t("Undo", "Deshacer")}" title="${t("Undo", "Deshacer")}">↶</button>
 <button id="redo" aria-label="${t("Redo", "Rehacer")}" title="${t("Redo", "Rehacer")}">↷</button>
 <button id="g-hint">${t("Hint", "Pista")}</button><button id="finish-cards" hidden>${t("Finish", "Terminar")}</button>
 <button id="rules">${t("Rules", "Reglas")}</button></div>
 <div class="g-burst" aria-hidden="true"></div></div>`;
  const get = <T extends HTMLElement = HTMLElement>(s: string) =>
    root.querySelector<T>(s)!;
  const button = (s: string) => get<HTMLButtonElement>(s);
  const field = get(".surface"),
    cards = get(".cards"),
    status = get("#g-status"),
    undo = button("#undo"),
    redo = button("#redo"),
    skip = button("#g-skip"),
    finish = button("#finish-cards"),
    hint = button("#g-hint");
  const fx = effects(ctx, root),
    nav = navigation(ctx, root, open, () => {
      guide = true;
      guideStart = run.table.steps;
      paint();
    });
  let run: Run,
    guideStart = 0,
    guide = false,
    paused = false,
    ended = false,
    settling = false,
    auto = false,
    delay = 0,
    plan: number[][] = [],
    storageOk = true;
  const busy = () =>
    paused || ended || settling || auto || nav.menu.open || hud.inert;
  const card = (i: number) =>
    root.querySelector<HTMLButtonElement>('button[data-move="' + i + '"]');
  const focus = (el: HTMLElement | null) => el?.focus({ preventScroll: true });
  const key = () => keyFor(run.deal.slot, variant);
  function persist() {
    storageOk = run.save(key());
    if (!storageOk)
      status.textContent = t("Unable to save locally", "No se pudo guardar");
  }
  function open(slot: number, fresh = false, override?: Resume) {
    const day = dayNumber(),
      seed = fresh
        ? Date.now() >>> 0
        : slot === classic && !variant && saved.golfReplaySeed
          ? saved.golfReplaySeed
          : ctx.seed;
    const data = override ?? (fresh ? null : restore(keyFor(slot, variant)));
    run = session(deal(slot, seed, day), t, !!variant, data, day);
    if (!variant) {
      if (saved.golfSlot !== slot) ctx.save({ golfSlot: slot });
      if (slot === classic && saved.golfReplaySeed !== run.deal.seed)
        ctx.save({ golfReplaySeed: run.deal.seed });
    }
    guideStart = 0;
    guide = !saved.golfTaught && !run.table.steps;
    auto = settling = ended = false;
    plan = [];
    delay = 0;
    root.dataset.green = String(run.deal.green);
    root.dataset.rows = String(run.deal.rows);
    if (fresh || override) persist();
    paint();
  }
  function teachDone() {
    guide = false;
    if (!saved.golfTaught) ctx.save({ golfTaught: 1 });
  }
  function instruction() {
    const s = run.table,
      options = legal(s);
    if (s.end) return s.end;
    if (!options.length)
      return t("No match. Draw a card.", "Sin jugada. Roba una carta.");
    if (guide) {
      const example = face(s.piles[options[0]].at(-1)!);
      if (!s.steps || s.combo === 0)
        return (
          t("Clear the table. Play ", "Vacía la mesa. Juega ") +
          example +
          t(" on ", " sobre ") +
          face(s.top) +
          "."
        );
      if (s.combo === 1)
        return (
          t("Keep going. Play ", "Sigue la racha. Juega ") + targets(s, t) + "."
        );
      if (s.combo >= 2)
        return t(
          "Before you choose, look behind each card.",
          "Antes de elegir, mira qué carta vas a destapar.",
        );
    }
    return (
      rules.hint(s, t) +
      (s.combo > 1 ? t(" · Streak ×", " · Racha ×") + s.combo : "")
    );
  }
  function paint(message = "") {
    const s = run.table,
      d = run.deal;
    const selected = (document.activeElement as HTMLElement)?.dataset?.move;
    const left = remaining(s),
      spent = d.limit - s.stock.length;
    const tasks =
      d.slot > 0
        ? [
            [
              t("Clear the table", "Vacía la mesa"),
              d.rows * draw - left + " / " + d.rows * draw,
              !left,
            ],
            [
              t("Stay within par", "No superes el par"),
              spent + " / " + d.par,
              spent <= d.par,
            ],
            [
              t("Build a streak", "Encadena cartas"),
              s.longest + " / " + d.chain,
              s.longest >= d.chain,
            ],
          ]
        : [
            [
              t("Cards cleared", "Cartas retiradas"),
              d.rows * draw - left,
              !left,
            ],
            [
              t("Draws left", "Robos restantes"),
              s.stock.length,
              !!s.stock.length,
            ],
            [t("Streak", "Racha"), s.combo, s.combo >= 3],
          ];
    get(".g-score").innerHTML =
      "<h3>" +
      t("Scorecard", "Tarjeta de juego") +
      "</h3>" +
      tasks
        .map(
          ([title, n, ok]) =>
            "<p>" + title + "<b>" + (ok ? "✓ " : "") + n + "</b></p>",
        )
        .join("") +
      "<small>" +
      t(
        "1–7   Play column<br>8   Draw a card<br>Z / Y   Undo / Redo",
        "1–7   Jugar columna<br>8   Robar carta<br>Z / Y   Deshacer / Rehacer",
      ) +
      "</small>";

    get("#g-level").textContent = label(d.slot, t);
    get("#g-region").textContent =
      d.slot > 0
        ? t(greens[d.green].name[0], greens[d.green].name[1])
        : t("Golf Solitaire", "Solitario Golf");
    get("#g-cards").textContent = remaining(s) + t(" left", " por jugar");
    get(".readout small").textContent = t("Moves ", "Jugadas ") + s.steps;

    get("#g-par").textContent =
      d.slot > 0
        ? t("Draws ", "Robos ") + spent + " · Par " + d.par
        : t("Draws left ", "Robos restantes ") + s.stock.length;
    get("#g-chain").textContent =
      (d.slot > 0 && s.longest >= d.chain ? "★ " : "") +
      t("Best streak ", "Mejor racha ") +
      s.longest +
      (d.slot > 0 ? "/" + d.chain : "");
    cards.innerHTML = rules.view(s, t);
    const options = legal(s);
    for (const i of options) {
      const b = card(i)!;
      b.classList.add("playable");
      b.setAttribute("aria-description", t("Playable", "Se puede jugar"));
    }
    if (!options.length && !s.end) card(draw)?.classList.add("g-draw");
    if (!auto)
      plan = remaining(s) <= draw || d.slot <= 0 ? finishPlan(rules, s) : [];
    const locked = !!s.end || auto;
    root.classList.toggle("g-last", s.stock.length <= 3);
    undo.disabled = !s.steps || locked;
    redo.disabled = !run.canRedo || locked;
    finish.hidden = !plan.length || !!s.end;
    finish.disabled = locked;
    hint.hidden = !finish.hidden;
    hint.disabled = locked;
    button("#rules").disabled = button("#g-menu").disabled = locked;
    skip.hidden = !guide || locked;
    status.textContent = !storageOk
      ? t("Unable to save locally", "No se pudo guardar")
      : message || instruction();
    if (selected !== undefined)
      focus(card(+selected) ?? card(options[0] ?? draw));
  }
  function result() {
    if (ended) return;
    const s = run.table,
      d = run.deal,
      n = stars(s, d);
    ended = true;
    auto = settling = false;
    if (!variant && d.slot === classic) ctx.save({ golfReplaySeed: 0 });
    if (n > 0) {
      const id = bestKey(d.slot);
      if ((saved[id] || 0) < n) ctx.save({ [id]: n });
    }
    const details =
      label(d.slot, t) +
      " · " +
      (s.lost
        ? remaining(s) +
          (remaining(s) === 1
            ? t(" card left", " carta pendiente")
            : t(" cards left", " cartas pendientes"))
        : (n ? "★".repeat(n) + "☆".repeat(3 - n) + " · " : "") +
          t("Streak ", "Racha ") +
          s.longest);
    ctx.finish(s.lost ? 0 : 1000 - s.steps, details, !s.lost);
  }
  function play(i: number, automatic = false) {
    if (!automatic && busy()) return;
    const animation = !ctx.reducedMotion
      ? takeCards(field, [[i, 8]])
      : undefined;
    if (!run.play(i)) {
      const s = run.table;
      status.textContent = legal(s).length
        ? face(s.top) + t(" needs ", " pide ") + targets(s, t)
        : instruction();
      const b = card(i);
      if (b) fx.flash(b, true);
      fx.sound("bad");
      return;
    }
    const s = run.table;
    if (
      guide &&
      (s.steps - guideStart >= 5 || (i === draw && s.steps - guideStart > 1))
    )
      teachDone();
    paint();
    persist();
    animation?.(automatic ? 136 : 205);
    fx.sound(i === draw ? "draw" : "card", s.combo);
    if (i !== draw && (s.combo >= 3 || !s.piles[i].length)) {
      fx.flash(get("#g-chain"));
      fx.burst();
    }
    if (s.end) {
      settling = true;
      delay = ctx.reducedMotion ? 0.02 : 0.39;
    }
  }
  function history(forward = false) {
    if (busy() || !(forward ? run.redo() : run.undo())) return;
    paint();
    persist();
    fx.sound("undo");
  }
  function advice() {
    const s = run.table,
      a = legal(s);
    if (!a.length) {
      fx.flash(card(draw)!);
      status.textContent = instruction();
      return;
    }
    // Prefer a move that exposes another connection without drawing.
    let best = a[0],
      value = -1;
    for (const i of a) {
      const test = structuredClone(s);
      rules.play(test, i, t);
      const count = legal(test).length;
      if (count > value) {
        best = i;
        value = count;
      }
    }
    const b = card(best)!;
    cards.querySelector(".g-suggest")?.classList.remove("g-suggest");
    b.classList.add("g-suggest");
    fx.flash(b);
    fx.sound("hint");
    status.textContent =
      face(s.piles[best].at(-1)!) +
      (value
        ? t(" leaves ", " deja ") + value + t(" to play", " para seguir")
        : t(" fits here", " encaja aquí"));
  }
  root.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (!el || busy() || nav.menu.contains(el)) return;
    if (el.dataset.move !== undefined) return play(+el.dataset.move);
    switch (el.id) {
      case "g-menu":
        nav.open(run);
        break;
      case "rules":
        nav.open(run, true);
        break;
      case "g-skip":
        teachDone();
        paint();
        break;
      case "undo":
        history();
        break;
      case "redo":
        history(true);
        break;
      case "g-hint":
        advice();
        break;
      case "finish-cards":
        if (plan.length) {
          auto = true;
          delay = 0;
          paint();
        }
        break;
    }
  };
  function navigate(dir: number) {
    const nodes = Array.from(
      (nav.menu.open ? nav.menu : root).querySelectorAll<HTMLButtonElement>(
        nav.menu.open ? "button" : "button[data-move]",
      ),
    ).filter((b) => !b.disabled && b.offsetWidth);
    const at = nodes.indexOf(document.activeElement as HTMLButtonElement);
    nodes[at < 0 ? 0 : (at + dir + nodes.length) % nodes.length]?.focus();
  }
  function press(e: KeyboardEvent) {
    if (busy() || e.altKey) return;
    const k = e.key.toLowerCase(),
      mod = e.ctrlKey || e.metaKey;
    let action: (() => void) | undefined;
    if (k === "z" || k === "y") action = () => history(k === "y" || e.shiftKey);
    else if (!mod) {
      if (/^[1-8]$/.test(k)) action = () => play(+k - 1);
      if (k.startsWith("arrow"))
        action = () => navigate(k === "arrowleft" || k === "arrowup" ? -1 : 1);
      if (k === "enter" || k === " ")
        action = () => {
          const el = document.activeElement;
          if (el instanceof HTMLButtonElement) el.click();
          else navigate(1);
        };
    }
    if (action) {
      e.stopPropagation();
      e.preventDefault();
      if (!e.repeat) action();
    }
  }
  window.addEventListener("keydown", press, true);
  function go(slot: number, data?: Resume, menu = false) {
    pending = { slot, data, menu };
    ctx.openGameMenu?.();
  }
  return {
    start() {
      open(
        launch?.slot ?? initialSlot(ctx),
        !!ctx.restart && !launch,
        launch?.data,
      );
      if (launch?.menu) nav.open(run);
    },
    resize() {},
    draw() {},
    update(dt) {
      if (paused || ended) return;
      if (settling || auto) {
        delay -= dt;
        if (delay > 0) return;
        if (settling) {
          result();
          return;
        }
        const tap = plan.shift();
        if (tap) {
          play(tap[0], true);
          if (!settling) delay = 0.18;
        } else {
          auto = false;
          paint();
        }
        return;
      }
      if (input.method !== "pad") return;
      if (input.tap("right") || input.tap("down")) navigate(1);
      if (input.tap("left") || input.tap("up")) navigate(-1);
      if (input.tap("secondary")) history();
      if (input.tap("use") && !busy()) nav.open(run);
      if (input.tap("boost")) {
        const el = document.activeElement;
        if (el instanceof HTMLButtonElement) el.click();
        else navigate(1);
      }
    },
    back: nav.back,
    pause() {
      paused = true;
      if (nav.menu.open) nav.menu.close();
    },
    resume() {
      paused = false;
    },
    destroy() {
      window.removeEventListener("keydown", press, true);
      nav.menu.close();
      root.remove();
    },
    panel(panel, kind, resume) {
      const restart = panel.querySelector<HTMLButtonElement>("#restart")!,
        section = panel.querySelector("section")!;
      section.classList.add("g-panel");
      const d = run.deal,
        s = run.table;
      const add = (id: string, caption: string, action: () => void) => {
        const b = document.createElement("button");
        b.id = id;
        b.textContent = caption;
        b.onclick = action;
        restart.before(b);
        return b;
      };
      if (kind === "paused" && settling) {
        restart.textContent = t("See result", "Ver resultado");
        restart.onclick = resume;
        return;
      }
      if (kind === "paused") {
        section.querySelector("p")!.textContent =
          label(d.slot, t) +
          " · " +
          remaining(s) +
          t(" cards left", " cartas pendientes") +
          " · " +
          s.stock.length +
          t(" draws", " robos");
      } else {
        section.querySelector("h2")!.textContent = s.lost
          ? t("Out of moves", "Sin jugadas")
          : d.slot > 0
            ? t("Hole cleared!", "¡Hoyo superado!")
            : t("Table cleared!", "¡Mesa despejada!");
        if (s.lost && !variant) {
          section.querySelector("p")!.textContent =
            label(d.slot, t) +
            " · " +
            t("Deck empty. Cleared ", "Mazo agotado. Retiraste ") +
            (d.rows * draw - remaining(s)) +
            " / " +
            d.rows * draw +
            t(" cards.", " cartas.");
        }
        if (d.slot > 0 && !s.lost) {
          const score = document.createElement("div");
          score.className = "g-summary";
          score.textContent =
            t("Draws ", "Robos ") +
            (d.limit - s.stock.length) +
            "/" +
            d.par +
            t(" · Best streak ", " · Mejor racha ") +
            s.longest +
            "/" +
            d.chain;
          section.querySelector("p")!.after(score);
        }
        if (!variant) {
          const rewind = s.lost && run.recovery();
          let primary: HTMLButtonElement | undefined;
          if (rewind)
            primary = add(
              "g-rewind",
              t("Revisit last choice", "Volver a la última decisión"),
              () => go(d.slot, rewind),
            );
          if (!s.lost && course[d.slot] && d.slot > 0)
            primary = add("g-next", t("Next hole", "Siguiente hoyo"), () =>
              go(d.slot + 1),
            );
          if (!d.slot)
            add("g-another", t("New deal", "Nuevo reparto"), () =>
              go(classic, { seed: Date.now() >>> 0, log: [] }),
            );
          if (primary) {
            primary.className = "primary";
            restart.classList.remove("primary");
          }
        }
      }
      add("g-home", t("Main menu", "Menú principal"), () => {
        if (kind === "paused" && !variant) {
          resume();
          auto = false;
          paint();
          nav.open(run);
        } else
          go(
            variant ? initialSlot({ ...ctx, variant: undefined }) : d.slot,
            undefined,
            true,
          );
      });
      restart.textContent = t("Retry this deal", "Reintentar reparto");
      if (!variant)
        restart.onclick = () => {
          if (kind === "paused" && s.steps && !restart.dataset.sure) {
            restart.dataset.sure = "1";
            restart.textContent = t("Confirm restart", "Confirmar reinicio");
            return;
          }
          go(d.slot, { seed: d.seed, log: [] });
        };
    },
    canChallenge: () => run.deal.slot === classic,
    recordKey: () =>
      run.deal.slot > 0
        ? "golfBest" + run.deal.slot
        : run.deal.slot === daily
          ? "golfDailyBest"
          : "best",
    replay: () => ({ seed: run.deal.seed, level: 1 }),
    snapshot: () => run.table,
  };
}
