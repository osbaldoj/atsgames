import type { Copy } from "../kit/core";
import games from "./manifest.json";

export type Mode = "cpu" | "local" | "study";
export type Board = {
  levels: number[];
  grid?: number[];
  drag?: boolean;
  colors?: string[][];
  rotate?: boolean;
  clock?: boolean;
};
export const catalog: Record<string, Board> = games;
export const profiles = [
  {
    name: "Pip",
    color: "#54d7be",
    level: ["Beginner", "Principiante"],
    style: [
      "Curious, loves collecting pieces.",
      "Curioso, le encanta capturar.",
    ],
    ms: 140,
  },
  {
    name: "Luna",
    color: "#b795fa",
    level: ["Easy", "Fácil"],
    style: ["Careful, prefers protection.", "Prudente, prefiere proteger."],
    ms: 220,
  },
  {
    name: "Bolt",
    color: "#ff8446",
    level: ["Medium", "Medio"],
    style: ["Lively, takes the initiative.", "Impulsivo, toma la iniciativa."],
    ms: 320,
  },
  {
    name: "Sage",
    color: "#d4c176",
    level: ["Advanced", "Avanzado"],
    style: [
      "Patient, builds a strong position.",
      "Paciente, consolida su posición.",
    ],
    ms: 460,
  },
  {
    name: "Nova",
    color: "#65bafd",
    level: ["Expert", "Experto"],
    style: ["An eye for tactical chances.", "Atenta a las tácticas."],
    ms: 640,
  },
  {
    name: "Orion",
    color: "#e690cb",
    level: ["Master", "Maestro"],
    style: ["Balances attack and defense.", "Equilibra ataque y defensa."],
    ms: 930,
  },
  {
    name: "Singularity",
    color: "#ffba65",
    level: ["Maximum", "Máximo"],
    style: [
      "The toughest rival in the arcade.",
      "El rival más exigente de la sala.",
    ],
    ms: 1350,
  },
];
export const palettes = [
  ["Classic", "Clásico", "#e5e6d3", "#46776b"],
  ["Walnut", "Nogal", "#f2d4a0", "#946442"],
  ["Marble", "Mármol", "#eae9e9", "#78818f"],
  ["Midnight", "Medianoche", "#8895ba", "#343557"],
  ["Lagoon", "Laguna", "#d7eaf4", "#4677a2"],
  ["Mono", "Mono", "#ececec", "#808080"],
  ["ATS", "ATS", "#f2d8b5", "#aa5337"],
  ["Contrast", "Contraste", "#fffae2", "#294060"],
];
export const styles = [
  ["Classic", "Clásicas"],
  ["Ink", "Tinta"],
  ["Orbit", "Órbita"],
];
export const times = [
  [0, 0],
  [1, 0],
  [2, 1],
  [3, 0],
  [5, 0],
  [5, 3],
  [10, 0],
  [15, 10],
  [30, 0],
];
export function colorName(board: Board, sign: number, t: Copy) {
  const pair =
    board.colors?.[+(sign < 0)] ??
    (sign > 0 ? ["Ivory", "Marfil"] : ["Onyx", "Ónix"]);
  return t(pair[0], pair[1]);
}
export function difficulty(id: string, index: number, t: Copy) {
  const b = catalog[id],
    p = profiles[b.levels[index]];
  return id === "three-in-row"
    ? [
        t("Beginner", "Principiante"),
        t("Casual", "Casual"),
        t("Smart", "Hábil"),
        t("Perfect", "Perfecto"),
      ][index]
    : t(p.level[0], p.level[1]);
}
export type Options = {
  mode: Mode;
  level: number;
  side: number;
  palette: number;
  pieces: number;
  minutes: number;
  extra: number;
  rotate: boolean;
  hints: boolean;
  sound: boolean;
  names: string[];
  series: number;
};
export const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const limit = (v: unknown, max: number, fallback = 0) =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max
    ? v
    : fallback;
export function settings(b: Board, source: Partial<Options> = {}): Options {
  const o = source || {};
  return {
    mode: o.mode === "local" || o.mode === "study" ? o.mode : "cpu",
    level: limit(o.level, b.levels.length - 1, 1),
    side: o.side === -1 ? -1 : o.side === 0 ? 0 : 1,
    palette: limit(o.palette, palettes.length - 1),
    pieces: limit(o.pieces, styles.length - 1),
    minutes: limit(o.minutes, 180),
    extra: limit(o.extra, 60),
    rotate: !!o.rotate && !!b.rotate,
    hints: o.hints !== false,
    sound: o.sound !== false,
    names: [0, 1].map((i) =>
      String(o.names?.[i] ?? "")
        .trim()
        .slice(0, 16),
    ),
    series: o.series === 3 || o.series === 5 ? o.series : 1,
  };
}
export const sideIndex = (turn: number) => +(turn < 0);
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function store(key: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
export const saveKey = (id: string) => "ats.board.2." + id;
export const legacyKey = (id: string) => "ats.classic.1." + id;
export const boardPrefs = (id: string) => saveKey(id) + ".options";

export const decisionSeed = (seed: number, ply: number) =>
  seed ^ Math.imul(ply + 1, 2654435761);
