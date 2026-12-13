import { studyPosition } from "./position";
import { rules, type S } from "../../classics/rules/chess";
import { tacticCount, tacticPosition, matingMoves } from "../../kit/tactics";
import { square } from "../../classics/table";
import type { Copy } from "../../kit/core";
import studies from "./studies.json";

type Study = { kind: string; line: number[][]; start: S };
export const puzzleCount = tacticCount + studies.length;
const storeKey = "ats.chess.training.1";
export function puzzleAt(index: number): Study {
  if (index < tacticCount) {
    const start = tacticPosition(index);
    const [move] = matingMoves(start);
    return { kind: "mate1", start, line: [[move.a, move.b]] };
  }
  const { turn, kind, pieces, line } = studies[index - tacticCount];
  const start = studyPosition(turn, pieces);
  return { kind, start, line };
}

const descriptions: Record<string, [string, string, string, string]> = {
  mate1: [
    "Mate in one",
    "Mate en una",
    "Find the only immediate checkmate.",
    "Encuentra el único mate inmediato.",
  ],
  loose: [
    "Loose piece",
    "Pieza suelta",
    "Take the queen without exposing the capturing piece.",
    "Captura la dama sin dejar la pieza en peligro.",
  ],
  fork: [
    "Knight fork",
    "Doble de caballo",
    "Give check and attack the queen with the same knight.",
    "Da jaque y ataca la dama con el mismo caballo.",
  ],
  pin: [
    "Absolute pin",
    "Clavada",
    "Pin the knight to its king with a safe rook move.",
    "Clava el caballo contra su rey sin arriesgar la torre.",
  ],
  skewer: [
    "Skewer",
    "Enfilada",
    "Check with the rook so the king shields its queen.",
    "Da jaque con la torre dejando la dama detrás del rey.",
  ],
  double: [
    "Double attack",
    "Ataque doble",
    "Attack both rooks with your bishop from a safe square.",
    "Ataca ambas torres con el alfil desde una casilla segura.",
  ],
  discovery: [
    "Discovered check",
    "Jaque descubierto",
    "Take the knight with your bishop to reveal a rook check.",
    "Captura el caballo con tu alfil para descubrir el jaque de la torre.",
  ],
  promotion: [
    "Promotion",
    "Coronación",
    "Promote the pawn to give immediate checkmate.",
    "Corona el peón y da mate de inmediato.",
  ],
  defense: [
    "Only defense",
    "Única defensa",
    "Your king is in check. Find the only legal reply.",
    "Estás en jaque. Encuentra la única respuesta legal.",
  ],
  mate2: [
    "Endgame · Mate in two",
    "Final · Mate en dos",
    "Force mate with the queen. We play the defense.",
    "Fuerza el mate con la dama. Jugamos la defensa.",
  ],
  mate3: [
    "Endgame · Mate in three",
    "Final · Mate en tres",
    "Force mate with the rook. We play the defense.",
    "Fuerza el mate con la torre. Jugamos la defensa.",
  ],
};
const kindAt = (n: number) =>
  n < tacticCount ? "mate1" : studies[n - tacticCount].kind;
const coord = (n: number) => square(n, 8);
const valid = (x: unknown): x is number =>
  Number.isInteger(x) && Number(x) >= 0 && Number(x) < puzzleCount;
