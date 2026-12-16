import type { GameContext } from "../../kit/core";
import type { Run } from "./run";
import { title } from "./interface";
import { swap, sum, type Pair } from "./puzzle";
import { sky } from "./sky";

export function mount(ctx: GameContext) {
  const { hud, t, reducedMotion } = ctx;
  hud.innerHTML = `<section class="tabletop magic-square">
 <div class="ms-sky" aria-hidden="true"></div>
 <button id="msMenu" aria-label="${t("Game menu", "Menú del juego")}"><span aria-hidden="true">☰</span><b></b></button>
 <div class="ms-stage">
 <div class="readout">
 <div><small></small><span id="msPar"></span></div>
 <strong id="msGoal"></strong>
 <div><b id="msProgress"></b><span>${t("Lines", "Líneas")}</span></div>
 </div>
 <div class="surface"><div class="magic"></div></div>
 <div class="ms-line"><div class="oblique"></div><div id="msTip" role="status"></div></div>
 <div class="ms-actions">
 <button id="undo" aria-label="${t("Undo", "Deshacer")}">↶</button>
 <button id="redo" aria-label="${t("Redo", "Rehacer")}">↷</button>
 <button id="msHint">✧ ${t("Hint", "Pista")}</button>
 <button id="rules" aria-expanded="false">${t("Rules", "Reglas")}</button></div>
 </div></section>`;
  const el = <E extends HTMLElement = HTMLElement>(s: string) =>
    hud.querySelector<E>(s)!;
  const btn = (id: string) => el<HTMLButtonElement>("#" + id);
  const slider = el(".magic"),
    menu = btn("msMenu"),
    root = el(".magic-square"),
    tip = el("#msTip");
  const tiles: HTMLButtonElement[] = [],
    totals: HTMLElement[] = [];
  let zone = -1,
    ghost: HTMLElement | undefined;
  root.classList.toggle("ms-still", reducedMotion);
  function setup(run: Run) {
    const { n, groups, seals, zone: z, slot } = run.level;
    if (z !== zone) {
      sky(el(".ms-sky"), z);
      zone = z;
    }
    root.style.setProperty("--n", String(n));
    root.dataset.order = String(n);
    el("#msMenu b").textContent =
      ctx.variant === "friend"
        ? t("Duel", "Duelo")
        : ctx.variant
          ? "ATS Daily"
          : title(slot, t);
    el(".oblique").replaceChildren();
    slider.replaceChildren();
    tiles.length = totals.length = 0;
    function counter(i: number) {
      const c = document.createElement("span");
      c.dataset.sum = String(i);
      c.tabIndex = 0;
      c.setAttribute("role", "button");
      totals.push(c);
      (i < n * 2 ? slider : el(".oblique")).append(c);
    }
    for (let i = 0; i < n * n; i++) {
      const b = document.createElement("button");
      b.dataset.move = String(i);
      b.dataset.seal = !groups[i] ? "fixed" : seals ? String(groups[i]) : "";
      tiles.push(b);
      slider.append(b);
      if (i % n === n - 1) counter(Math.floor(i / n));
    }
    for (let i = n; i < 2 * n + 2; i++) counter(i);
    const mark = document.createElement("i");
    mark.className = "ms-compass";
    mark.setAttribute("aria-hidden", "true");
    slider.append(mark);
  }
  function label(run: Run, i: number) {
    const { n } = run.level;
    return i < n
      ? t("Row ", "Fila ") + (i + 1)
      : i < 2 * n
        ? t("Column ", "Columna ") + (i - n + 1)
        : i === 2 * n
          ? t("Down-right", "Diagonal ↘")
          : t("Down-left", "Diagonal ↙");
  }
  function drawTotals(run: Run, inspect: number, projection?: Pair) {
    const { n, goal, lines } = run.level,
      v = run.values;
    if (projection) swap(v, ...projection);
    const sums = lines.map((l) => sum(v, l));
    totals.forEach((c, k) => {
      const exact = sums[k] === goal,
        arrow = k < n ? "→" : k < 2 * n ? "↓" : k === 2 * n ? "↘" : "↙";
      c.className = [
        "line-total",
        exact ? "exact" : "",
        lines[k].includes(run.pick) ? "involved" : "",
        inspect === k ? "ms-inspect" : "",
        projection && lines[k].some((i) => projection.includes(i))
          ? "ms-projected"
          : "",
      ].join(" ");
      c.textContent = arrow + " " + sums[k];
      c.setAttribute(
        "aria-label",
        label(run, k) + " · " + sums[k] + t(" of ", " de ") + goal,
      );
      c.setAttribute("aria-pressed", String(inspect === k));
    });
    el("#msProgress").textContent =
      sums.filter((s) => s === goal).length + "/" + sums.length;
  }
  function paint(
    run: Run,
    state: {
      learning: boolean;
      practice: boolean;
      message: string;
      hint?: Pair;
      inspect: number;
    },
  ) {
    const { lines, goal, par, groups, seals, n } = run.level;
    const { practice, learning, inspect } = state;
    const v = run.values;
    let { message, hint } = state;
    if (inspect >= 0) {
      const diff = goal - run.sums[inspect];
      message =
        lines[inspect].map((i) => v[i]).join("+") +
        " = " +
        run.sums[inspect] +
        " · " +
        (diff > 0 ? "+" + diff : diff === 0 ? "✓" : String(diff));
    } else if (!message && learning) {
      const [a, b] = run.suggest();
      const wanted = run.pick === a ? b : run.pick === b ? a : a;
      const wrong = run.pick !== -1 && run.pick !== a && run.pick !== b;
      hint = [wanted, wanted];
      message = wrong
        ? t("Tap again to cancel", "Repite para cancelar")
        : run.pick >= 0
          ? t("Swap with ", "Cambia por ") + v[wanted]
          : t("Tap ", "Toca ") +
            v[wanted] +
            (run.steps === 0 ? t(" · Lines of ", " · Líneas de ") + goal : "");
    } else if (!message) {
      message =
        run.pick >= 0
          ? seals
            ? t("Match the symbols", "Une símbolos iguales")
            : t("Pick another tile", "Elige otra ficha")
          : seals
            ? t("Pair ◆ with ◆ or ● with ●", "Junta ◆ con ◆ o ● con ●")
            : groups.includes(0)
              ? t("Pinned tiles stay still", "El candado fija la ficha")
              : t("Tap a sum to inspect it", "Toca una suma para verla");
    }
    tip.textContent = message;
    if (practice || learning) {
      const skip = document.createElement("button");
      skip.id = "msSkip";
      skip.textContent = practice ? t("Exit", "Salir") : t("Skip", "Omitir");
      tip.append(skip);
    }
    el(".readout small").textContent = t("Swaps ", "Cambios ") + run.steps;
    el("#msPar").textContent = t("Min. ", "Mín. ") + par;
    el("#msGoal").textContent = t("Sum ", "Suma ") + goal;
    btn("undo").disabled = run.pick === -1 && !run.steps;
    btn("redo").disabled = !run.future.length;
    btn("msHint").disabled = false;
    tiles.forEach((c, i) => {
      c.textContent = String(v[i]);
      c.className = [
        run.pick === i ? "chosen" : "",
        hint?.includes(i) ? "ms-lit" : "",
        inspect >= 0 && lines[inspect].includes(i) ? "ms-beam" : "",
        run.pick >= 0 && !run.legal(run.pick, i) && run.pick !== i
          ? "ms-muted"
          : "",
      ].join(" ");
      c.setAttribute("aria-pressed", String(run.pick === i));
      c.setAttribute(
        "aria-label",
        label(run, Math.floor(i / n)) +
          " · " +
          label(run, n + (i % n)) +
          " · " +
          v[i] +
          (!groups[i]
            ? t(" locked", " fija")
            : seals
              ? groups[i] === 1
                ? t(" diamond", " rombo")
                : t(" circle", " círculo")
              : ""),
      );
    });
    drawTotals(run, inspect);
  }
  function drag(i?: number, j?: number, dx = 0, dy = 0, run?: Run) {
    if (i === undefined || !run) {
      ghost?.remove();
      ghost = undefined;
      tiles.forEach((tile) => tile.classList.remove("ms-match", "ms-dim"));
      return;
    }
    if (!ghost) {
      ghost = document.createElement("div");
      ghost.className = "ms-ghost";
      const tile = tiles[i];

      ghost.style.width = tile.offsetWidth + "px";
      ghost.style.height = tile.offsetHeight + "px";
      ghost.style.left = tile.offsetLeft + "px";
      ghost.style.top = tile.offsetTop + "px";
      ghost.textContent = tile.textContent;
      ghost.setAttribute("aria-hidden", "true");
      slider.append(ghost);
      tile.classList.add("ms-dim");
    }
    ghost.style.transform = `translate(${dx}px,${dy}px) scale(1.05)`;
    const pair: Pair | undefined =
      j !== undefined && run.legal(i, j) ? [i, j] : undefined;
    tiles.forEach((b, k) => b.classList.toggle("ms-match", !!pair && k === j));
    drawTotals(run, -1, pair);
  }
  function animate([a, b]: Pair, hits: number) {
    if (reducedMotion) return;
    for (const [i, j] of [
      [a, b],
      [b, a],
    ]) {
      const tile = tiles[i],
        from = tiles[j];
      const x = from.offsetLeft - tile.offsetLeft,
        y = from.offsetTop - tile.offsetTop;
      tile.getAnimations().forEach((a) => a.cancel());
      tile.animate(
        [
          { transform: `translate(${x}px,${y}px)`, zIndex: 3 },
          {
            transform: `translate(${x * 0.5 - y * 0.12}px,${y * 0.5 + x * 0.12}px) scale(1.04)`,
            zIndex: 3,
          },
          { transform: "translate(0,0)", zIndex: 3 },
        ],
        { duration: 235, easing: "cubic-bezier(.2,.65,.28,1)" },
      );
    }
    if (hits)
      for (const c of totals)
        if (c.classList.contains("exact"))
          c.animate(
            [
              { filter: "brightness(1.8)", transform: "scale(1.09)" },
              { filter: "brightness(1)", transform: "scale(1)" },
            ],
            310,
          );
  }
  function instructions(run: Run) {
    const sheet = el(".rule-sheet"),
      opening = !sheet;
    btn("rules").setAttribute("aria-expanded", String(opening));
    btn("rules").textContent = opening
      ? t("Back", "Volver")
      : t("Rules", "Reglas");
    el(".oblique").inert = opening;
    if (sheet) {
      sheet.remove();
      return;
    }
    const page = document.createElement("div");
    const { goal, seals, par } = run.level;
    page.className = "rule-sheet";
    page.innerHTML = `<b>${t("Every line must total ", "Cada línea debe sumar ")}${goal}</b>
 <p>${t("Swap two tiles by tapping or dragging. Count rows, columns and both diagonals. Tap a sum to see the difference.", "Toca dos fichas o arrastra para cambiarlas. Cuenta filas, columnas y ambas diagonales. Toca una suma para ver la diferencia.")}</p>
 <p>${seals ? t("Match identical symbols. ", "Une símbolos iguales. ") : ""}${run.level.groups.includes(0) ? t("Locks stay put. ", "Los candados no se mueven. ") : ""}${t("★★ in ", "★★ en ")}${par + 2}${t(" swaps or fewer. ★★★ in ", " cambios o menos. ★★★ en ")}${par}${t(" without hints.", " sin pistas.")}</p>
 <button id="msPractice">${t("Practice", "Practicar")}</button>`;
    el(".surface").append(page);
  }
  return {
    el,
    btn,
    root,
    slider,
    menu,
    setup,
    paint,
    tiles,
    drag,
    animate,
    instructions,
  };
}
