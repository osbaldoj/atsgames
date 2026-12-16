import type { GameContext } from "../../kit/core";
import type { Match } from "../match";

import { coord, describe, glyph, threats, turningPoint, won } from "./strategy";

type Cue = "x" | "o" | "miss" | "hint" | "pass" | "tie" | "loss" | "victory";
export function chime(ctx: GameContext, enabled: boolean, event: Cue, n = 0) {
  if (!enabled) return;
  const notes = {
    x: [523, 784],
    o: [392, 587],
    miss: [294, 220],
    hint: [659, 880],
    pass: [523, 659, 988],
    tie: [440, 554, 440],
    loss: [392, 330, 262],
    victory: [523, 784, 988, 1047],
  };
  const place = event === "x" || event === "o";
  if (place) ctx.audio.noise(0.027, 0.036, event === "x" ? 3200 : 1600);
  notes[event].forEach((freq, i) => {
    const hz = freq * (place ? 1 + (n % 3) * 0.009 : 1);
    ctx.audio.tone(
      hz * (event === "o" ? 1.12 : 0.95),
      hz,
      place ? 0.1 : 0.18,
      place ? 0.047 : 0.052,
      i === 0 ? "triangle" : "sine",
      i * (place ? 0.045 : 0.086),
    );
  });
}
export function token(sign: number) {
  return `<svg class="tt-token" aria-hidden="true" viewBox="0 0 100 100" fill="none"><g stroke="currentColor" stroke-linecap="round" stroke-width="14">${sign === 1 ? '<path d="M23 23L77 77M77 23L23 77"/>' : '<circle cx="50" cy="50" r="32"/>'}</g></svg>`;
}
export function beam(b: number[]) {
  return won(b)
    .map((l) => {
      const x = (i: number) => 50 + 100 * (i % 3),
        y = (i: number) => 50 + 100 * Math.floor(i / 3);
      return `<svg aria-hidden="true" class="tt-beam" viewBox="0 0 300 300"><line x1="${x(l[0])}" y1="${y(l[0])}" x2="${x(l[2])}" y2="${y(l[2])}" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg>`;
    })
    .join("");
}
export function styleBoard(root: HTMLElement, b: number[], last?: number) {
  const grid = root.querySelector<HTMLElement>(".surface .marks")!;
  const winners = won(b).flat();
  grid.querySelectorAll<HTMLElement>("[data-move]").forEach((el) => {
    const i = Number(el.dataset.move);
    el.dataset.sign = String(b[i]);
    el.dataset.cell = coord(i);
    if (b[i]) {
      el.innerHTML = token(b[i]);
      el.setAttribute("aria-disabled", "true");
    }
    if (i === last) el.classList.add("tt-last");
    if (winners.includes(i)) el.classList.add("tt-hit");
  });
  grid.insertAdjacentHTML("beforeend", beam(b));
}
export function decorate(root: HTMLElement, m: Match) {
  const { t, position: s, lines } = m;
  styleBoard(root, s.b, lines.at(-1)?.taps[0]);
  for (const v of [1, -1]) {
    const avatar = root.querySelector<HTMLElement>(
      '[data-side="' + v + '"] .board-avatar',
    )!;
    if (!avatar.querySelector(".bot-face")) avatar.innerHTML = token(v);
  }
  const title = root.querySelector<HTMLElement>(".readout strong")!;
  const last = lines.at(-1);
  title.dataset.side = String(s.turn);
  if (!m.ai)
    title.textContent =
      (!last ? t("Line up three", "Alinea tres") : t("Turn", "Turno")) +
      " · " +
      glyph(s.turn);
  const log = root.querySelector<HTMLElement>(".logbook")!;
  log.innerHTML =
    lines
      .map(
        (line, k) =>
          `<span data-side="${line.who}">${k + 1}. <b>${glyph(line.who)} · ${coord(line.taps[0])}</b></span>`,
      )
      .join("") ||
    `<small>${t("Make a row, column or diagonal.", "Completa una fila, columna o diagonal.")}</small>`;
  if (m.data.options.mode === "study" && !s.end) {
    const wins = threats(s.b, s.turn),
      danger = threats(s.b, -s.turn);
    const cells = wins.length ? wins : danger;
    if (cells.length) {
      title.textContent =
        (wins.length ? t("Win", "Gana") : t("Block", "Bloquea")) +
        " · " +
        cells.map(coord).join(" / ");
      for (const i of cells)
        root
          .querySelector('[data-move="' + i + '"]')!
          .classList.add("tt-focus");
    }
  }
}
export function stamp(root: HTMLElement, reduced: boolean) {
  if (reduced) return;
  const last = root.querySelector(".tt-last .tt-token");
  last?.animate(
    [
      { transform: "scale(.42) rotate(-18deg)", opacity: 0.3 },
      { transform: "scale(1.12)" },
      { transform: "scale(1)" },
    ],
    { duration: 230, easing: "ease-out" },
  );
  root.querySelectorAll(".tt-beam line").forEach((line) =>
    line.animate(
      [
        { strokeDasharray: "450", strokeDashoffset: 450 },
        { strokeDasharray: "450", strokeDashoffset: 0 },
      ],
      { duration: 315, easing: "ease-out" },
    ),
  );
}
export function moveSound(ctx: GameContext, root: HTMLElement, m: Match) {
  const last = m.lines.at(-1)!;
  chime(ctx, m.data.options.sound, last.who > 0 ? "x" : "o", last.taps[0]);
  stamp(root, ctx.reducedMotion);
}
export const retryPoint = (m: Match) =>
  turningPoint(
    m.lines.map((l) => l.taps[0]),
    m.data.options.mode === "cpu" ? m.data.side : 0,
  );
export function resultPanel(m: Match) {
  const { position: s, t } = m;
  const line = won(s.b)[0];
  const title = line
    ? line.map(coord).join(" – ")
    : s.tie
      ? t("All nine squares filled", "Nueve casillas ocupadas")
      : "";
  return `<div class="tt-result"><div class="tt-mini" aria-hidden="true">${s.b.map((v: number) => `<i data-sign="${v}">${v ? token(v) : ""}</i>`).join("")}${beam(s.b)}</div><b>${title}</b></div>`;
}
export const hintText = (m: Match, i: number) =>
  coord(i) + " · " + describe(m.position, i, m.t);
