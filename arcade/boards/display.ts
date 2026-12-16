import { stylePieces } from "./chess/art";
import { sideLabels } from "./labels";
import { type Copy } from "../kit/core";
import {
  catalog,
  profiles,
  esc,
  difficulty,
  colorName,
  sideIndex,
  palettes,
} from "./config";
import { portrait } from "./portraits";
import type { Match } from "./match";
import { captured, attackMap } from "./inspector";
import { check, piece, type S } from "../classics/rules/chess";
import { square } from "../classics/table";
export function player(m: Match, sign: number) {
  const { options: o, side } = m.data,
    t = m.t;
  return o.mode === "cpu"
    ? side === sign
      ? t("You", "Tú")
      : profiles[catalog[m.id].levels[o.level]].name
    : o.mode === "study"
      ? colorName(catalog[m.id], sign, t)
      : o.names[sideIndex(sign)] ||
        t("Player ", "Jugador ") + (sideIndex(sign) + 1);
}
export function timeLabel(ms: number) {
  const total = Math.ceil(ms / 1000);
  return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
}
function seat(m: Match, sign: number) {
  const { options: o, side } = m.data,
    t = m.t;
  const n = catalog[m.id].levels[o.level];
  const cpu = o.mode === "cpu" && sign !== side;
  const badge = cpu
    ? portrait(n)
    : m.id === "chess"
      ? piece(sign * 6)
      : m.id === "three-in-row"
        ? `<b>${sign > 0 ? "×" : "○"}</b>`
        : `<i class="stone ${sign < 0 ? "onyx" : ""}"></i>`;
  const tag = cpu
    ? "CPU · " + difficulty(m.id, o.level, t)
    : colorName(catalog[m.id], sign, t);
  return `<div data-side="${sign}" class="seat ${m.position.turn === sign ? "current" : ""}"><div class="board-avatar">${badge}</div><div><b>${esc(player(m, sign))}</b><small>${tag}</small></div>${captured(m, sign)}${m.clocks ? `<time data-clock="${sideIndex(sign)}">${timeLabel(m.data.remaining[sideIndex(sign)])}</time>` : ""}</div>`;
}
export function layout(root: HTMLElement, m: Match, flip: boolean) {
  const { options: o } = m.data,
    t = m.t;
  const chess = m.id === "chess";
  const assist = o.mode === "study" || (o.mode === "cpu" && o.hints);
  const btn = (id: string, label: string, mark = "") =>
    `<button id="${id}" title="${label}" aria-label="${label}">${mark ? `<b aria-hidden="true">${mark}</b>` : ""}<span>${label}</span></button>`;
  root.innerHTML = `<div class="match-area">
 <div class="top-seat"></div><div class="surface"></div><div class="bottom-seat"></div>
 <aside class="console">
 <div class="readout" aria-live="polite"><strong></strong><small></small></div>
 <div class="score-meter" hidden><span></span></div>
 <div class="logbook"></div>
 <div class="board-bar">${btn("undo", t("Undo", "Deshacer"), "↶")}${btn("redo", t("Redo", "Rehacer"), "↷")}${assist ? btn("suggest", t("Hint", "Pista"), "✧") : ""}${catalog[m.id].rotate ? btn("flip", t("Flip", "Girar"), "⟳") : ""}${btn("rules", t("Rules", "Reglas"), "?")}${btn("more", t("More", "Más"), "•••")}</div>
 <div class="desktop-actions">${chess ? btn("export", t("Position & PGN", "Posición y PGN")) : ""}${o.mode === "study" ? btn("threats", chess ? t("Threats", "Amenazas") : t("History", "Historial")) : btn("resign", t("Resign", "Rendirse"))}</div></aside></div>
 <div class="board-pop" hidden></div>`;
  const colors = palettes[o.palette];
  root.style.setProperty("--light", colors[2]);
  root.style.setProperty("--dark", colors[3]);
  root.dataset.pieces = String(o.pieces);
  root.dataset.palette = String(o.palette);
  paint(root, m, flip, false);
}
export function paint(
  root: HTMLElement,
  m: Match,
  flip: boolean,
  threats: boolean,
) {
  const q = <T extends HTMLElement = HTMLElement>(s: string) =>
    root.querySelector<T>(s)!;
  const field = q(".surface"),
    t = m.t;
  q(".score-meter").hidden = true;
  const bottom = flip ? -1 : 1;
  const prior = m.position;
  const board = prior as S;
  field.innerHTML = m.rules.view(prior, t);
  field.classList.toggle("flip", flip);
  field.classList.toggle("thinking", m.ai);
  q(".top-seat").innerHTML = seat(m, -bottom);
  q(".bottom-seat").innerHTML = seat(m, bottom);
  if (m.id === "chess") {
    stylePieces(root, m.data.options.pieces);
    field.dataset.turn = String(prior.turn);
    q(".readout").classList.toggle("in-check", check(board));
  }
  if (m.id === "chess" && board.promote < 0) {
    const danger = threats ? new Set(attackMap(board)) : undefined;
    field.querySelectorAll<HTMLElement>("[data-move]").forEach((el) => {
      const i = Number(el.dataset.move),
        n = flip ? 63 - i : i;
      el.removeAttribute("data-coord");
      if (n % 8 === 0 || n >= 56)
        el.dataset.coord = n % 8 === 0 ? square(i, 8)[1] : square(i, 8)[0];
      if (danger?.has(i)) el.classList.add("danger");
    });
  }
  const status = sideLabels(m.id, m.rules.hint(prior, t), t);
  q(".readout strong").textContent = m.ai
    ? player(m, prior.turn) + t(" is thinking…", " está pensando…")
    : status;
  q(".readout small").textContent = t("Moves ", "Jugadas ") + m.lines.length;
  const log = q(".logbook");
  const recent = m.lines.slice(-28);
  log.innerHTML =
    recent
      .map(
        (l, i) =>
          `<span>${m.lines.length - recent.length + i + 1}. <b>${esc(l.text)}</b></span>`,
      )
      .join("") || `<small>${t("No moves yet", "Sin jugadas")}</small>`;
  log.scrollTop = log.scrollHeight;
  if (m.id === "chess") log.scrollLeft = log.scrollWidth;
  const blocked = m.data.options.mode === "cpu" && !m.data.options.hints;
  q<HTMLButtonElement>("#undo").disabled =
    blocked ||
    (!m.pending.length &&
      !m.lines.some(
        (l) => m.data.options.mode !== "cpu" || l.who === m.data.side,
      ));
  const hintButton = root.querySelector<HTMLButtonElement>("#suggest");
  if (hintButton) hintButton.disabled = m.ai || m.pending.length > 0;
}
export function animate(root: HTMLElement, m: Match) {
  if (m.id !== "chess" && m.id !== "draughts" && m.id !== "tafl") return;
  const [from, to] = m.lines.at(-1)?.taps ?? [];
  if (m.id === "chess") {
    const before = (m.lines.at(-2)?.state ?? m.start).b;
    const slide = (start: number, end: number) => {
      const target = root.querySelector<HTMLElement>(
        '.surface [data-move="' + end + '"]',
      );
      const man = target?.querySelector(".man");
      if (!target || !man) return;
      const dir = target.closest(".flip") ? -1 : 1;
      const dx = ((start % 8) - (end % 8)) * dir * target.offsetWidth;
      const dy = ((start >> 3) - (end >> 3)) * dir * target.offsetHeight;
      man.animate(
        [{ translate: dx + "px " + dy + "px" }, { translate: "0 0" }],
        { duration: 195, easing: "cubic-bezier(.2,.65,.32,1)" },
      );
    };
    slide(from, to);
    const kind = Math.abs(before[from]);
    if (kind === 6 && Math.abs(from - to) === 2)
      slide(to > from ? from + 3 : from - 4, (from + to) / 2);
    const captured =
      kind === 1 && !before[to] && from % 8 !== to % 8
        ? from - (from % 8) + (to % 8)
        : to;
    if (before[captured]) {
      const cell = root.querySelector<HTMLElement>(
        '.surface [data-move="' + captured + '"]',
      )!;
      cell.insertAdjacentHTML("afterbegin", piece(before[captured]));
      const old = cell.firstElementChild!;
      old.classList.add("captured-piece");
      stylePieces(cell, m.data.options.pieces);
      const fx = old.animate(
        [
          { opacity: 1, scale: 1 },
          { opacity: 0, scale: 0.5 },
        ],
        { duration: 170 },
      );
      fx.onfinish = fx.oncancel = () => old.remove();
    }
    return;
  }
  const a = root.querySelector<HTMLElement>(`.surface [data-move="${from}"]`);
  const b = root.querySelector<HTMLElement>(`.surface [data-move="${to}"]`);
  const el = b?.firstElementChild;
  if (!a || !b || !el) return;
  const source = a.getBoundingClientRect(),
    dest = b.getBoundingClientRect();
  const x = source.x - dest.x,
    y = source.y - dest.y;
  el.animate([{ translate: x + "px " + y + "px" }, { translate: "0 0" }], {
    duration: 170,
    easing: "ease-out",
  });
}
export function sound(m: Match, play: (notes: number[]) => void) {
  if (m.id !== "chess") {
    const state = m.state,
      prev = m.lines.at(-2)?.state ?? m.start;
    const took = prev.b.filter(Boolean).length > state.b.filter(Boolean).length;
    if (took) return play([320, 205]);
    if (m.id === "dots" && state.turn === prev.turn) return play([587, 740]);
    if (m.id === "backgammon" && prev.turn !== state.turn)
      return play([232, 316, 410]);
    return play([380 + Math.random() * 50]);
  }
  const line = m.lines.at(-1)?.text || "";
  play(
    line.includes("#")
      ? [392, 493, 587, 784]
      : check(m.position as S)
        ? [680, 920]
        : line.includes("=")
          ? [600, 800, 1200]
          : line.includes("x")
            ? [280, 180]
            : line.startsWith("O")
              ? [340, 430]
              : [420 + Math.random() * 24],
  );
}
