import { rules } from "../../classics/rules/chess";
import { square } from "../../classics/table";
import type { Copy } from "../../kit/core";
import { read, store, palettes, type Options } from "../config";
import { controls } from "../controls";
import { parsePgn, replay } from "./notation";
import { stylePieces } from "./art";

type Text = [string, string];
type Lesson = {
  id: string;
  name: Text;
  black?: boolean;
  line: string;
  steps: Text[];
};
const center: Text = [
  "Take the center with your king’s pawn.",
  "Ocupa el centro con el peón de rey.",
];
const queen: Text = [
  "Advance the queen’s pawn two squares.",
  "Avanza dos casillas el peón de dama.",
];
const knight: Text = [
  "Attack e5 with your king’s knight.",
  "Ataca e5 con el caballo de rey.",
];
const castle: Text = [
  "Castle short to protect your king.",
  "Enroca en corto para proteger al rey.",
];
const challenge: Text = [
  "Challenge the pawn on d5 with your c-pawn.",
  "Ataca el peón de d5 con el peón de la columna c.",
];
const pressure: Text = [
  "Attack e4 with your king’s knight.",
  "Ataca e4 con el caballo de rey.",
];
export const lessons: Lesson[] = [
  {
    id: "italian",
    name: ["Italian Game", "Apertura italiana"],
    line: "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O",
    steps: [
      center,
      knight,
      [
        "Aim your bishop at the weak f7 pawn.",
        "Apunta el alfil al peón débil de f7.",
      ],
      castle,
    ],
  },
  {
    id: "spanish",
    name: ["Ruy Lopez", "Apertura española"],
    line: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4",
    steps: [
      center,
      knight,
      [
        "Attack the knight defending e5 with your bishop.",
        "Ataca con el alfil al caballo que defiende e5.",
      ],
      [
        "Retreat one square and keep pressure on c6.",
        "Retrocede una casilla y mantén la presión sobre c6.",
      ],
    ],
  },
  {
    id: "scotch",
    name: ["Scotch Game", "Apertura escocesa"],
    line: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4",
    steps: [
      center,
      knight,
      [
        "Open the center with the queen’s pawn.",
        "Abre el centro con el peón de dama.",
      ],
      ["Recapture on d4 with a knight.", "Recupera en d4 con un caballo."],
    ],
  },
  {
    id: "gambit",
    name: ["Queen’s Gambit", "Gambito de dama"],
    line: "d4 d5 c4 e6 Nc3 Nf6 Bg5",
    steps: [
      queen,
      challenge,
      [
        "Develop a knight to add pressure on d5.",
        "Desarrolla un caballo para presionar d5.",
      ],
      [
        "Pin the knight to the queen with your bishop.",
        "Clava el caballo contra la dama con el alfil.",
      ],
    ],
  },
  {
    id: "sicilian",
    name: ["Sicilian Defense", "Defensa siciliana"],
    black: true,
    line: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6",
    steps: [
      [
        "Control d4 from the flank with your c-pawn.",
        "Controla d4 desde el flanco con el peón de c.",
      ],
      [
        "Move the d-pawn one square to cover e5.",
        "Avanza una casilla el peón de d para cubrir e5.",
      ],
      [
        "Trade your c-pawn for a central pawn.",
        "Cambia tu peón de c por un peón central.",
      ],
      pressure,
    ],
  },
  {
    id: "french",
    name: ["French Defense", "Defensa francesa"],
    black: true,
    line: "e4 e6 d4 d5 e5 c5 c3 Nc6",
    steps: [
      [
        "Prepare d5 by moving the e-pawn one square.",
        "Prepara d5 avanzando una casilla el peón de e.",
      ],
      ["Challenge e4 with your queen’s pawn.", "Ataca e4 con el peón de dama."],
      [
        "Strike at the base of the chain on d4 with a pawn.",
        "Ataca la base de la cadena en d4 con un peón.",
      ],
      [
        "Develop your queen’s knight to attack d4.",
        "Desarrolla el caballo de dama para atacar d4.",
      ],
    ],
  },
  {
    id: "caro",
    name: ["Caro-Kann", "Defensa Caro-Kann"],
    black: true,
    line: "e4 c6 d4 d5 e5 Bf5 Nf3 e6",
    steps: [
      ["Support d5 with your c-pawn.", "Apoya d5 con el peón de c."],
      ["Challenge e4 with your queen’s pawn.", "Ataca e4 con el peón de dama."],
      [
        "Develop the light-squared bishop to f5 before closing the diagonal.",
        "Lleva el alfil de casillas blancas a f5 antes de cerrar la diagonal.",
      ],
      ["Secure d5 with your e-pawn.", "Afianza d5 con el peón de e."],
    ],
  },
  {
    id: "indian",
    name: ["King’s Indian Defense", "Defensa india de rey"],
    black: true,
    line: "d4 Nf6 c4 g6 Nc3 Bg7 e4 O-O",
    steps: [
      ["Control e4 with a knight.", "Controla e4 con un caballo."],
      ["Make room for your bishop on g7.", "Deja sitio al alfil en g7."],
      [
        "Place the bishop on the long diagonal.",
        "Coloca el alfil en la gran diagonal.",
      ],
      castle,
    ],
  },
];
const key = "ats.chess.openings.1";
const cursor = key + ".current";
function progress() {
  const data = read<Record<string, number>>(key, {});
  return Object.fromEntries(
    lessons.map((l) => {
      const n = data[l.id];
      return [
        l.id,
        Number.isInteger(n) && n >= 0 && n <= l.steps.length ? n : 0,
      ];
    }),
  );
}
export function openingScore(data = progress()) {
  return (
    lessons.filter((l) => data[l.id] === l.steps.length).length +
    "/" +
    lessons.length
  );
}

