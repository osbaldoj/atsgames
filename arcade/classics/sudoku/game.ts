import type { Game, GameContext } from "../../kit/core";
import { ensureInteractiveStyle } from "../../kit/game-style";
import { adaptLegacyPause, clearChallengeRoute } from "../../kit/pause";
import { HINT, LEVEL, NOTES } from "../latin";
import { course, geometry, levels, type SudokuRules } from "./logic";
import { session, type Run } from "./session";
import { view } from "./view";
import { menu } from "./menu";

let showMenu = false;
const chords = {
  place: [523],
  note: [698],
  clear: [375],
  error: [185],
  group: [523, 659, 784],
  win: [523, 659, 784, 1047],
  assist: [587, 740],
};
export function sudoku(rules: SudokuRules, height: number) {
  return async (ctx: GameContext): Promise<Game> => {
    const { hud, t, variant, input, saved } = ctx,
      id = ctx.listing!.id;
    const g = geometry(Math.sqrt(rules.init(0).b.length), height),
      base = g.cells.length;
    const root = document.createElement("section");
    root.className = "sdk";
    hud.replaceChildren(root);
    await ensureInteractiveStyle("number-grid", root);
    root.classList.add("tabletop");
    const ui = view(root, ctx, g);
    let run: Run,
      slot = 0,
      selected = 0,
      paused = false,
      delay = 0,
      awarded = false;
    let choosing = false;
    const paint = (
      msg = "",
      errors: number[] = [],
      effects: number[] = [],
      placed = -1,
    ) => ui.paint(run, slot, selected, msg, errors, effects, placed);
    function save() {
      if (!run.save())
        ui.status.textContent = t(
          "Storage unavailable · keep this tab open",
          "Sin guardado · mantén abierta la pestaña",
        );
    }
    function start(
      target: number,
      fresh = false,
      seed = ctx.seed,
      level?: number,
    ) {
      const stage = course[target - 1];
      slot = stage ? target : 0;
      const key =
        "ats.classic.1." +
        id +
        (variant ? "." + variant : slot ? "." + slot : "");
      run = session(
        rules,
        t,
        key,
        stage?.seed ?? seed,
        stage?.level ?? ctx.fixedLevel ?? level,
        !!(slot || variant),
        fresh,
      );
      choosing = !slot && !variant && !fresh && !run.restored;
      if (choosing) {
        nav.open(0);
        return;
      }
      selected = run.state.pick;
      if (!variant && saved.classicSlot !== slot)
        ctx.save({ classicSlot: slot });
      delay = 0;
      awarded = false;
      paint();
      save();
    }
    const leave = () => {
      showMenu = true;
      if (ctx.openGameMenu) ctx.openGameMenu();
      else {
        clearChallengeRoute();
        location.reload();
      }
    };
    const nav = menu(ctx, root, g.n, (target, level) => {
      if (variant) return leave();
      if (!choosing && level === undefined && target === slot) return;
      ctx.round?.("reset");
      start(
        target,
        level !== undefined,
        crypto.getRandomValues(new Uint32Array(1))[0],
        level,
      );
      ctx.round?.("play");
    });
    const open = () => nav.open(slot, choosing ? undefined : run.state);
    const sound = (kind: keyof typeof chords) =>
      chords[kind].forEach((hz, i) =>
        ctx.audio.tone(
          hz,
          kind === "error" ? 125 : hz,
          kind === "note" ? 0.052 : 0.14,
          kind === "note" ? 0.036 : 0.058,
          "triangle",
          i * 0.08,
        ),
      );
    function finish() {
      if (awarded || !run.state.end) return;
      awarded = true;
      const s = run.state;
      const star = !run.assisted;
      if (!slot && !variant) ctx.save({ sudokuLevel: s.level });
      if (slot)
        ctx.save({
          ["clear" + slot]: 1,
          ...(star ? { ["star" + slot]: 1 } : {}),
        });
      ctx.finish(
        Math.max(1, 1000 - s.steps - 5 * s.hints),
        s.end +
          " · " +
          t(...levels[s.level]) +
          "<br>" +
          (star
            ? t("★ Unassisted", "★ Sin ayudas")
            : t("Solved with help", "Con ayuda")),
        true,
      );
    }
    function select(i: number) {
      selected = i;
      if (!run.state.given[i]) run.execute(i);
      paint();
      save();
    }
    function play(i: number) {
      if (paused || !nav.sheet.hidden || hud.inert) return;
      const s = run.state;
      if (s.end) {
        finish();
        return;
      }
      if (i < base) return select(i);
      if (i >= LEVEL) return;

      if (s.given[selected] && i <= base + g.n) {
        paint(
          t(
            "Fixed digit · pick another cell",
            "Cifra fija · elige otra casilla",
          ),
          [selected],
        );
        sound("error");
        return;
      }
      const old = s.b.slice();
      const result = run.execute(i);
      if (result < 0) {
        if (s.pencil && s.b[s.pick]) {
          paint(
            t(
              "Erase this digit to use Pencil",
              "Borra la cifra para usar Lápiz",
            ),
            [s.pick],
          );
        } else return;
        sound("error");
        return;
      }
      if (i === HINT) selected = s.pick;
      const changed = s.b.findIndex((v, j) => old[j] !== v);
      let msg = "",
        effect: number[] = [];
      if (changed >= 0 && s.b[changed]) {
        const complete = g.completeUnits(s.b, changed);
        if (complete.length) {
          msg =
            "✓ " +
            t("Completed", "Completado") +
            " · " +
            complete
              .map((group) => t(...g.labels[g.units[changed].indexOf(group)]))
              .join(" + ");
          effect = complete.flat();
        } else if (i === HINT)
          msg = t("Hint applied", "Pista aplicada") + " · " + s.b[changed];
      }
      // A valid last row can still leave a conflict elsewhere on the board.
      if (!s.end && !s.b.includes(0)) {
        effect = [];
        msg = "";
      }
      if (s.end) {
        msg = t(
          "✓ Grid solved · Tap to continue",
          "✓ Resuelto · Toca para continuar",
        );
        effect = g.cells;
        delay = ctx.reducedMotion ? 0.45 : 1.35;
      }
      sound(
        s.end
          ? "win"
          : effect.length
            ? "group"
            : i === HINT
              ? "assist"
              : i === base
                ? "clear"
                : s.pencil
                  ? "note"
                  : "place",
      );
      paint(msg, [], effect, changed);
      save();
    }
    function action(id: string) {
      if (paused || hud.inert || !nav.sheet.hidden) return;
      if (run.state.end) return finish();
      if (id === "sdk-menu") return open();
      if (id === "rules") return nav.rules();
      if (id === "ink") {
        if (run.state.pencil) play(NOTES);
        return;
      }
      if (id === "verify") {
        const conflicts = g.duplicates(run.state.b);
        paint(
          conflicts.length
            ? t("Check the repeated digits", "Revisa las cifras repetidas")
            : t("No repeated digits", "No hay cifras repetidas"),
          conflicts,
        );
        sound(conflicts.length ? "error" : "note");
        return;
      }
      if (id === "logic") {
        const step = g.explain(run.state, t);
        run.assist();
        select(step.at);
        paint(step.message);
        for (const i of step.group ?? []) ui.squares[i].classList.add("scope");
        for (const i of step.evidence ?? [])
          ui.squares[i].classList.add("evidence");
        sound("assist");
        return;
      }
      if (id === "undo" || id === "redo") {
        run.history(id === "redo");
        selected = run.state.pick;
        paint();
        save();
        sound("clear");
      }
    }
    root.onclick = (e) => {
      const button = (e.target as HTMLElement).closest("button");
      if (button)
        button.dataset.move ? play(+button.dataset.move) : action(button.id);
    };
    const move = (dx: number, dy: number) => {
      const x = g.col(selected) + dx,
        y = g.row(selected) + dy;
      if (x >= 0 && x < g.n && y >= 0 && y < g.n) select(x + y * g.n);
      ui.squares[selected].focus({ preventScroll: true });
    };
    function cycle(scope: HTMLElement, delta: number) {
      const targets = [
        ...scope.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
      ];
      const index = targets.indexOf(
        document.activeElement as HTMLButtonElement,
      );
      targets[(index + delta + targets.length) % targets.length]?.focus();
    }
    const keyboard = (e: KeyboardEvent) => {
      if (paused || hud.inert || e.altKey) return;
      const key = e.key.toLowerCase();
      let fn: (() => void) | undefined;
      if (!nav.sheet.hidden) {
        if (key === "escape") fn = nav.close;
        else if (key === "tab" || key.startsWith("arrow"))
          fn = () =>
            cycle(
              nav.sheet,
              e.shiftKey || ["arrowleft", "arrowup"].includes(key) ? -1 : 1,
            );
        else if (!["enter", " "].includes(key)) {
          e.stopImmediatePropagation();
          return;
        }
      } else if (e.ctrlKey || e.metaKey) {
        if (["z", "y"].includes(key))
          fn = () => action(e.shiftKey || key === "y" ? "redo" : "undo");
      } else if (key.startsWith("arrow"))
        fn = () =>
          move(
            Number(key === "arrowright") - Number(key === "arrowleft"),
            Number(key === "arrowdown") - Number(key === "arrowup"),
          );
      else if (key === "v") fn = () => action("verify");
      else if (key === "l") fn = () => action("logic");
      else if (key === "h") fn = () => play(HINT);
      else {
        const command = rules.key?.(e.key);
        if (command !== undefined) fn = () => play(command);
      }
      const current = document.activeElement;
      if (
        !fn &&
        (key === "enter" || key === " ") &&
        current instanceof HTMLButtonElement &&
        hud.contains(current)
      )
        fn = () => current.click();
      if (!fn) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat || key.startsWith("arrow")) fn();
    };
    function panel(
      el: HTMLElement,
      kind: "paused" | "end",
      resume: () => void,
    ) {
      if (el.querySelector("#sdk-home")) return;
      const restart = el.querySelector<HTMLButtonElement>("#restart")!;
      el.querySelector("section")!.classList.add("sdk-panel");
      const home = document.createElement("button");
      home.id = "sdk-home";
      home.textContent = t("Main menu", "Menú principal");
      if (kind === "end") {
        restart.after(home);
        home.onclick = leave;
        if (slot && slot < course.length) {
          restart.textContent = t("Next puzzle", "Siguiente reto");
          const next = restart.onclick!;
          restart.onclick = (e) => {
            ctx.save({ classicSlot: slot + 1 });
            next.call(restart, e);
          };
        } else if (!slot && !variant)
          restart.textContent = t("New puzzle", "Nuevo tablero");
        return;
      }
      restart.before(home);
      home.onclick = () => {
        resume();
        open();
      };
      const description = el.querySelector("section > p")!;
      description.textContent =
        (slot
          ? t("Stage ", "Reto ") + slot
          : variant === "daily"
            ? "ATS Daily"
            : ctx.listing!.title) +
        " · " +
        t(...levels[run.state.level]) +
        " · " +
        rules.hint(run.state, t);
      if (run.state.end) {
        restart.remove();
        home.remove();
        return;
      }
      restart.onclick = () => {
        if (run.state.steps && !restart.dataset.sure) {
          restart.dataset.sure = "true";
          restart.textContent = t("Yes, restart", "Sí, reiniciar");
          description.textContent = t(
            "Erase this board's progress?",
            "¿Borrar el progreso de este tablero?",
          );
          return;
        }
        start(slot, true, run.state.seed, run.state.level);
        resume();
      };
    }
    return {
      start() {
        start(
          variant ? 0 : saved.classicSlot || 0,
          !!ctx.restart && !saved.classicSlot,
          ctx.seed,
          !variant && ctx.restart ? saved.sudokuLevel : undefined,
        );
        window.addEventListener("keydown", keyboard, true);
        if (showMenu) {
          showMenu = false;
          if (!choosing) open();
        }
      },
      suspend() {
        if (!nav.sheet.hidden) return true;
        if (!run.state.end) return false;
        finish();
        return true;
      },
      pause() {
        paused = true;
        adaptLegacyPause(hud, panel);
      },
      resume() {
        paused = false;
      },
      panel,
      back() {
        if (!nav.sheet.hidden) {
          nav.close();
          return true;
        }
        if (run.state.end) {
          finish();
          return true;
        }
        return false;
      },
      update(dt) {
        if (paused) return;
        if (run.state.end) {
          if ((delay -= dt) <= 0) finish();
          return;
        }
        if (input.method !== "pad" || !input.edges.size) return;
        const x = Number(input.tap("right")) - Number(input.tap("left")),
          y = Number(input.tap("down")) - Number(input.tap("up"));
        if (!nav.sheet.hidden) {
          if (x || y) cycle(nav.sheet, x || y);
          if (input.tap("boost"))
            (document.activeElement as HTMLElement)?.click();
        } else if (
          root.querySelector(".console")!.contains(document.activeElement)
        ) {
          if (x || y) cycle(root.querySelector(".console")!, x || y);
          if (input.tap("boost")) {
            (document.activeElement as HTMLElement)?.click();
            if (nav.sheet.hidden) ui.squares[selected].focus();
          }
        } else {
          if (x || y) move(x, y);
          if (input.tap("boost"))
            root
              .querySelector<HTMLButtonElement>(".digit-keys button")!
              .focus();
          if (input.tap("secondary")) play(NOTES);
          if (input.tap("use")) open();
        }
      },
      draw() {},
      resize() {},
      destroy() {
        window.removeEventListener("keydown", keyboard, true);
        nav.sheet.remove();
        root.remove();
      },
      snapshot: () => run.state,
      replay: () => ({ seed: run.state.seed, level: run.state.level }),
    };
  };
}
