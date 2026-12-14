import { check, legal, rules } from "../classics/rules/chess";
import { checker, range, square } from "../classics/table";
import type { Copy } from "./core";

// Legal opening lines generated locally. Each line ends immediately before the
// unique mate. Coordinates replay through the same engine as local chess.
const openings = [
  "a2a3f7f5h2h3d7d6g1f3c7c5e2e3e7e5g2g4g8f6g4g5c8e6g5f6d8f6f1b5b8d7b1c3e8f7f3e5f6e5d1h5f7f6h5h4g7g5c3d5e5d5h4d4c5d4b5d7d5h1e1e2d4d3e2d3h1e4d3c3",
  "h2h4d7d6g2g3b7b6g1h3a7a6h3g5b6b5g5h7b8d7h1g1f7f5e2e4f5e4d1h5g7g6",
  "a2a4d7d6g1f3b8d7b2b4g7g6d2d4f7f6a1a3b7b5e2e4b5a4c2c4d7c5b4c5c8g4d1a4c7c6a4c6e8f7f3e5f7e6",
  "f2f3g8h6b1c3c7c5c3b5h6g8b5d6e7d6b2b3d8h4g2g3h4h2a2a4",
  "f2f3g8f6g2g4b7b6h2h3f6g4d2d4g4h6b1c3e7e5c1e3h6g8d4e5d8h4e1d2h4e1d1e1g7g6e3b6f8h6e2e3h6e3b6e3a7a5a1c1g8f6e5f6d7d6e3f2e8d7f1b5c7c6",
  "g2g4f7f5g4f5c7c6f1h3h7h6c2c4e8f7c4c5b8a6e2e3f7e8f5f6g7f6",
  "g1f3b8c6g2g4c6b8f3g1e7e5f2f3",
  "g1h3b7b5f2f4h7h6e1f2b5b4h1g1g8f6f2e1e7e6e1f2f8c5d2d4f6e4f2e1d8h4h3f2",
  "e2e4f7f5g1f3b7b6h2h4h7h6g2g4b6b5e4f5b5b4d2d3e7e5d3d4e8f7f1c4f7e7c4g8h8g8f5f6e7d6c1h6e5d4d1d4d6e6",
  "b2b4b7b5c1b2c8b7b2c3c7c6c3d4b7a6d1c1f7f6e2e3d8c8h2h3e8f7f2f3h7h6e1e2f7e6d4a7c8d8f3f4e6f5g2g4f5g6f4f5g6g5",
  "e2e4e7e6b2b3f7f5d1h5e8e7c1a3c7c5h5g5e7f7g5g7f7g7a3b2g7f7f2f4d8h4e1d1h4f4e4f5",
  "d2d3f7f5c1f4a7a5e1d2g7g5c2c4h7h5d2e1g8f6f4c7f6g4b2b3d8c7g1f3g4f2f3g5f5f4b1d2f2d3e2d3f8g7d1h5e8f8",
  "g2g3g8f6e2e4b8c6g1e2g7g5f2f4g5f4b2b3h7h6b1c3f4g3h2h4b7b6c1b2c6e5h4h5",
  "d2d3c7c5f2f3e7e6h2h3d8h4e1d2h4h6f3f4h6f4d2c3",
  "d2d4b8c6g1h3g7g6e1d2f8h6e2e3h6e3f2e3g6g5d2e2e8f8b1c3c6d4e2f2d4c2h3g5a8b8d1d7c2e3g5h7h8h7d7d8f8g7d8d4g7h6d4e3h6h5",
  "b2b4b8a6b1c3g8f6c3a4b7b6f2f3c7c5g1h3c8b7c1a3a6c7a4b6e7e6b6a8d8a8b4c5b7f3d2d3a7a6h3g1c7b5e2f3a8f3d3d4f3g3h2g3f6g4c2c3f8c5h1h7b5d4h7h8c5f8",
  "g1h3d7d5a2a4c8d7b2b3a7a5g2g3d7h3h1g1g8f6d2d4c7c6f1h3d8b6d1d2h7h6b1c3f6e4h3d7e8d7c3d5b6b3d5f6g7f6d2a5b3b4c2c3e4f2a5f5d7e8",
  "h2h4a7a6e2e3h7h6d1g4f7f6",
  "b1a3d7d5a1b1e7e5g2g4b7b5a3b5c8b7b5c7d8c7f1g2f8a3h2h3a3b2a2a3b2a3c1a3c7c2d1c2f7f5c2c8e8f7g2d5f7f6",
  "f2f4h7h5f4f5g7g5d2d3h5h4b2b4b7b6g1h3h8h6a2a3c8b7h3g5b7c6g5e4h6h7e4f6g8f6c2c3f6g4e2e4f8h6d1g4h6d2c1d2h7h5",
  "d2d4f7f6c2c3b8c6g1h3g7g5h3g5f6g5a2a3b7b5d1d3c6b4d3h7d7d5h7h5e8d7h5h8b4c6c1g5a7a5h8h5c6d4c3d4a5a4e2e4d5e4f1b5c7c6h5g4d7e8b5c6c8d7",
  "f2f4e7e6a2a4b7b6g2g3c7c5d2d3g7g5f4g5c8a6h2h3g8h6a4a5d8g5c1d2",
  "g1f3b7b6f3h4g7g5b1a3g5h4a1b1c8a6a3c4f7f5c4b6c7b6e2e3b6b5",
  "b2b4a7a5b4a5a8a6a2a3a6a5d2d3b8a6g1f3a6c5b1c3c5d3e2d3a5e5e1d2h7h5c3d5e5e2d1e2g7g5e2e7g8e7",
  "c2c4d7d6d1a4d8d7a4a7h7h5a7b7a8a2b7c8d7c8e2e4c8a6e4e5d6e5g2g3a6c8b2b4c8f5f1h3f5b1h3d7b8d7a1a2b1e4e1f1e4c4f1g2g8h6h2h4c4c6g2f1c6a6f1g2a6f1g2h2",
  "b2b3g8f6h2h3g7g5f2f4b7b5f4g5b5b4d2d3a7a6e1d2f6e4d2e3e4g5h3h4g5h3d1d2f8h6e3f3h3g1f3g4d7d6g4h5c8g4h5h6g4e2d2b4e8d7b4d6d7d6h1g1d6e5h4h5d8d6h6g7",
  "d2d3g7g5e2e4a7a5d1d2a8a6b1c3h7h5c3a4a6g6d2g5f7f5",
  "a2a3h7h6g1f3b7b5f3g1e7e5b2b3f8a3a1a3g8f6f2f3f6e4g2g4",
  "h2h4h7h5e2e4f7f5e4f5g7g6b1a3g6f5d1h5h8h5f1e2h5h4h1h4b8c6",
  "g2g4b7b6f1g2f7f5e2e4h7h6e4e5f5g4g2f3h8h7f3g4c8a6g4f5a6b7",
  "b2b4d7d6a2a3d8d7h2h3d7h3g1h3a7a5c2c3a5b4d1a4a8a4a3b4g8f6a1a4c8g4e2e3d6d5f1b5b8d7",
  "h2h4h7h6h4h5b7b6c2c3c8a6d2d4a6c4c1h6c4e6h6g7d7d5g7h8e6g4b2b3d8c8h5h6f8h6h1h6g8h6d1c1e8f8c1h6f8g8",
  "d2d3a7a5d3d4a8a6g2g4a6g6c1g5g6b6g1f3a5a4b2b3b8c6c2c4b6b3g5h4c6d4h4e7d8e7f3d4e7b4b1c3b4b5c3a4b5b4a4c3b4c3d1d2c3a1d2d1",
  "g1h3f7f5g2g4f5f4b2b4b8a6b4b5h7h5h1g1a8b8g4h5e8f7h3g5f7e8b5a6d7d6b1c3h8h5f1g2h5g5g2b7",
  "d2d4c7c6b1c3d8b6c3b5c6b5g2g3b6a5c2c3a5a3d1c2a3c3c2c3d7d6",
  "h2h4c7c5c2c3h7h5b2b3d8a5g1f3a5a2h1h3a2d2c1d2b7b5f3d4c8b7f2f3b7f3d4f3d7d6f3g5e8d7a1a7a8a7g5f7d7c8f7d6c8c7d6e8c7d7d2g5d7e8d1d8e8f7h3f3f7g6",
  "c2c3f7f5d2d4f5f4e2e3h7h6d1h5g7g6",
  "g2g3h7h5h2h4a7a5c2c4h8h6d2d4e7e6c1h6d8h4d1c1a5a4h6g5f8d6c1e3d6b4b1c3h4d4e3e6f7e6a1c1b4c3g5d2",
  "h2h3e7e5f2f3b8c6c2c4d8h4g2g3",
  "d2d4b8a6g2g3g8f6f2f4b7b6d4d5f6e4f4f5f7f6c2c4e4g3c4c5b6b5c1e3g3e2e1e2h7h6e3h6a6b8d1d4g7g6d4f6g6f5",
  "h2h3e7e5g2g4g8f6h3h4f6g4e2e3d8h4d1g4h4f2e1d1",
  "e2e4g7g6d2d4f7f5g2g4f5g4e1e2f8g7b2b3g7d4d1e1b8c6e1b4c6b4b1a3d4a1c1g5a7a6g5c1b4c2a3c2e8f8c1h6f8e8h6f4c7c6e2d1e7e5f4g3a1c3g1f3d7d5e4d5d8d5f3d2",
  "e2e4e7e6f1d3g7g6d3f1g8e7c2c3a7a5f1b5b8a6b5d7c8d7d1f3b7b5f3f7e8f7d2d4d8e8g1f3f7g8f3g5d7c6g5h7c6e4h7f8h8h2g2g3e8f8e1g1",
  "f2f4b8a6h2h4h7h6a2a4f7f6d2d3b7b5e2e4a6c5d1h5g7g6",
  "f2f3b8a6e2e4a6b8e1e2c7c6g2g4d8b6f1h3b6f2e2d3f2f3d1f3a7a5f3f5d7d6",
  "g1h3g7g5b2b3g8h6c1b2d7d5h3g5c8e6b2a3c7c5g5f7e6g4f7d6d8d6d2d4b7b5d1c1g4c8d4c5d6c5c1h6c5f2e1d1f2e2d1c1e2c2c1c2c8f5c2b2f8g7h6g7f5g6",
  "c2c4b8c6b2b4d7d5c4d5e7e6d5e6c8e6e2e4c6e7d1a4e6d7a4d7d8d7b1c3d7d2c1d2e7g6c3d5f8b4d5c7e8d8c7e6d8e8e6g7e8e7d2b4e7d8e1c1d8c8d1d8c8c7g7e6c7b6",
  "g1f3a7a6e2e3g7g5f1a6f7f6f3g5b8a6",
  "f2f3h7h6c2c3a7a6b2b3f7f5d1c2b7b6d2d4c8b7c1h6h8h6c2f5h6h2",
  "e2e3c7c6h2h3d7d6d2d3c8h3g2g4d8a5b2b4a5b4c2c3b4c3b1d2c3d2c1d2h7h6g1h3a7a6d1b1a6a5d2a5a8a7f2f3a7a5b1b6a5g5b6c6b8d7",
  "e2e4e7e5d2d3f8e7f1e2e7b4c2c3g8e7c1g5b4c3b1c3h7h5e2h5e7g8h5f7e8f8f7g8h8h2d1f3f8e8",
  "a2a4h7h5f2f4g8f6d2d3c7c6h2h3g7g6b2b4f8h6e1f2h6f8b1d2f6e4d3e4f8g7d2f3g7d4d1d4h5h4",
  "g2g3g7g5e2e3f7f6",
  "h2h3e7e5b2b3c7c6f2f3d8h4g2g3",
  "c2c3b8a6d1c2d7d5c2h7b7b5h7g8h8h2g8f8e8f8g2g4h2f2",
  "a2a3b8a6e2e4a6b8a1a2g7g5d2d4f7f5",
  "f2f4e7e6a2a4f8d6b1c3g8f6a4a5f6d5e1f2d5c3h2h3d6c5f2g3c5f2g3f3c7c6a1a4g7g6b2c3d8a5f3g4",
  "g2g4d7d6g1f3c8g4b1a3a7a5c2c4d8c8d1a4e8d8a4a5g4f3a5c7d8c7a3b5c7d7h2h3d7e8h3h4f3c6b5d6e7d6h1h2a8a2a1a2c6f3c4c5c8c5f1h3",
  "d2d3c7c6e1d2d8a5d2e3a5c5e3e4c5b4e4f5b4c5f5e4c5e3f2e3f7f5e4f3d7d5d3d4e7e5a2a4e5e4f3g3f8d6g3h3f5f4h3h4d6e7h4h5",
  "c2c4e7e5b1c3g8h6h2h3f8a3f2f3a3b2c1b2d8h4g2g3",
  "a2a3g7g6d2d4g6g5c1g5g8h6b1d2f8g7g5h6g7e5a1b1e5h2f2f4",
  "d2d3a7a6f2f4e7e6g1h3d8h4e1d2h4f4d2c3",
  "b2b4g7g6f2f4f7f6g1f3d7d5f3g5f8g7c2c4c8h3c4d5d8d6d1a4d6d7a4a7h3g2a7b7a8a2b7b8d7c8",
  "g1f3a7a6f3h4g8f6f2f3d7d5e2e4f6g4f1a6d5e4d2d3b7a6f3g4d8d6c1g5d6b4b1c3b4b2c3e4b2c3e1f1c3d3f1e1d3d1a1d1c8e6e4d6e7d6d1d6h7h6",
];
export const tacticCount = openings.length;
const coordinate = (s: string) => (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97;
const en = (a: string) => a;
type Position = ReturnType<typeof rules.init>;
type Choice = { a: number; b: number };

function move(s: Position, { a, b }: Choice) {
  if (s.end || rules.play(s, a, en) !== 0 || rules.play(s, b, en) !== 1)
    throw Error("Invalid tactics move");
  s.steps++;
}

export function tacticPosition(day: number) {
  const line = openings[((day % tacticCount) + tacticCount) % tacticCount];
  const state = rules.init(0);
  for (let i = 0; i < line.length; i += 4)
    move(state, {
      a: coordinate(line.slice(i, i + 2)),
      b: coordinate(line.slice(i + 2, i + 4)),
    });
  return state;
}
export function matingMoves(state: Position) {
  return legal(state).filter((choice) => {
    const copy = structuredClone(state);
    copy.pick = -1;
    move(copy, choice);
    return !!copy.end && !copy.tie && check(copy);
  });
}

const key = "ats.tactics.v1";

export function mountTactics(
  host: HTMLElement,
  day: number,
  t: Copy,
  onSolved?: () => void,
) {
  const start = tacticPosition(day);
  const order = range(64);
  const white = start.turn === 1;
  if (!white) order.reverse();
  const side = white ? t("Ivory", "Marfil") : t("Onyx", "Ónix");
  const label = t("Chess · Mate in one", "Ajedrez · Mate en una");
  const moves = legal(start);
  const title =
    t("Play as ", "Juegas con ") +
    side +
    ". " +
    t("Find checkmate in one move.", "Encuentra el mate en una jugada.");
  let completed = false;
  try {
    completed = Number(localStorage.getItem(key) ?? -1) === day;
  } catch {}
  let current = structuredClone(start);
  let cursor = order.findIndex((i) => current.b[i] * start.turn > 0);
  host.innerHTML = `<div class="tactic-wrap">
    <div class="tactic-copy"><h2>${label}</h2><p>${title}</p>
    <strong role="status" aria-live="polite"></strong>
    <button type="button"></button></div>
    <svg class="tactic-board" role="group" aria-label="${label}" viewBox="0 0 512 512"></svg>
    </div>`;
  const status = host.querySelector<HTMLElement>('[role="status"]')!;
  const board = host.querySelector<SVGSVGElement>(".tactic-board")!;
  const hint = host.querySelector<HTMLButtonElement>("button")!;
  const cell = (index: number) =>
    board.querySelector<SVGGElement>(`[data-square="${order[index]}"]`)!;
  function render(message: string, focus = false) {
    // Reuse the actual ATS chess art and translated square descriptions.
    const source = document.createElement("template");
    source.innerHTML = rules.view(current, t);
    const buttons = source.content.querySelectorAll("button");
    const options = moves.filter((m) => m.a === current.pick).map((m) => m.b);
    board.innerHTML = order
      .map((i, j) => {
        const x = j % 8,
          y = Math.floor(j / 8);
        const button = buttons[i];
        const chosen = current.pick === i,
          target = options.includes(i);
        const dark = checker(i, 8) === "dark";
        const color = chosen
          ? "#ff9a49"
          : current.end && current.last.includes(i)
            ? "#ffca6c"
            : dark
              ? "#32877e"
              : "#f5dfbb";
        const v = current.b[i],
          art = button.querySelector("svg")?.innerHTML ?? "";
        const labelColor =
          dark && !chosen && !(current.end && current.last.includes(i))
            ? "#fff"
            : "#191b23";
        return `<g stroke="none" role="button" aria-label="${button.getAttribute("aria-label")}" aria-pressed="${chosen}" data-square="${i}" tabindex="${j === cursor ? 0 : -1}" transform="translate(${x * 64} ${y * 64})">
        <rect width="64" height="64" fill="${color}"/>
        ${x === 0 ? `<text x="2" y="13" fill="${labelColor}" font-size="14" font-weight="var(--weight-emphasis)">${square(i, 8)[1]}</text>` : ""}
        ${y === 7 ? `<text x="61" y="61" text-anchor="end" fill="${labelColor}" font-size="14" font-weight="var(--weight-emphasis)">${square(i, 8)[0]}</text>` : ""}
        ${art ? `<g transform="translate(3 3) scale(.905)" fill="${v > 0 ? "#fff4cf" : "#242036"}" stroke="${v > 0 ? "#573223" : "#09091a"}" stroke-width="2.6">${art}</g>` : ""}
        ${target ? `<circle cx="32" cy="32" r="${v ? 28 : 9}" stroke="${v ? "#b52715" : "#a7fce7"}" stroke-width="3" fill="${v ? "none" : "#082f37"}"/>` : ""}
        </g>`;
      })
      .join("");
    status.textContent = message;
    hint.textContent = current.end
      ? t("Practice again", "Volver a practicar")
      : t("Show the piece", "Mostrar la pieza");
    if (focus) cell(cursor).focus({ preventScroll: true });
  }
  const solved = t("✓ Checkmate!", "✓ ¡Jaque mate!");
  function select(index: number, focus: boolean) {
    if (current.end) return;
    cursor = index;
    const i = order[index];
    if (current.b[i] * current.turn > 0) {
      current.pick = current.pick === i ? -1 : i;
      const options = moves.filter((m) => m.a === current.pick);
      render(
        current.pick < 0
          ? t("Choose a piece", "Elige una pieza")
          : options.length
            ? t("Choose a destination", "Elige destino")
            : t("This piece cannot move", "Esta pieza no puede moverse"),
        focus,
      );
      return;
    }
    const valid = moves.find((m) => m.a === current.pick && m.b === i);
    if (!valid) {
      render(
        current.pick < 0
          ? t("Choose a piece", "Elige una pieza")
          : t("Illegal move", "Jugada no válida"),
        focus,
      );
      return;
    }
    const next = structuredClone(start);
    move(next, valid);
    if (!next.end || next.tie) {
      render(
        check(next)
          ? t("Check! There is an escape.", "¡Jaque! Hay una escapatoria.")
          : t(
              "Legal move, but no mate. Try again.",
              "Jugada válida, sin mate. Intenta otra.",
            ),
        focus,
      );
      return;
    }
    current = next;
    render(solved, focus);
    if (!completed) {
      completed = true;
      try {
        if (Number(localStorage.getItem(key) ?? -1) < day)
          localStorage.setItem(key, String(day));
      } catch {}
      onSolved?.();
    }
  }
  board.onclick = (e) => {
    const node = (e.target as Element).closest("[data-square]");
    if (node)
      select(order.indexOf(Number(node.getAttribute("data-square"))), true);
  };
  board.onkeydown = (e) => {
    const { key } = e;
    if (
      ![
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        " ",
        "Enter",
      ].includes(key)
    )
      return;
    e.stopPropagation();
    e.preventDefault();
    if (key === " " || key === "Enter") {
      if (!e.repeat) select(cursor, true);
      return;
    }
    if (key === "ArrowLeft" && cursor % 8 > 0) cursor--;
    if (key === "ArrowRight" && cursor % 8 < 7) cursor++;
    if (key === "ArrowDown" && cursor < 56) cursor += 8;
    if (key === "ArrowUp" && cursor >= 8) cursor -= 8;
    board.querySelector('[tabindex="0"]')?.setAttribute("tabindex", "-1");
    cell(cursor).setAttribute("tabindex", "0");
    cell(cursor).focus({ preventScroll: true });
  };
  hint.onclick = () => {
    if (current.end) {
      current = structuredClone(start);
      render(t("Practice", "Práctica"), true);
    } else {
      const [answer] = matingMoves(start);
      current.pick = answer.a;
      cursor = order.indexOf(answer.a);
      render(
        t("Move the piece on ", "Mueve la pieza en ") + square(answer.a, 8),
        true,
      );
    }
  };
  render(
    completed
      ? t("✓ Solved today · Practice", "✓ Resuelto hoy · Práctica")
      : t("Choose a piece", "Elige una pieza"),
  );
}
