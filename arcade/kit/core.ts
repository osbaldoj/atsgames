import type { Input } from "./input";
import type { Sound } from "./sound";
export type RaceSetup = { track: number; vehicle: number };
export type Copy = (en: string, es: string) => string;
export type GameRoom = {
  seat: 0 | 1;
  send: (data: Record<string, unknown>) => void;
  on: (handle: (data: Record<string, unknown>) => void) => () => void;
  seed: number;
};
export interface GameContext {
  listing?: { id: string; title: string; description: string };
  restart?: boolean;
  brain?: string;
  quit?: () => void;
  /** Open the Arcade vote without navigating out of this menu. */
  rate?: () => void;
  /** View local play time and delivery status while the game is paused. */
  activity?: () => void;
  /** Games with their own menus can open several rounds in one mount. */
  round?: (state: "play" | "pause" | "end" | "reset") => void;
  /** Leave a special session and start the same title in its normal mode. */
  openGameMenu?: () => void;
  badge?: (id: string) => void;
  boardResult?: (victory: boolean, practice: boolean) => void;
  report?: (fields: Record<string, string | number | boolean>) => void;
  variant?: "daily" | "friend";
  fixedLevel?: number;
  race?: RaceSetup;
  dailyDay?: number;
  dailyTarget?: number;
  room?: GameRoom;
  reducedMotion: boolean;
  sensitivity: number;
  canvas: HTMLCanvasElement;
  hud: HTMLElement;
  input: Input;
  audio: Sound;
  t: Copy;
  seed: number;
  saved: Record<string, number>;
  save: (values: Record<string, number>) => void;
  finish: (score: number, details: string, victory?: boolean) => void;
}
export interface Game {
  start(): void;
  update(dt: number): void;
  draw(dt: number): void;
  resize(dpr: number): void;
  pause(): void;
  resume(): void;
  destroy(): void;
  /** Optional in-game navigation. The host still owns suspension and focus. */
  back?: () => boolean;
  /** Returns true if the game has presented its own pause screen. */
  suspend?: () => boolean;
  panel?: (
    root: HTMLElement,
    kind: "paused" | "end",
    resume: () => void,
  ) => void;
  shareResult?: () => { text: string; url: string } | undefined;
  resultSound?: (won: boolean) => void;
  canChallenge?: () => boolean;
  recordKey?: () => string;
  replay?: () => { seed: number; level: number; race?: RaceSetup };
  snapshot(): unknown;
}
export type Module = { create: (ctx: GameContext) => Promise<Game> };
export const q = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector(s) as T;
export const icons = {
  search: "M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  play: "M6 3L21 12 6 21Z",
  back: "M14 5l-7 7 7 7",
  pause: "M8 5v14M16 5v14",
  close: "M5 5l14 14M19 5L5 19",
  heart: "M12 21L3 12C-3 4 7 0 12 7C17 0 27 4 21 12Z",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  settings:
    "M4 7h8m4 0h4M4 17h4m4 0h8M12 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  pad: "M8 6h8q4 0 5 6l1 5q-1 5-6-1H8q-5 6-6 1l1-5q1-6 5-6ZM6 11h4M8 9v4M15 12h.1M18 10h.1",
  left: "M14 5l-7 7 7 7",
  right: "M10 5l7 7-7 7",
  boost: "M14 2L4 14h7l-1 8 10-13h-7Z",
  full: "M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5",
  sound: "M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 6q6 6 0 12",
  mute: "M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5",
  check: "M4 13l5 5L20 6",
  touch: "M8 13V5a2 2 0 0 1 4 0v6l7 1v5l-3 4h-6l-6-7q0-3 4-1Z",
};
export const svg = (name: keyof typeof icons) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`;
export const btn = (id: string, name: keyof typeof icons, label: string) =>
  `<button class="icon" id="${id}" aria-label="${label}" title="${label}">${svg(name)}</button>`;
