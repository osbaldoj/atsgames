import { cardDrag } from "./card-drag";
import { finishPlan, takeCards, type CardAssist } from "./card-assist";
import type { GameContext, Game, Copy } from "../kit/core";
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}
export function shuffle<T>(items: T[], rand: () => number) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
export type State = {
  pick: number;
  turn: number;
  steps: number;
  end?: string;
  tie?: boolean;
  lost?: boolean;
};
export const initial = (): State => ({ pick: -1, turn: 1, steps: 0 });
// Keep pre-game configuration through undo and reload, without counting a move.
export const SETUP = 2;
export type Rules<S extends State> = {
  init: (seed: number) => S;
  play: (s: S, i: number, t: Copy) => number; // negative rejects, zero changes selection, one commits, SETUP replaces initial state
  view: (s: S, t: Copy) => string;
  hint: (s: S, t: Copy) => string;
  help: [string, string];
  rejection?: (s: S, t: Copy) => string;
  cards?: CardAssist<S>;
  setLevel?: (level: number) => number;
  key?: (key: string) => number | undefined;
};
export const side = (turn: number, t: Copy) =>
  turn === 1 ? t("Ivory", "Marfil") : t("Onyx", "Ónix");
export const wins = (turn: number, t: Copy) =>
  side(turn, t) + t(" wins", " gana");
export const button = (
  i: number,
  content: string,
  cls = "",
  label = "",
  extra = "",
) =>
  `<button type="button" data-move="${i}" class="${cls}" ${label ? 'aria-label="' + label + '"' : ""} ${extra}>${content}</button>`;
export const grid = (n: number, body: string, cls = "") =>
  `<div class="cells ${cls}" data-size="${n}">${body}</div>`;
export const square = (i: number, n: number, height=n) =>
  String.fromCharCode(97 + (i % n)) + (height - Math.floor(i / n));
export const checker = (i: number, n: number) =>
  (Math.floor(i / n) + (i % n)) % 2 ? "dark" : "light";
export const token = (piece: number) =>
  piece
    ? `<span class="stone ${piece < 0 ? "onyx" : ""}">${Math.abs(piece) === 2 ? "◆" : ""}</span>`
    : "";
export const mark = (i: number, pick: number, targets: number[]) =>
  i === pick ? " chosen" : targets.includes(i) ? " target" : "";
