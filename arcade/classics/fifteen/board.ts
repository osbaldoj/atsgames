import type { GameContext } from "../../kit/core";
import { title, pattern } from "./interface";
import { scene } from "./sea";
import type { Run } from "./run";
import { tide } from "./levels";
export function mount(ctx: GameContext) {
  const { hud, t, reducedMotion } = ctx;
  hud.innerHTML = `<section class="tabletop fifteen"><div class="ft-sea" aria-hidden="true"></div>
 <button id="ftMenu" aria-label="${t("Game menu", "Menú del juego")}"><span aria-hidden="true">☰</span><b></b></button>
 <div class="ft-stage"><div class="ft-info"><div class="readout"><strong></strong><small></small></div>
 <div class="ft-depth"><div></div></div>
 <div id="ftTip" aria-live="polite" role="status"></div></div>
 <div class="surface"><div class="slider"></div></div>
 <div class="ft-actions">
 <button id="undo" aria-label="${t("Undo", "Deshacer")}">↶</button>
 <button id="redo" aria-label="${t("Redo", "Rehacer")}">↷</button>
 <button id="ftHint">${t("Hint", "Pista")}</button>
 <button id="ftGoal" aria-pressed="false">${t("Goal", "Meta")}</button>
 <button id="rules" aria-label="${t("Rules", "Reglas")}" aria-expanded="false">?</button>
 </div></div></section>`;
  const el = <E extends HTMLElement = HTMLElement>(selector: string) =>
    hud.querySelector<E>(selector)!;
  const root = el(".fifteen"),
    slider = el(".slider"),
    menu = el<HTMLButtonElement>("#ftMenu"),
    tip = el("#ftTip");
  const btn = (name: string) => el<HTMLButtonElement>("#" + name);
  const tiles: HTMLButtonElement[] = [];
  let zone = -1;
  root.classList.toggle("ft-still", reducedMotion);
  function setup(run: Run) {
    const { size, b, zone: z } = run.level;
    if (zone !== z) {
      scene(el(".ft-sea"), z);
      zone = z;
    }
    root.style.setProperty("--n", String(size));
    slider.replaceChildren();
    tiles.length = 0;
    for (let i = 0; i < b.length; i++) {
      const tile = document.createElement("button");
      tile.dataset.move = String(i);
      slider.append(tile);
      tiles.push(tile);
    }
  }
  function paint(
    run: Run,
    showGoal: boolean,
    hint: number | undefined,
    guide: boolean,
    info: string,
    practice: boolean,
  ) {
    const { goal, slot, shape, par, size } = run.level;
    const label = ctx.variant
      ? ctx.variant === "daily"
        ? "ATS Daily"
        : t("Duel", "Duelo")
      : practice
        ? t("Guide", "Guía")
        : title(slot, t);
    el("#ftMenu b").textContent = label;
    el(".readout strong").textContent =
      run.placed + "/" + (goal.length - 1) + " " + t("in place", "en su sitio");
    el(".readout small").textContent = t("Moves ", "Jugadas ") + run.log.length;
    el(".ft-depth div").style.width =
      (run.placed / (goal.length - 1)) * 100 + "%";
    btn("undo").disabled = !run.log.length || showGoal;
    btn("redo").disabled = !run.future.length || showGoal;
    btn("ftHint").disabled = showGoal;
    btn("ftGoal").setAttribute("aria-pressed", String(showGoal));
    btn("ftGoal").textContent = showGoal
      ? t("Back", "Volver")
      : t("Goal", "Meta");
    root.classList.toggle("ft-target", showGoal);
    const marker = showGoal ? t("Goal · ", "Meta · ") : "";
    const objective =
      marker +
      pattern(shape, t) +
      (par ? " · " + t("Min. ", "Mín. ") + par : "") +
      (slot === tide ? " · " + t("Today", "Hoy") : "");
    const message = showGoal ? objective : info || objective;
    tip.textContent = message;
    if (guide || practice) {
      const skip = document.createElement("button");
      skip.id = "ftSkip";
      skip.textContent = practice ? t("Exit", "Salir") : t("Skip", "Omitir");
      tip.append(skip);
    }
    const b = showGoal ? goal : run.b;
    tiles.forEach((tile, i) => {
      const value = b[i],
        placed = value && value === goal[i],
        ok = !showGoal && run.legal(i),
        target = hint === i && !showGoal;
      const text = value ? String(value) : "";
      if (tile.textContent !== text) tile.textContent = text;
      tile.className = [
        value ? (placed ? "placed" : "loose") : "hole",
        ok ? "can-slide" : "",
        target ? "ft-lit" : "",
      ].join(" ");
      tile.dataset.row = value
        ? String(Math.floor(goal.indexOf(value) / size))
        : "";
      tile.setAttribute(
        "aria-label",
        text
          ? text +
              (placed ? t(", in place", ", en su sitio") : "") +
              (ok ? t(", movable", ", móvil") : "")
          : t("Gap", "Hueco"),
      );
      tile.setAttribute("aria-disabled", String(!value || showGoal));
    });
  }
  function animate(from: number, to: number, locked: boolean) {
    if (reducedMotion) return;
    const tile = tiles[to],
      source = tiles[from];
    const dx = source.offsetLeft - tile.offsetLeft,
      dy = source.offsetTop - tile.offsetTop;
    source.getAnimations().forEach((a) => a.cancel());
    tile.getAnimations().forEach((a) => a.cancel());
    tile.animate(
      [
        { transform: `translate(${dx}px,${dy}px)` },
        { transform: "translate(0,0)" },
      ],
      { duration: 146, easing: "cubic-bezier(.15,.67,.2,1)" },
    );
    if (locked) {
      const burst = document.createElement("div");
      burst.className = "ft-burst";
      burst.style.left = tile.offsetLeft + tile.offsetWidth / 2 + "px";
      burst.style.top = tile.offsetTop + tile.offsetHeight / 2 + "px";
      slider.append(burst);
      const fade = burst.animate(
        [
          { opacity: 1, transform: "scale(.24)" },
          { opacity: 0, transform: "scale(1.5)" },
        ],
        340,
      );
      fade.onfinish = fade.oncancel = () => burst.remove();
    }
  }
  function instructions(run: Run) {
    const rule = el(".rule-sheet");
    if (rule) {
      rule.remove();
      btn("rules").setAttribute("aria-expanded", "false");
      return;
    }
    btn("rules").setAttribute("aria-expanded", "true");
    const page = document.createElement("div");
    page.className = "rule-sheet";
    page.innerHTML = `<b>${pattern(run.level.shape, t)} · ${run.level.size}×${run.level.size}</b>
 <p>${t("Tap or slide one tile into the gap. Arrows move a tile. Goal shows the final layout.", "Toca o desliza una ficha al hueco. Las flechas mueven fichas. Meta muestra el orden final.")}</p>
 <p>${run.level.par ? t("Finish for ★. Stay within ", "Termina para ganar ★. Logra ★★ en ") + (run.level.par + Math.max(2, Math.ceil(run.level.par / 3))) + t(" moves for ★★. Match the minimum without hints for ★★★.", " jugadas o menos. Iguala el mínimo sin pistas para ★★★.") : t("Arrange 1 to 15 from left to right, gap at bottom right. Use Ctrl or ⌘ Z to undo.", "Ordena del 1 al 15 por filas. Deja el hueco abajo a la derecha. Ctrl o ⌘ Z deshace.")}</p>
 <button id="ftPractice">${t("Try the guide", "Probar la guía")}</button>`;
    el(".surface").append(page);
  }
  return {
    root,
    menu,
    slider,
    el,
    btn,
    setup,
    paint,
    animate,
    tiles,
    instructions,
  };
}
