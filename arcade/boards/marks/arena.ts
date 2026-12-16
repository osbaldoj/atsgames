import type { GameContext, Copy } from "../../kit/core";
import { controls } from "../controls";
import { saveKey, read, store } from "../config";
import { rules } from "../../classics/rules/three-in-row";
import { chime, stamp, styleBoard } from "./board";
import {
  analysis,
  restore,
  reply,
  replay,
  coord,
  describe,
  explain,
  glyph,
  phases,
  levels,
  lives,
  perGroup,
  circuit,
  lesson,
  version,
} from "./strategy";

const key = saveKey("three-in-row") + ".arena.v" + version;
const clean = () => ({
  done: 0,
  stars: 0,
  index: 0,
  practice: "",
  help: false,
  seed: 1,
  stage: 0,
  tries: lives,
  route: "",
  best: 0,
});
const mask = (1 << levels) - 1;
const count = (n: number) => n.toString(2).split("1").length - 1;
function progress() {
  const raw = read(key, clean()),
    p = clean();
  for (const k of [
    "done",
    "stars",
    "index",
    "seed",
    "stage",
    "tries",
    "best",
  ] as const) {
    const max = {
      done: mask,
      stars: mask,
      index: levels - 1,
      seed: 0xffffffff,
      stage: phases.length,
      tries: lives,
      best: phases.length,
    }[k];
    if (Number.isInteger(raw[k]) && raw[k] >= 0 && raw[k] <= max) p[k] = raw[k];
  }
  p.stars &= p.done;
  p.help = raw.help === true;
  for (const k of ["practice", "route"] as const)
    if (typeof raw[k] === "string" && /^[0-8]{0,8}$/.test(raw[k]))
      p[k] = raw[k];
  return p;
}
export function arenaLink(t: Copy) {
  return `<button data-start="arena">${t("Tactics", "Tácticas")} · ${count(progress().done)}/${levels}</button>`;
}
export function mountArena(
  root: HTMLElement,
  ctx: GameContext,
  sound: boolean,
  leave: () => void,
  missed?: string,
) {
  const { t } = ctx,
    p = progress();
  const cue = (event: Parameters<typeof chime>[2]) => chime(ctx, sound, event);
  const button = (a: string, text: string, cls = "") =>
    `<button data-action="${a}" class="${cls}">${text}</button>`;
  const group = (i: number) => t(phases[i][0], phases[i][1]);
  const badge = (i: number) =>
    p.stars & (1 << i) ? "★" : p.done & (1 << i) ? "✓" : "";
  const routeName = t("Circuit", "Circuito");
  const over = () => p.tries === 0 || p.stage === phases.length;
  let mode: "lesson" | "circuit" | "retry" = "lesson";
  let original = "",
    history = "",
    last: number | undefined,
    focus: number | undefined,
    wrong: number | undefined,
    notice = "",
    solved = false,
    writable = true;
  const state = () => replay(original + history);
  const save = () => {
    writable = store(key, p);
  };
  function map() {
    root.innerHTML = `<div class="board-start tt-map tt-arena">
 <div class="eyebrow">${t("Tactics", "Tácticas")} · ${count(p.done)}/${levels}　★ ${count(p.stars)}</div>
 <p>${t("Earn a star for a clean solve without hints.", "Gana una estrella sin fallos ni pistas.")}</p>
 ${phases
   .map(
     (_, j) =>
       `<div class="tt-pack"><b>${group(j)}</b><div>${Array.from(
         { length: perGroup },
         (_, n) => {
           const k = j * perGroup + n;
           return button(
             "solve-" + k,
             k + 1 + " " + badge(k),
             k === p.index ? "tt-selected" : "",
           );
         },
       ).join("")}</div></div>`,
   )
   .join("")}
 ${button("lesson", (p.practice ? t("Continue", "Continuar") : t("Play", "Jugar")) + " · " + (p.index + 1), "primary")}
 ${button("circuit", routeName + " #" + p.seed + " · " + (over() ? t("Result", "Resultado") : p.stage || p.tries !== lives ? p.stage + "/" + phases.length + " · ♥ " + p.tries : t("5 boards · 3 lives", "5 tableros · 3 vidas")), "tt-circuit")}
 ${button("menu", t("Main menu", "Menú principal"))}</div>`;
    root.scrollTop = 0;
  }
  function finish() {
    const success = p.stage === phases.length;
    root.innerHTML = `<div class="board-start tt-arena tt-score"><div class="eyebrow">${routeName} #${p.seed}</div>
 <h2>${success ? t("Circuit complete", "Circuito completo") : t("Out of lives", "Sin vidas")}</h2>
 <strong>${p.stage}/${phases.length} · ♥ ${p.tries}</strong>
 <p>${t("Best", "Récord")} · ${p.best}/${phases.length}</p>
 ${button("again", t("Play again", "Repetir circuito"), "primary")}
 ${button("shuffle", t("New circuit", "Nuevo circuito"))}
 ${button("map", t("Tactics", "Tácticas"))}</div>`;
    root.scrollTop = 0;
  }
  function start(nextMode: typeof mode, index = p.index, reset = false) {
    mode = nextMode;
    if (mode === "circuit" && over()) return finish();
    if (mode === "lesson" && (reset || p.index !== index)) {
      p.index = index;
      p.practice = "";
      p.help = false;
    }
    original =
      mode === "retry"
        ? missed!
        : mode === "lesson"
          ? lesson(p.index)
          : circuit(p.seed)[p.stage];
    const saved =
      mode === "retry" ? "" : mode === "lesson" ? p.practice : p.route;
    history = restore(original, saved);
    if (mode === "lesson") p.practice = history;
    if (mode === "circuit") p.route = history;
    solved = false;
    last = history ? Number(history.at(-1)) : undefined;
    focus = wrong = undefined;
    notice = "";
    save();
    draw();
    root.scrollTop = 0;
  }
  function objective() {
    const s = state();
    if (mode === "retry")
      return analysis(s).best > 0
        ? t("Find the win you missed.", "Encuentra la victoria que se escapó.")
        : t(
            "Save this position from defeat.",
            "Evita la derrota desde esta posición.",
          );
    const aim =
      analysis(s).best > 0
        ? t("Win against perfect play.", "Gana contra el rival perfecto.")
        : t(
            "Hold the draw until the board is full.",
            "Mantén el empate hasta llenar el tablero.",
          );
    if (mode === "circuit" || history) return aim;
    return [
      t(
        "Place the third mark in a row, column or diagonal.",
        "Pon la tercera ficha en una fila, columna o diagonal.",
      ),
      t(
        "Stop the next winning move, then hold the draw.",
        "Bloquea la victoria rival y mantén el empate.",
      ),
      t(
        "Create two winning squares, then finish.",
        "Crea dos amenazas de victoria y remata.",
      ),
      t(
        "Avoid a double threat and hold the draw.",
        "Evita el ataque doble y mantén el empate.",
      ),
      t(
        "Force a win in three moves of your own.",
        "Fuerza la victoria en tres turnos propios.",
      ),
    ][Math.floor(p.index / perGroup)];
  }
  function draw() {
    const s = state(),
      tour = mode === "circuit",
      practice = mode === "lesson";
    const heading = tour
      ? routeName + " #" + p.seed
      : practice
        ? group(Math.floor(p.index / perGroup))
        : t("Second chance", "Segunda oportunidad");
    const status = tour
      ? (solved ? p.stage : p.stage + 1) +
        "/" +
        phases.length +
        " · ♥ " +
        p.tries
      : practice
        ? p.index + 1 + "/" + levels
        : "";
    const tools = solved
      ? (mode === "retry"
          ? button("reset", t("Replay", "Repetir"))
          : button(
              "next",
              (tour && over()) || (practice && p.index === levels - 1)
                ? t("Results", "Resultados")
                : t("Next", "Siguiente"),
              "primary",
            )) + (practice ? button("reset", t("Retry", "Reintentar")) : "")
      : tour
        ? ""
        : button("hint", t("Hint", "Pista")) +
          button("reset", t("Retry", "Reintentar"));
    root.innerHTML = `<div class="match-area tt-arena"><div class="top-seat"><b>${heading}</b><span>${status}</span></div>
 <div class="surface">${rules.view(s, t)}</div>
 <div class="bottom-seat" data-side="${replay(original).turn}">${t("You", "Tú")} · ${glyph(replay(original).turn)} <span>${t("Perfect", "Perfecto")} · ${glyph(-replay(original).turn)}</span></div>
 <aside class="console"><div role="status">${notice || objective()}${writable ? "" : " · " + t("Not saved", "Sin guardar")}</div><div class="tt-tools">${tools}${button("map", t("Tactics", "Tácticas"))}</div></aside></div>`;
    styleBoard(root, s.b, last);
    if (wrong !== undefined || focus !== undefined)
      root
        .querySelector('[data-move="' + (wrong ?? focus) + '"]')
        ?.classList.add(wrong !== undefined ? "tt-bad" : "tt-focus");
    if (solved) {
      root.querySelector<HTMLElement>(".surface")!.inert = true;
      root
        .querySelector<HTMLElement>(".tt-tools button")!
        .focus({ preventScroll: true });
    }
  }
  function move(i: number, from?: number) {
    if (from !== undefined || solved || !root.querySelector(".match-area"))
      return;
    const s = state();
    if (s.b[i] !== 0) return;
    const { good } = analysis(s);
    focus = wrong = undefined;
    if (!good.includes(i)) {
      if (mode === "lesson") p.help = true;
      wrong = i;
      notice = coord(i) + " · " + explain(s, i, t);
      if (mode === "lesson" && p.index === 0)
        notice = t(
          "Look for two Xs in the top row.",
          "Busca dos X en la fila de arriba.",
        );
      cue("miss");
      if (mode === "circuit") p.tries--;
      save();
      if (mode === "circuit" && over()) return finish();
      draw();
      return;
    }
    const res = reply(s, i);
    history += String(i) + (res.cpu ?? "");
    last = res.cpu ?? i;
    if (res.state.end) {
      solved = true;
      const earned = !p.help;
      if (mode === "lesson") {
        p.done |= 1 << p.index;
        if (!p.help) p.stars |= 1 << p.index;
        p.practice = "";
        p.help = false;
      }
      if (mode === "circuit") {
        p.stage++;
        p.best = Math.max(p.stage, p.best);
        p.route = "";
      }
      notice =
        (mode === "lesson" && earned ? "★ " : "") +
        (res.state.tie
          ? t("Draw secured", "Empate asegurado")
          : t("You win", "Ganaste")) +
        " · " +
        coord(i);
      cue("pass");
    } else {
      if (mode === "lesson") p.practice = history;
      if (mode === "circuit") p.route = history;
      notice =
        describe(s, i, t) +
        " · " +
        t("Reply ", "Respuesta ") +
        coord(res.cpu!) +
        ". " +
        objective();
      cue(s.turn === 1 ? "x" : "o");
    }
    save();
    draw();
    stamp(root, ctx.reducedMotion);
  }
  function action(a: string) {
    if (a === "menu") return leave();
    if (a === "map") return map();
    if (a === "lesson") return start("lesson");
    if (a.startsWith("solve-")) return start("lesson", Number(a.slice(6)));
    if (a === "circuit") return start("circuit");
    if (a === "again" || a === "shuffle") {
      if (a === "shuffle") p.seed = (p.seed + 1) >>> 0;
      p.tries = lives;
      p.stage = 0;
      p.route = "";
      return start("circuit");
    }
    if (a === "reset" && mode !== "circuit") return start(mode, p.index, true);
    if (a === "hint" && mode !== "circuit" && !solved) {
      if (mode === "lesson") p.help = true;
      const s = state();
      wrong = undefined;
      focus = analysis(s).response;
      notice = coord(focus) + " · " + describe(s, focus, t);
      save();
      cue("hint");
      draw();
    }
    if (a === "next" && solved) {
      if (mode === "circuit") return start("circuit");
      if (p.index + 1 === levels) return map();
      start("lesson", p.index + 1, true);
    }
  }
  const unbind = controls(root, action, move);
  if (missed !== undefined) start("retry");
  else map();
  return unbind;
}