export function tabletop<S extends State>(
  rules: Rules<S>,
  options: {
    slot?: number;
    fixedSeed?: boolean;
    feedback?: (s: S, move: number, outcome: number) => void;
    historyLimit?: number;
    painted?: (s: S, help: boolean) => void;
  } = {},
) {
  const historyLimit = options.historyLimit ?? 80;
  return async (ctx: GameContext): Promise<Game> => {
    const { hud, t, listing } = ctx,
      key =
        "ats.classic.1." +
        listing!.id +
        (ctx.variant ? "." + ctx.variant : "") +
        (options.slot ? "." + options.slot : "");
    let seed = ctx.seed,
      s = rules.init(seed),
      log: number[] = [],
      paused = false,
      help = false,
      finished = false;
    const undo: { len: number; state: S }[] = [];
    // Redo uses the exact inputs of committed moves, independent of transient selections.
    const redo: number[][] = [];
    let boundary = 0,
      previous = structuredClone(s);
    function execute(i: number) {
      const outcome = rules.play(s, i, t);
      if (outcome === SETUP) {
        log = [i];
        boundary = log.length;
        previous = structuredClone(s);
        undo.length = redo.length = 0;
        return outcome;
      }
      if (outcome >= 0) log.push(i);
      if (outcome > 0) {
        undo.push({ len: boundary, state: previous });
        if (undo.length > historyLimit) undo.shift();
        s.steps++;
        boundary = log.length;
        previous = structuredClone(s);
      }
      return outcome;
    }
    const reset = () => {
      log = [];
      boundary = 0;
      undo.length = redo.length = 0;
      seed = ctx.seed;
      s = rules.init(seed);
      previous = structuredClone(s);
    };
    try {
      if (ctx.restart) localStorage.removeItem(key);
      else {
        const data = JSON.parse(localStorage.getItem(key) || "null");
        if (
          data &&
          (!(ctx.variant || options.fixedSeed) || data.seed === ctx.seed) &&
          Number.isSafeInteger(data.seed) &&
          Array.isArray(data.log) &&
          data.log.length <= 8000
        ) {
          seed = data.seed;
          s = rules.init(seed);
          previous = structuredClone(s);
          for (const i of data.log) {
            if (
              !Number.isInteger(i) ||
              i < 0 ||
              i > 10000 ||
              execute(i) < 0 ||
              s.end
            )
              throw Error("Unusable replay");
          }
        }
      }
    } catch {
      reset();
    }
    if (ctx.fixedLevel !== undefined && rules.setLevel) {
      if ((s as S & { level?: number }).level !== ctx.fixedLevel) {
        reset();
        execute(rules.setLevel(ctx.fixedLevel));
      }
    }
    function save() {
      try {
        if (s.end || !boundary) localStorage.removeItem(key);
        else
          localStorage.setItem(
            key,
            JSON.stringify({ seed, log: log.slice(0, boundary) }),
          );
      } catch {}
    }
    hud.innerHTML = `<section class="tabletop ${listing!.id}"><div class="table-title">${listing!.title}</div>
 <div class="table-wrap"><div class="readout"><strong role="status" aria-live="polite"></strong><small></small></div>
 <div class="surface"></div><div class="table-bar"><div class="history-buttons">${[
   "undo",
   "redo",
 ]
   .map((action, i) => {
     const name = i ? t("Redo", "Rehacer") : t("Undo", "Deshacer");
     return `<button id="${action}" title="${name}" aria-label="${name}"><b aria-hidden="true">${i ? "↷" : "↶"}</b><span>${name}</span></button>`;
   })
   .join(
     "",
   )}</div>${rules.cards ? `<button id="finish-cards" hidden>${t("Finish", "Terminar")}</button>` : ""}<button id="rules">${t("Rules", "Reglas")}</button></div></div></section>`;
    const field = hud.querySelector<HTMLElement>(".surface")!,
      status = hud.querySelector("strong")!,
      count = hud.querySelector("small")!,
      undoButton = hud.querySelector<HTMLButtonElement>("#undo")!,
      redoButton = hud.querySelector<HTMLButtonElement>("#redo")!,
      rulesButton = hud.querySelector<HTMLButtonElement>("#rules")!;
    const finishButton = hud.querySelector<HTMLButtonElement>("#finish-cards");
    let plan: number[][] = [],
      automatic = false,
      delay = 0,
      victoryPending = false;
    let lastTap = -1,
      lastTime = 0;
    const buttons = () => [
      ...field.querySelectorAll<HTMLButtonElement>(
        "button[data-move]:not(:disabled)",
      ),
    ];
    function paint(invalid = false, selectionOnly = false) {
      const focus = (document.activeElement as HTMLElement)?.dataset?.move;
      if (selectionOnly && rules.cards) {
        field.querySelector(".chosen")?.classList.remove("chosen");
        field.querySelector(`[data-move="${s.pick}"]`)?.classList.add("chosen");
      } else
        field.innerHTML = help
          ? `<div class="rule-sheet"><h2>${listing!.title}</h2><p>${t(...rules.help)}</p>${rules.cards ? `<p>${t(...rules.cards.tips)}</p>` : ""}<p>${t("Use arrows and Enter, or tap. Undo with Ctrl/⌘ Z. Add Shift to redo. Open Pause to restart.", "Usa flechas e Intro o toca. Deshaz con Ctrl/⌘ Z. Añade Mayús para rehacer. Para reiniciar, abre Pausa.")}</p></div>`
          : rules.view(s, t);
      if (rules.cards && !help) {
        const legal = new Set(rules.cards.targets(s));
        for (const b of buttons()) {
          const i = Number(b.dataset.move);
          const valid = legal.has(i);
          b.classList.toggle("playable", valid);
          b.setAttribute("aria-pressed", String(i === s.pick));
          if (valid)
            b.setAttribute(
              "aria-description",
              t("Legal move", "Jugada válida"),
            );
          else b.removeAttribute("aria-description");
        }
      }
      if (ctx.fixedLevel !== undefined && rules.setLevel)
        for (const b of field.querySelectorAll<HTMLButtonElement>(
          ".levels button",
        ))
          b.disabled = true;
      status.textContent =
        s.end ||
        (invalid
          ? (rules.rejection?.(s, t) ?? t("Try another move", "Intenta otro movimiento"))
          : rules.hint(s, t));
      count.textContent = t("Moves ", "Jugadas ") + s.steps;
      redoButton.disabled = help || finished || automatic || !redo.length;
      undoButton.disabled = help || (!undo.length && boundary === log.length);
      if (finishButton) {
        if (!automatic && !help && !selectionOnly) plan = finishPlan(rules, s);
        finishButton.hidden = help || s.pick >= 0 || !plan.length || !!s.end;
        finishButton.disabled = automatic;
        undoButton.disabled ||= automatic;
        rulesButton.disabled = automatic;
      }
      rulesButton.textContent = help
        ? t("Back", "Volver")
        : t("Rules", "Reglas");
      options.painted?.(s, help);
      if (focus)
        field
          .querySelector<HTMLButtonElement>(`[data-move="${focus}"]`)
          ?.focus({ preventScroll: true });
    }
    function result() {
      victoryPending = false;
      ctx.finish(
        s.tie || s.lost ? 0 : Math.max(1, 1000 - s.steps),
        s.end!,
        !s.tie && !s.lost,
      );
    }
    function apply(i: number, fromPlan = false, dragged = false) {
      if (paused || help || finished || (automatic && !fromPlan)) return;
      const animate =
        rules.cards && !ctx.reducedMotion && !dragged
          ? takeCards(field, rules.cards.flights(s, i))
          : undefined;
      let outcome = execute(i);
      if (outcome < 0 && rules.cards && s.pick >= 0 && !fromPlan) {
        // Allow switching selection without requiring another tap to deselect.
        const next = structuredClone(previous);
        if (rules.play(next, i, t) === 0 && next.pick === i) {
          log.length = boundary;
          s = structuredClone(previous);
          outcome = execute(i);
        }
      }
      if (outcome < 0 && fromPlan) {
        automatic = false;
        plan = [];
      }
      if (outcome > 0) redo.length = 0;
      paint(outcome < 0, outcome <= 0);
      if (outcome > 0) {
        save();
        animate?.(automatic ? 135 : 175);
      }
      if (!fromPlan || outcome > 0) {
        if (options.feedback) options.feedback(s, i, outcome);
        else ctx.audio.tone(
          outcome < 0 ? 160 : outcome ? 560 : 395,
          outcome < 0 ? 108 : 330,
          0.095,
          0.105,
          "triangle",
        );
      }
      if (s.end) {
        finished = true;
        if (animate) {
          rulesButton.disabled =
            undoButton.disabled =
            redoButton.disabled =
              true;
          victoryPending = true;
          delay = 0.24;
        } else result();
      }
    }
    if (finishButton)
      finishButton.onclick = () => {
        if (
          paused ||
          help ||
          finished ||
          automatic ||
          !plan.length ||
          s.pick >= 0
        )
          return;
        automatic = true;
        delay = 0;
        finishButton.disabled =
          undoButton.disabled =
          redoButton.disabled =
          rulesButton.disabled =
            true;
      };
    function advance(dt: number) {
      if (paused || (!automatic && !victoryPending)) return;
      delay -= dt;
      if (delay > 0) return;
      if (victoryPending) {
        automatic = false;
        result();
        return;
      }
      const step = plan.shift();
      if (!step || finished) {
        automatic = false;
        return;
      }
      delay = ctx.reducedMotion
        ? 0
        : Math.min(0.19, Math.max(0.09, 3 / (plan.length + 1)));
      for (const tap of step) {
        apply(tap, true);
        if (!automatic || finished) break;
      }
    }
    const cancelDrag = rules.cards?.shortcut
      ? cardDrag(
          field,
          (i) => {
            if (automatic || finished || help || paused) return false;
            if (s.pick !== i) {
              const test = structuredClone(previous);
              if (rules.play(test, i, t) !== 0 || test.pick !== i) return false;
              if (s.pick >= 0) apply(s.pick);
              apply(i);
            }
            lastTap = -1;
            return s.pick === i;
          },
          (i) => apply(i, false, true),
        )
      : undefined;
    field.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-move]");
      if (!b || paused || automatic || finished) return;
      const tap = Number(b.dataset.move);
      const now = performance.now();
      const double = s.pick === tap && lastTap === tap && now - lastTime <= 420;
      const destination = double ? rules.cards?.shortcut?.(s) : undefined;
      apply(destination ?? tap);
      lastTap = s.pick === tap ? tap : -1;
      lastTime = now;
    };
    rulesButton.onclick = () => {
      lastTap = -1;
      help = !help;
      paint();
    };
    undoButton.onclick = () => {
      if (paused || finished || automatic || help) return;
      cancelDrag?.();
      lastTap = -1;
      if (log.length > boundary) s = structuredClone(previous);
      else {
        const entry = undo.pop();
        if (!entry) return;
        redo.push(log.slice(entry.len, boundary));
        boundary = entry.len;
        s = entry.state;
        previous = structuredClone(s);
      }
      log.length = boundary;
      save();
      paint();
    };
    redoButton.onclick = () => {
      if (paused || finished || automatic || help) return;
      const taps = redo.pop();
      if (!taps) return;
      cancelDrag?.();
      lastTap = -1;
      s = structuredClone(previous);
      log.length = boundary;
      for (const tap of taps) execute(tap);
      save();
      paint();
    };
    const keypress = (e: KeyboardEvent) => {
      if (
        !paused &&
        !finished &&
        !ctx.hud.inert &&
        !help &&
        !e.altKey &&
        (e.ctrlKey || e.metaKey) &&
        ["z", "y"].includes(e.key.toLowerCase())
      ) {
        e.stopPropagation();
        e.preventDefault();
        if (!e.repeat)
          (e.shiftKey || e.key.toLowerCase() === "y"
            ? redoButton
            : undoButton
          ).click();
        return;
      }
      if (
        paused ||
        finished ||
        ctx.hud.inert ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      )
        return;
      const current = document.activeElement as HTMLElement;
      if (e.key === "Enter" || e.key === " ") {
        if (current?.tagName === "BUTTON") {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat) current.click();
        }
        return;
      }
      if (help) return;
      const move = rules.key?.(e.key);
      if (move !== undefined) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) apply(move);
        return;
      }
      if (!e.key.startsWith("Arrow")) return;
      e.stopPropagation();
      e.preventDefault();
      const all = buttons(),
        rect = current.getBoundingClientRect(),
        x = rect.x + rect.width / 2,
        y = rect.y + rect.height / 2;
      const vertical = e.key === "ArrowUp" || e.key === "ArrowDown",
        dir = ["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 1;
      let next = field.contains(current) ? current : all[0],
        best = Infinity;
      if (field.contains(current))
        for (const el of all) {
          const r = el.getBoundingClientRect(),
            dx = r.x + r.width / 2 - x,
            dy = r.y + r.height / 2 - y,
            d = dir * (vertical ? dy : dx),
            off = Math.abs(vertical ? dx : dy);
          if (d > 2 && off * 3 + d < best) {
            best = off * 3 + d;
            next = el;
          }
        }
      next?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", keypress, true);
    const noop = () => {};
    return {
      start() {
        paint();
      },
      resize: noop,
      update: rules.cards ? advance : noop,
      draw: noop,
      pause() {
        cancelDrag?.();
        lastTap = -1;
        paused = true;
      },
      resume() {
        paused = false;
      },
      destroy() {
        window.removeEventListener("keydown", keypress, true);
      },
      replay: () => ({ seed, level: (s as S & { level?: number }).level ?? 1 }),
      snapshot: () => s,
    };
  };
}
