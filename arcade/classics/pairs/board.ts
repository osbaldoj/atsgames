import type { GameContext } from "../../kit/core";
import type { Run } from "./run";
import { title } from "./interface";
import { forest, face, names, back } from "./art";
import { shapes } from "./puzzle";
export function mount(ctx: GameContext) {
  const { hud, t, reducedMotion } = ctx;
  hud.innerHTML = `<section class="tabletop pairs">
 <div class="pm-forest" aria-hidden="true"></div>
 <button id="pmMenu" aria-label="${t("Game menu", "Menú del juego")}"><span aria-hidden="true">☰</span><b></b></button>
 <div class="pm-stage">
 <div class="readout">
 <div><small></small><span id="pmPar"></span></div>
 <div><b id="pmType"></b><span id="pmMode"></span></div>
 <div><b id="pmProgress"></b><span id="pmChain"></span></div>
 </div>
 <div class="surface"><div class="pairs-board"></div></div>
 <div class="pm-line"><div id="pmTip" role="status"></div></div>
 <div class="pm-actions">
 <button id="undo" aria-label="${t("Undo", "Deshacer")}">↶</button>
 <button id="redo" aria-label="${t("Redo", "Rehacer")}">↷</button>
 <button id="pmHint">${t("Hint", "Pista")}</button>
 <button id="rules" aria-expanded="false">${t("Rules", "Reglas")}</button></div>
 </div></section>`;
  const el = <E extends HTMLElement = HTMLElement>(s: string) =>
    hud.querySelector<E>(s)!;
  const btn = (id: string) => el<HTMLButtonElement>("#" + id);
  const slider = el(".pairs-board"),
    menu = btn("pmMenu"),
    root = el(".pairs"),
    tip = el("#pmTip");
  const tiles: HTMLButtonElement[] = [];
  let zone = -1;
  root.classList.toggle("pm-still", reducedMotion);
  function setup(run: Run) {
    const { zone: z, n, slot, size, shade, wind } = run.level;
    if (z !== zone) {
      forest(el(".pm-forest"), z);
      zone = z;
    }
    root.style.setProperty("--n", String(n));
    root.style.setProperty("--rows", String(run.b.length / n));
    root.dataset.slot = String(slot);
    el("#pmMenu b").textContent =
      ctx.variant === "friend"
        ? t("Duel", "Duelo")
        : ctx.variant
          ? "ATS Daily"
          : title(slot, t);
    el("#pmType").textContent =
      size === 3 ? t("Trios", "Tríos") : t("Pairs", "Parejas");
    el("#pmMode").textContent =
      (shade
        ? t("Shadows", "Siluetas")
        : slot
          ? t("Animals", "Animales")
          : t("Shapes", "Figuras")) + (wind ? " ↷" : "");
    slider.replaceChildren();
    tiles.length = 0;
    run.b.forEach((_, i) => {
      const b = document.createElement("button");
      b.dataset.move = String(i);
      tiles.push(b);
      slider.append(b);
    });
  }
  function paint(
    run: Run,
    learning: boolean,
    practice: boolean,
    hint: boolean,
  ) {
    const { slot, size, par, groups, shade, animals, wind } = run.level;
    const pair = size === 2;
    const marked = hint || (learning && !run.cleared.length) ? run.hint() : [];
    let msg = pair
      ? t("Find two of a kind", "Encuentra dos iguales")
      : t("Find three of a kind", "Encuentra tres iguales");
    if (shade)
      msg = pair
        ? t("Match each animal to its shadow", "Une cada animal con su silueta")
        : t("Two animals + their shadow", "Dos animales y su silueta");
    if (wind && !run.steps && !run.open.length && !shade)
      msg = t(
        "Match → hidden tiles move one space",
        "Al acertar, las ocultas avanzan un lugar",
      );
    if (run.chain && !run.open.length)
      msg = wind
        ? t(
            "Wind · one step in reading order",
            "Viento · un lugar en orden de lectura",
          )
        : run.chain >= 2
          ? t("Great memory! ×", "¡Qué memoria! ×") + run.chain
          : t("Family found!", "¡Familia reunida!");
    if (run.open.length && !run.missed) msg += ` · ${run.open.length}/${size}`;
    if (run.missed)
      msg = t(
        "Remember these. Tap to try again.",
        "Recuérdalas. Toca para volver a intentar.",
      );
    if (learning && !run.cleared.length)
      msg = run.missed
        ? t("Different! Try the gold tiles.", "¡Distintas! Prueba las doradas.")
        : run.open.length
          ? t("Now find its twin", "Ahora busca su pareja")
          : t("Tap a glowing tile", "Toca una ficha iluminada");
    if (hint)
      msg = t("Gold marks one family · ★", "El dorado marca una familia · ★");
    if (run.done) msg = t("All found!", "¡Todas reunidas!");
    tip.textContent = msg;
    if (learning && !run.done) {
      const skip = document.createElement("button");
      skip.id = "pmSkip";
      skip.textContent = practice ? t("Exit", "Salir") : t("Skip", "Omitir");
      tip.append(skip);
    }
    el(".readout small").textContent = t("Tries ", "Intentos ") + run.steps;
    el("#pmPar").textContent = practice
      ? t("Guide", "Guía")
      : !par
        ? t("Classic", "Clásico")
        : run.helped
          ? t("Hint · ★", "Pista · ★")
          : run.undone
            ? t("Undo · ★★", "Deshacer · ★★")
            : t("Goal ≤ ", "Meta ≤ ") + par;
    el("#pmProgress").textContent = `${run.cleared.length / size} / ${groups}`;
    el("#pmChain").textContent = t("Streak ", "Racha ") + run.chain;
    btn("pmHint").disabled = !!ctx.variant;
    btn("undo").disabled = !run.log.length;
    btn("redo").disabled = !run.future.length;
    tiles.forEach((tile, i) => {
      const matched = run.cleared.includes(i),
        up = matched || run.open.includes(i);
      const shadow = shade && run.b[i] < groups,
        k = slot ? animals[run.family(i)] : run.family(i);
      const key = up ? "face" + k + shadow : "back";
      if (tile.dataset.face !== key) {
        tile.dataset.face = key;
        tile.innerHTML = up ? face(k, shadow, !slot) : back;
        const label = !up
          ? t("Face down", "Oculta")
          : slot
            ? (shadow ? t("Shadow of ", "Silueta de ") : "") +
              t(names[k][0], names[k][1])
            : shapes[k];
        tile.setAttribute("aria-label", i + 1 + " · " + label);
      }
      tile.className =
        (matched
          ? "pm-hit"
          : up
            ? run.missed
              ? "pm-wrong"
              : "pm-open"
            : "pm-back") + (marked.includes(i) ? " pm-guide" : "");
      tile.setAttribute("aria-pressed", String(up));
    });
  }
  function animate(run: Run, i: number) {
    if (reducedMotion) return;
    const turn = (b: HTMLElement, frames: Keyframe[], duration: number) =>
      b.animate(frames, { duration, easing: "ease-out" });
    turn(
      tiles[i],
      [
        { transform: "perspective(340px) rotateY(80deg)" },
        { transform: "none" },
      ],
      205,
    );
    if (run.open.length) return;
    for (const k of run.cleared.slice(-run.level.size)) {
      turn(
        tiles[k].firstElementChild as HTMLElement,
        [
          { transform: "scale(.7)" },
          { transform: "scale(1.1)" },
          { transform: "scale(1)" },
        ],
        350,
      );
    }
    if (!run.level.wind || run.done) return;
    const path = run.hidden,
      rects = path.map((k) => tiles[k].getBoundingClientRect());
    path.forEach((k, j) => {
      const src = rects[(j + path.length - 1) % path.length],
        dst = rects[j];
      turn(
        tiles[k].firstElementChild as HTMLElement,
        [
          {
            transform: `translate(${src.x - dst.x}px,${src.y - dst.y}px)`,
            opacity: 0.5,
          },
          { transform: "none", opacity: 1 },
        ],
        450,
      );
    });
  }
  function instructions(run: Run, show: boolean) {
    btn("rules").setAttribute("aria-expanded", String(show));
    btn("rules").textContent = show
      ? t("Close", "Cerrar")
      : t("Rules", "Reglas");
    if (!show) {
      el(".rule-sheet")?.remove();
      return;
    }
    const panel = document.createElement("div");
    panel.className = "rule-sheet";
    const { shade, size, wind, slot } = run.level;
    const rules = [
      size === 3
        ? t(
            "Turn over three tiles of the same animal.",
            "Destapa tres fichas del mismo animal.",
          )
        : t("Reveal two matching tiles.", "Destapa dos fichas iguales."),
      shade
        ? t(
            "A shadow counts as its animal. Compare ears and outlines.",
            "Las siluetas cuentan como el mismo animal. Compara las orejas y el contorno.",
          )
        : "",
      wind
        ? t(
            "After a match, hidden tiles advance one spot from left to right, top to bottom. The last wraps to the first.",
            "Al acertar, las ocultas avanzan un lugar de izquierda a derecha y de arriba abajo. La última pasa al inicio.",
          )
        : "",
      t(
        "Matches stay up. A miss stays visible until your next pick.",
        "Los aciertos quedan visibles. Al fallar, mira las fichas antes de tocar otra.",
      ),
      slot
        ? t(
            "Meet the target for ★★★. Undo caps at ★★ and a hint at ★.",
            "Cumple la meta para lograr ★★★. Deshacer limita a ★★ y una pista a ★.",
          )
        : t(
            "Score starts at 1,000. Each try costs one point.",
            "Empiezas con 1000 puntos. Cada intento cuesta uno.",
          ),
      ctx.variant
        ? t("Hints are off in challenges.", "Los retos no admiten pistas.")
        : t(
            "Arrows + Enter · H for a hint",
            "Flechas + Intro · H para una pista",
          ),
    ];
    panel.innerHTML = `<b>${title(slot, t)}</b>${rules
      .filter(Boolean)
      .map((r) => "<p>" + r + "</p>")
      .join(
        "",
      )}${ctx.variant ? "" : '<button id="pmPractice">' + t("Practice", "Practicar") + "</button>"}`;
    el(".surface").append(panel);
  }
  return {
    paint,
    setup,
    root,
    btn,
    menu,
    tiles,
    slider,
    el,
    animate,
    instructions,
  };
}