function ledger() {
  const fallback = {
    done: [] as number[],
    assisted: [] as number[],
    recent: [] as number[],
    streak: 0,
    best: 0,
    index: 0,
  };
  try {
    const data = JSON.parse(localStorage.getItem(storeKey) ?? "null");
    if (!data) return fallback;
    const ids = (arr: unknown) =>
      Array.isArray(arr) ? [...new Set(arr.filter(valid))] : [];
    return {
      done: ids(data.done),
      assisted: ids(data.assisted),
      recent: ids(data.recent).slice(0, 10),
      index: valid(data.index) ? data.index : 0,
      streak: valid(data.streak - 1) ? Number(data.streak) : 0,
      best: valid(data.best - 1) ? Number(data.best) : 0,
    };
  } catch {
    return fallback;
  }
}
export function mountPuzzles(
  container: HTMLElement,
  t: Copy,
  exit: () => void,
  onSolve?: (count: number, clean: boolean) => void,
  cue?: (event: "move" | "solved" | "error") => void,
) {
  const profile = ledger();
  const label = (index: number) => {
    const [en, es] = descriptions[kindAt(index)];
    return t(en, es);
  };
  const ctrl = new AbortController();
  const opts = { signal: ctrl.signal };
  const root = document.createElement("section");
  root.className = "study-lab";
  container.replaceChildren(root);
  const today = () => Math.floor(Date.now() / 86400000) % tacticCount;
  const title = t("Chess training", "Entrena ajedrez");
  root.innerHTML = `<div class="study-grid">
 <header><button data-do="exit" aria-label="${t("Back", "Volver")}">←</button><b>${title}</b><button data-do="today">${t("Daily", "Del día")}</button></header>
 <div class="study-picker"><button data-do="prev" aria-label="${t("Previous", "Anterior")}">‹</button>
 <select aria-label="${t("Puzzle", "Problema")}"></select>
 <button data-do="next" aria-label="${t("Next", "Siguiente")}">›</button></div>
 <p class="study-goal"></p><div class="study-board"></div>
 <div class="study-under"><div class="study-feedback" role="status" aria-live="polite"></div>
 <div class="study-actions"><button data-do="hint">${t("Hint", "Pista")}</button><button data-do="retry">${t("Retry", "Repetir")}</button><button data-do="show"></button></div>
 <details><summary></summary><small></small><div class="study-recent"></div></details></div>
 </div>`;
  const get = <T extends HTMLElement = HTMLElement>(sel: string) =>
    root.querySelector<T>(sel)!;
  const board = get(".study-board"),
    msg = get(".study-feedback"),
    select = get<HTMLSelectElement>("select");
  const options = Array.from(
    { length: puzzleCount },
    (_, i) => new Option("", String(i)),
  );
  const groups = new Map<string, HTMLOptGroupElement>();
  for (const [index, option] of options.entries()) {
    const kind = kindAt(index);
    if (!groups.has(kind)) {
      const group = document.createElement("optgroup");
      group.label = label(index);
      groups.set(kind, group);
      select.append(group);
    }
    groups.get(kind)!.append(option);
  }
  let n = 0,
    item: Study,
    current: S,
    step = 0,
    finished = false,
    demo = false,
    hint = false;
  function update() {
    profile.index = n;
    try {
      localStorage.setItem(storeKey, JSON.stringify(profile));
    } catch {}
    options.forEach(
      (o, i) =>
        (o.textContent =
          (profile.done.includes(i) ? "✓ " : "") + (i + 1) + " · " + label(i)),
    );
    select.value = String(n);
    get("summary").textContent =
      `${profile.done.length}/${puzzleCount} ${t("solved", "resueltos")} · ${t("Streak", "Racha")} ${profile.streak}`;
    get("small").textContent =
      t("Best unassisted streak", "Mejor racha sin ayuda") +
      " · " +
      profile.best +
      " · " +
      t("Recent wins", "Últimos aciertos");
    get(".study-recent").innerHTML = profile.recent
      .map((i) => `<button data-jump="${i}">${i + 1}</button>`)
      .join("");
  }
  function markHelp() {
    if (!profile.done.includes(n) && !profile.assisted.includes(n)) {
      profile.assisted.push(n);
      profile.streak = 0;
      update();
    }
  }
  function render(note: string, focus = false) {
    board.innerHTML = rules.view(current, t);
    const grid = get(".study-board .cells");
    const cells = Array.from(grid.querySelectorAll("button"));
    if (cells.length === 64) {
      if (item.start.turn === -1) cells.reverse();
      grid.replaceChildren(...cells);
      cells.forEach((el, j) => {
        const i = Number(el.dataset.move);
        el.removeAttribute("data-coord");
        if (j % 8 === 0) el.dataset.rank = coord(i)[1];
        if (j >= 56) {
          const file = document.createElement("span");
          file.className = "study-file";
          file.textContent = coord(i)[0];
          file.setAttribute("aria-hidden", "true");
          el.append(file);
        }
        if (hint && !finished && item.line[step][0] === i)
          el.classList.add("study-hint");
        el.disabled = finished || demo;
      });
    }
    if (focus) {
      const i = current.pick >= 0 ? current.pick : current.last[1];
      (
        board.querySelector<HTMLButtonElement>('[data-move="' + i + '"]') ??
        cells[0]
      )?.focus({ preventScroll: true });
    }
    msg.textContent = note;
    msg.classList.toggle("study-success", finished && !demo);
    get<HTMLButtonElement>('[data-do="hint"]').disabled = finished || demo;
    get('[data-do="show"]').textContent = finished
      ? demo
        ? t("Try it", "Probar")
        : t("Next →", "Siguiente →")
      : demo
        ? t("Step →", "Paso →")
        : t("Solution", "Solución");
  }
  function load(index: number) {
    n = (index + puzzleCount) % puzzleCount;
    item = puzzleAt(n);
    current = structuredClone(item.start);
    root.scrollTop = 0;
    step = 0;
    demo = false;
    hint = false;
    finished = false;
    const [, , en, es] = descriptions[item.kind];
    get(".study-goal").textContent = t(en, es);
    update();
    render(
      (current.turn > 0 ? t("White", "Blancas") : t("Black", "Negras")) +
        " · " +
        t("Your move", "Tu turno"),
    );
  }
  function follow() {
    current.pick = -1;
    current.promote = -1;
    const move = item.line[step++];
    for (const i of move) rules.play(current, i, t);
    finished = step === item.line.length;
    return coord(move[0]) + " → " + coord(move[1]);
  }
  function play(i: number, focus: boolean) {
    if (demo || finished) return;
    const candidate = structuredClone(current);
    const outcome = rules.play(candidate, i, t);
    if (outcome < 0) {
      cue?.("error");
      render(t("Not a legal move", "Movimiento ilegal"), focus);
      return;
    }
    if (outcome === 0) {
      current = candidate;
      render(rules.hint(current, t), focus);
      return;
    }
    const expected = item.line[step];
    if (
      candidate.last[0] !== expected[0] ||
      candidate.last[1] !== expected[1] ||
      (expected.length === 3 && i !== expected[2])
    ) {
      markHelp();
      current.pick = -1;
      current.promote = -1;
      cue?.("error");
      render(t("Try another move", "Prueba otra jugada"), focus);
      return;
    }
    current = candidate;
    step++;
    hint = false;
    if (step < item.line.length) {
      cue?.("move");
      const reply = follow();
      render(t("Reply", "Respuesta") + " · " + reply, focus);
    } else {
      finished = true;
      cue?.("solved");
      const clean = !profile.assisted.includes(n);
      if (!profile.done.includes(n)) {
        profile.done.push(n);
        if (clean) profile.streak++;
        profile.best = Math.max(profile.best, profile.streak);
        profile.recent = [n, ...profile.recent].slice(0, 10);
        update();
        onSolve?.(profile.done.length, clean);
      }
      render("✓ " + label(n) + " · " + t("Solved", "Resuelto"));
      if (focus) get('[data-do="show"]').focus();
    }
  }
  root.addEventListener(
    "click",
    (event) => {
      const el = (event.target as Element).closest<HTMLElement>("button");
      if (!el) return;
      const { move, do: action, jump } = el.dataset;
      if (move !== undefined) return play(+move, event.detail === 0);
      if (jump !== undefined && valid(+jump)) return load(+jump);
      switch (action) {
        case "exit":
          ctrl.abort();
          exit();
          break;
        case "next":
          load(n + 1);
          break;
        case "prev":
          load(n - 1);
          break;
        case "today":
          load(today());
          break;
        case "retry":
          load(n);
          break;
        case "hint": {
          if (finished || demo) break;
          markHelp();
          hint = true;
          const first = item.line[step][0];
          current.pick = first;
          current.promote = -1;
          render(t("Start on ", "Empieza en ") + coord(first));
          break;
        }
        case "show": {
          if (finished) {
            load(demo ? n : n + 1);
            break;
          }
          if (!demo) {
            markHelp();
            step = 0;
            current = structuredClone(item.start);
            demo = true;
            hint = false;
          }
          const move = follow();
          render(
            t("Solution", "Solución") +
              " · " +
              step +
              "/" +
              item.line.length +
              " · " +
              move,
          );
          break;
        }
      }
    },
    opts,
  );
  select.addEventListener(
    "change",
    () => {
      if (valid(+select.value)) load(+select.value);
    },
    opts,
  );
  board.addEventListener(
    "keydown",
    (e) => {
      const cells = Array.from(board.querySelectorAll("button"));
      const index = cells.indexOf(e.target as HTMLButtonElement);
      const stride = cells.length === 64 ? 8 : 4;
      const delta: Record<string, number> = {
        ArrowUp: -stride,
        ArrowDown: stride,
        ArrowLeft: -1,
        ArrowRight: 1,
      };
      if (index < 0 || !Object.hasOwn(delta, e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      cells[(index + cells.length + delta[e.key]) % cells.length].focus();
    },
    opts,
  );
  load(profile.index);
  return () => {
    ctrl.abort();
    root.remove();
  };
}