export function openings(
  root: HTMLElement,
  t: Copy,
  o: Options,
  exit: () => void,
  notes: (n: number[]) => void,
) {
  const data = progress();
  let active = lessons[0],
    index = 0,
    step = 0,
    ply = 0;
  let states: ReturnType<typeof replay>,
    moves: number[][],
    state: (typeof states)[number];
  let assisted = false,
    saved = true;
  const select = (i: number, retry = false) => {
    active = lessons[i];
    index = i;
    store(cursor, active.id);
    const parsed = parsePgn(active.line);
    moves = parsed.moves;
    states = replay(parsed.start, moves);
    step = retry ? 0 : data[active.id];
    reset();
  };
  function reset() {
    ply = step * 2 + Number(!!active.black);
    state = structuredClone(states[Math.min(ply, moves.length)]);
    assisted = false;
    paint();
  }
  function paint(message = "") {
    const done = step === active.steps.length;
    const target = moves[ply];
    const cue = done
      ? t("Line complete", "Línea completada")
      : t(...active.steps[step]);
    const hint =
      assisted && !done ? target.map((i) => square(i, 8)).join(" → ") : "";
    const line = active.line.split(" ").slice(0, ply).join(" ");
    root.innerHTML = `<div class="match-area lesson"><div data-turn="${state.turn}" class="surface ${active.black ? "flip" : ""}">${rules.view(state, t)}</div>
 <aside class="console"><div class="choice-row"><label>${t("Openings", "Aperturas")} · ${openingScore(data)}<select id="opening">${lessons.map((l, i) => `<option value="${i}" ${index === i ? "selected" : ""}>${data[l.id] === l.steps.length ? "✓ " : ""}${t(...l.name)}</option>`).join("")}</select></label></div>
 <div class="guidance" role="status"><b>${active.black ? t("Black", "Negras") : t("White", "Blancas")} · ${Math.min(step + 1, active.steps.length)}/${active.steps.length}</b>
 <p>${cue} ${hint}</p><small>${!saved ? t("Not saved", "Sin guardar") : message || line || t("Play the first move", "Haz la primera jugada")}</small></div>
 <div class="lesson-tools"><button id="back">${t("Menu", "Menú")}</button><button id="again">${t("Retry", "Repetir")}</button>${done ? `<button id="next">${t("Next", "Siguiente")}</button>` : `<button id="hint">${t("Hint", "Pista")}</button>`}</div></aside></div>`;
    stylePieces(root, o.pieces);
    if (active.black)
      root.querySelectorAll<HTMLElement>("[data-move]").forEach((el) => {
        const i = +el.dataset.move!,
          n = 63 - i;
        delete el.dataset.coord;
        if (n % 8 === 0 || n >= 56)
          el.dataset.coord = square(i, 8)[n % 8 === 0 ? 1 : 0];
      });
    if (assisted && !done)
      for (const i of target)
        root
          .querySelector('[data-move="' + i + '"]')
          ?.classList.add("suggested");
  }
  function move(i: number, from?: number) {
    if (step === active.steps.length) return;
    if (from !== undefined) {
      if (state.b[from] * state.turn <= 0) return;
      state.pick = from;
    }
    const s = structuredClone(state);
    const r = rules.play(s, i, t);
    if (r === 0) {
      state = s;
      return paint();
    }
    if (r < 0 || s.last.some((v, j) => v !== moves[ply][j])) {
      notes([155]);
      state.pick = -1;
      return paint(
        r < 0
          ? t("Illegal move. Try again.", "Jugada ilegal. Inténtalo de nuevo.")
          : t(
              "Legal, but try the idea above.",
              "Es legal. Prueba la idea de arriba.",
            ),
      );
    }
    step++;
    data[active.id] = Math.max(data[active.id], step);
    saved = store(key, data);
    notes(step === active.steps.length ? [392, 494, 587] : [385, 510]);
    reset();
  }
  const colors = palettes[o.palette];
  root.style.setProperty("--light", colors[2]);
  root.style.setProperty("--dark", colors[3]);
  root.dataset.pieces = String(o.pieces);
  const last = read(cursor, "");
  const pending = lessons.findIndex(
    (l) => l.id === last && data[l.id] < l.steps.length,
  );
  select(
    pending >= 0
      ? pending
      : Math.max(
          0,
          lessons.findIndex((l) => data[l.id] < l.steps.length),
        ),
  );
  root.onchange = (e) => {
    const el = e.target as HTMLSelectElement;
    if (el.id === "opening") {
      select(+el.value);
      root.querySelector<HTMLElement>("#opening")?.focus();
    }
  };
  const dispose = controls(
    root,
    (a) => {
      if (a === "back") return exit();
      if (a === "next") select((index + 1) % lessons.length);
      if (a === "again") select(index, true);
      if (a === "hint") {
        assisted = true;
        paint();
      }
    },
    move,
  );
  return () => {
    root.onchange = null;
    dispose();
  };
}
