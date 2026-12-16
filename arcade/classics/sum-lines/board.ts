import type { GameContext } from "../../kit/core";
import type { Run } from "./run";
import { title } from "./interface";
import { garden } from "./garden";
const numeral = (v: number) => String(v).replace("-", "−");

export function mount(ctx: GameContext) {
  const { hud, t, reducedMotion } = ctx;
  hud.innerHTML = `<section class="tabletop sum-lines">
 <div class="sl-garden" aria-hidden="true"></div>
 <button id="slMenu" aria-label="${t("Game menu", "Menú del juego")}"><span aria-hidden="true">☰</span><b></b></button>
 <div class="sl-stage">
 <div class="readout">
 <div><small></small><span id="slPar"></span></div>
 <div class="sl-key"><b>◎ ${t("Target", "Meta")}</b><span>Σ ${t("Current", "Actual")}</span></div>
 <div><b id="slProgress"></b><span>${t("Lines", "Líneas")}</span></div>
 </div>
 <div class="surface"><div class="sum-grid"></div></div>
 <div class="sl-line"><div id="slTip" role="status"></div></div>
 <div class="sl-actions">
 <button id="undo" aria-label="${t("Undo", "Deshacer")}">↶</button>
 <button id="redo" aria-label="${t("Redo", "Rehacer")}">↷</button>
 <button id="slPin">${t("Pin", "Fijar")}</button>
 <button id="slHint">${t("Hint", "Pista")}</button>
 <button id="rules" aria-expanded="false">${t("Rules", "Reglas")}</button></div>
 </div></section>`;
  const el = <E extends HTMLElement = HTMLElement>(s: string) =>
    hud.querySelector<E>(s)!;
  const btn = (id: string) => el<HTMLButtonElement>("#" + id);
  const slider = el(".sum-grid"),
    menu = btn("slMenu"),
    root = el(".sum-lines"),
    tip = el("#slTip");
  const tiles: HTMLButtonElement[] = [],
    totals: HTMLElement[] = [];
  let zone = -1;
  root.classList.toggle("sl-still", reducedMotion);
  function setup(run: Run) {
    const { n, zone: z, slot, targets, counts } = run.level;
    if (z !== zone) {
      garden(el(".sl-garden"), z);
      zone = z;
    }
    root.style.setProperty("--n", String(n));
    root.dataset.size = String(n);
    el("#slMenu b").textContent =
      ctx.variant === "friend"
        ? t("Duel", "Duelo")
        : ctx.variant
          ? "ATS Daily"
          : title(slot, t);
    slider.replaceChildren();
    tiles.length = totals.length = 0;
    function counter(i: number) {
      const c = document.createElement("span");
      c.dataset.sum = String(i);
      c.tabIndex = 0;
      c.setAttribute("role", "button");
      c.innerHTML = `<b>${numeral(targets[i])}</b><small></small>${counts[i] ? "<em>◆" + counts[i] + "</em>" : ""}`;
      totals.push(c);
      slider.append(c);
    }
    run.level.values.forEach((v, i) => {
      const b = document.createElement("button");
      b.dataset.move = String(i);
      b.textContent = numeral(v);
      tiles.push(b);
      slider.append(b);
      if (i % n === n - 1) counter(Math.floor(i / n));
    });
    for (let i = n; i < 2 * n; i++) counter(i);
    const stamp = document.createElement("span");
    stamp.className = "sl-stamp";
    stamp.textContent = "Σ";
    stamp.setAttribute("aria-hidden", "true");
    slider.append(stamp);
  }
  function label(n: number, k: number) {
    return (
      (k < n ? t("Row ", "Fila ") : t("Column ", "Columna ")) + ((k % n) + 1)
    );
  }
  function paint(
    run: Run,
    state: {
      learning: boolean;
      practice: boolean;
      message: string;
      hint: boolean;
      inspect: number;
      pin: boolean;
    },
  ) {
    const { groups, values, targets, counts, n, par } = run.level;
    const { practice, learning, inspect, pin } = state;
    const sums = run.sums,
      matched = run.matched;
    let message = state.message,
      focus = inspect,
      lit = -1;
    if (!message && inspect >= 0) {
      const k = inspect,
        diff = sums[k] - targets[k],
        ways = run.options(k).length;
      const count = groups[k].filter((i) => run.active[i]).length;
      const gap = !ways
        ? t("No fit", "No cuadra")
        : matched[k]
          ? t("Matched", "Correcta")
          : diff === 0
            ? t("Check ◆", "Revisa ◆")
            : t("Remove ", "Quita ") + numeral(diff);
      message =
        label(n, k) +
        " · " +
        gap +
        " · " +
        (counts[k] ? "◆ " + count + "/" + counts[k] + " · " : "") +
        (ways
          ? ways + (ways === 1 ? t(" way", " opción") : t(" ways", " opciones"))
          : t("Check marks", "Revisa marcas"));
    } else if (!message && !run.done && (state.hint || (learning && !pin))) {
      const { i, k, reason } = run.hint();
      lit = i;
      focus = k;
      const v = numeral(values[i]);
      if (reason === "restore")
        message =
          t("Restore ", "Recupera ") +
          v +
          t(" · tap again", " · toca otra vez");
      else if (reason === "unpin")
        message = t("Unpin ", "Suelta ") + v + t(" with Pin", " con Fijar");
      else if (reason === "intersection")
        message =
          t("Cross out to balance the grid · ", "Tacha para equilibrar · ") + v;
      else if (learning)
        message =
          t("Cross out ", "Tacha ") +
          v +
          " · " +
          numeral(sums[k]) +
          " − " +
          v +
          " = " +
          numeral(sums[k] - values[i]);
      else
        message =
          label(n, k) +
          t(" · no solution keeps ", " · ninguna opción usa ") +
          v;
    } else if (!message && !pin && !run.steps && counts[0]) {
      focus = 0;
      message =
        t("Row 1 · keep ", "Fila 1 · deja ") +
        counts[0] +
        t(" tiles that add up to ", " fichas que sumen ") +
        numeral(targets[0]);
    } else if (!message && !pin && !run.steps && values.some((v) => v < 0)) {
      const v = values.find((v) => v < 0);
      if (v !== undefined)
        message =
          t("Crossing out ", "Tachar ") +
          numeral(v) +
          t(" adds ", " suma ") +
          -v;
    }
    if (!message) {
      message = pin
        ? t(
            "Pin mode · tap to protect or free",
            "Fijar · toca para proteger o soltar",
          )
        : counts[0]
          ? t(
              "◆ How many to keep in each line",
              "◆ Cuántas fichas dejar por línea",
            )
          : values.some((v) => v < 0)
            ? t("Cross out −3 to add 3", "Tachar −3 suma 3")
            : t(
                "Tap a target to inspect its line",
                "Toca una meta para revisar su línea",
              );
    }
    tip.textContent = message;
    if (practice || learning) {
      const skip = document.createElement("button");
      skip.id = "slSkip";
      skip.textContent = practice ? t("Exit", "Salir") : t("Skip", "Omitir");
      tip.append(skip);
    }
    el(".readout small").textContent = t("Moves ", "Jugadas ") + run.steps;
    el("#slPar").textContent = t("Min. ", "Mín. ") + par;
    el("#slProgress").textContent =
      matched.filter(Boolean).length + "/" + matched.length;
    btn("undo").disabled = !run.steps;
    btn("redo").disabled = !run.future.length;
    btn("slHint").disabled = btn("slPin").disabled = false;
    btn("slPin").setAttribute("aria-pressed", String(pin));
    tiles.forEach((b, i) => {
      const flag = run.pins.has(i);
      b.className = [
        run.active[i] ? "kept" : "crossed",
        flag ? "sl-pinned" : "",
        lit === i ? "sl-lit" : "",
        focus >= 0 && groups[focus].includes(i) ? "sl-line-focus" : "",
        values[i] < 0 ? "sl-negative" : "",
      ].join(" ");
      b.setAttribute("aria-pressed", String(!run.active[i]));
      b.setAttribute(
        "aria-label",
        label(n, Math.floor(i / n)) +
          " · " +
          label(n, n + (i % n)) +
          " · " +
          values[i] +
          (flag
            ? t(" pinned", " fija")
            : run.active[i]
              ? ""
              : t(" crossed out", " tachada")),
      );
    });
    totals.forEach((c, k) => {
      const impossible = !matched[k] && !run.options(k).length;
      c.className = [
        "sum-goal",
        matched[k] ? "met" : impossible ? "low" : "",
        focus === k ? "sl-focus" : "",
      ].join(" ");
      c.querySelector("small")!.textContent =
        (matched[k] ? "✓ " : impossible ? "! " : "") + numeral(sums[k]);
      c.setAttribute(
        "aria-label",
        label(n, k) +
          t(" · Target ", " · Meta ") +
          targets[k] +
          t(", current ", ", actual ") +
          sums[k] +
          (counts[k] ? t(", keep ", ", conserva ") + counts[k] : ""),
      );
      c.setAttribute("aria-pressed", String(focus === k));
    });
  }
  function animate(i: number, hits: number) {
    if (reducedMotion) return;
    const tile = tiles[i];
    tile.getAnimations().forEach((a) => a.cancel());
    tile.animate(
      [
        { transform: "scale(.87) rotate(-4deg)" },
        { transform: "scale(1.045)" },
        { transform: "scale(1)" },
      ],
      { duration: 212, easing: "ease-out" },
    );
    if (hits)
      for (const c of totals)
        if (c.classList.contains("met")) {
          c.getAnimations().forEach((a) => a.cancel());
          c.animate(
            [
              { filter: "brightness(1.6)", transform: "scale(1.08)" },
              { filter: "brightness(1)", transform: "scale(1)" },
            ],
            330,
          );
        }
  }
  function instructions(run: Run) {
    const sheet = el(".rule-sheet"),
      opening = !sheet;
    btn("rules").setAttribute("aria-expanded", String(opening));
    btn("rules").textContent = opening
      ? t("Back", "Volver")
      : t("Rules", "Reglas");
    if (sheet) {
      sheet.remove();
      return;
    }
    const page = document.createElement("div");
    const { values, counts, par } = run.level;
    page.className = "rule-sheet";
    page.innerHTML = `<b>${t("Match every row and column", "Iguala cada fila y columna")}</b>
 <p>${t("Tap or swipe to cross out or restore. The bold goal is above the sum. Pin protects a tile. Tap a goal to inspect it. ! means check your marks.", "Toca o desliza para tachar o recuperar. La meta está sobre la suma. Fijar protege la ficha. Toca una meta para revisarla. ! indica un error.")}</p>
 <p>${counts[0] ? t("◆ Keep this many. ", "◆ Conserva esa cantidad. ") : ""}${values.some((v) => v < 0) ? t("Crossing −3 adds 3. ", "Tachar −3 suma 3. ") : ""}${t("★★ in ", "★★ en ")}${par + 2}${t(" or fewer · ★★★ in ", " o menos · ★★★ en ")}${par}${t(" without hints.", " sin pistas.")}</p>
 <button id="slPractice">${t("Practice", "Practicar")}</button>`;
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
    animate,
    instructions,
  };
}
