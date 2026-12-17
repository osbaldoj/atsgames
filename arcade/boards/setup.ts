import { rateButton } from "../kit/rate";
import { arenaLink } from "./marks/arena";
import { trainingLink } from "./dots/drills";
import { type Copy } from "../kit/core";
import {
  profiles,
  styles,
  palettes,
  times,
  esc,
  difficulty,
  catalog,
  colorName,
  type Options,
  type Mode,
} from "./config";
import { preview } from "./chess/club";
import { openingScore } from "./chess/openings";
import { portrait } from "./portraits";
import type { Entry, Report } from "./match";
declare const __ROOMS__: boolean;
export function setup(
  root: HTMLElement,
  id: string,
  title: string,
  o: Options,
  saved: Entry | undefined,
  legacy: Entry | undefined,
  history: Report[],
  t: Copy,
  go: (action: string) => void,
  returnLabel?: string,
) {
  const board = catalog[id];
  const modes: Mode[] = ["cpu", "local", "study"];
  const names = [
    t("Computer", "Computadora"),
    t("Local", "Local"),
    t("Practice", "Práctica"),
  ];
  const selected = (v: boolean) => (v ? " selected" : "");
  const modeName = (m: Mode) => names[modes.indexOf(m)];
  const options = (rows: string[][], value: number) =>
    rows
      .map(
        ([a, b], n) =>
          `<option value="${n}"${selected(n === value)}>${t(a, b)}</option>`,
      )
      .join("");
  const timer = () =>
    times.findIndex(([m, s]) => o.minutes === m && o.extra === s);
  const check = (key: "rotate" | "sound" | "hints", text: string) =>
    `<label class="tick"><input type="checkbox" name="${key}" ${o[key] ? "checked" : ""}>${text}</label>`;
  const levelView = () => {
    const n = board.levels[o.level],
      r = profiles[n];
    const played = history.filter(
      (m) => m.options.mode === "cpu" && m.options.level === o.level,
    );
    return `<div class="rival-card">${portrait(n)}<div><strong>${r.name}</strong> <span>${difficulty(id, o.level, t)} · CPU</span><p>${t(r.style[0], r.style[1])}</p>${played.length ? `<small>${t("Wins", "Victorias")} ${played.filter((m) => m.victor === m.side).length} / ${played.length}</small>` : ""}</div></div>
   <div class="roster" role="group" aria-label="${t("Difficulty", "Dificultad")}">${board.levels.map((v, i) => `<button type="button" data-rival="${i}" aria-label="${profiles[v].name} · ${difficulty(id, i, t)}" title="${profiles[v].name} · ${difficulty(id, i, t)}" aria-pressed="${i === o.level}">${portrait(v)}<small>${i + 1}</small></button>`).join("")}</div>`;
  };
  const render = () => {
    root.innerHTML = `<div class="board-start"><div class="game-heading"><div class="eyebrow">ATS · ${t("Board club", "Club de mesa")}</div><h1>${esc(title)}</h1>${id === "chess" ? '<div class="piece-sample" aria-hidden="true"></div>' : ""}</div>
 ${returnLabel ? `<button class="saved-match" data-start="return">▶ ${returnLabel}</button>` : ""}
 <div class="mode-tabs">${modes.map((m, i) => `<button data-mode-choice="${m}" aria-pressed="${m === o.mode}">${names[i]}</button>`).join("")}</div>
 ${saved ? `<button class="saved-match" data-start="saved">▶ ${t("Resume", "Continuar")} · ${modeName(saved.options.mode)} · ${(id === "dots" || id === "three-in-row") && saved.score ? t("Series ", "Serie ") + saved.score.join("–") + " · " : ""}${saved.turns.length} ${saved.turns.length === 1 ? t("move", "jugada") : t("moves", "jugadas")}</button>` : ""}
 ${legacy ? `<button class="saved-match" data-start="legacy">${t("Previous local match", "Partida local anterior")} · ${legacy.turns.length}</button>` : ""}
 ${o.mode === "cpu" ? `<div class="opponents">${levelView()}</div>` : o.mode === "local" ? `<div class="choice-row">${[1, -1].map((sign, i) => `<label>${colorName(board, sign, t)}<input name="player${i}" maxlength="16" value="${esc(o.names[i])}" placeholder="${t("Player", "Jugador")} ${i + 1}"></label>`).join("")}</div>` : `<p>${t("Explore both sides, try ideas and undo moves. No results are recorded.", "Explora ambos lados, prueba ideas y deshaz jugadas. No se registran resultados.")}</p>`}
 <div class="choice-row">
 ${o.mode === "cpu" ? `<label>${t("Your side", "Tu lado")}<select name="side">${[1, -1, 0].map((sign) => `<option value="${sign}"${selected(sign === o.side)}>${sign ? colorName(board, sign, t) : t("Random", "Al azar")}</option>`).join("")}</select></label>` : ""}
 ${o.mode === "local" ? `<label>${t("Series", "Serie")}<select name="series">${[1, 3, 5].map((n) => `<option value="${n}"${selected(o.series === n)}>${n === 1 ? t("Single game", "Partida única") : t("Best of ", "Al mejor de ") + n}</option>`).join("")}</select></label>` : ""}
 ${o.mode !== "study" ? `<label>${t("Clock", "Reloj")}<select name="time">${times.map(([m, s], i) => `<option value="${i}"${selected(i === timer())}>${m ? m + " + " + s : t("Unlimited", "Sin límite")}</option>`).join("")}<option value="-1"${selected(timer() < 0)}>${t("Custom", "Personalizado")}</option></select></label>` : ""}
 </div>
 <div class="custom-time choice-row" ${timer() >= 0 || o.mode === "study" ? "hidden" : ""}><label>Min<input type="number" min="1" max="180" name="minutes" value="${o.minutes || 10}"></label><label>+ ${t("Seconds", "Segundos")}<input type="number" min="0" max="60" name="extra" value="${o.extra}"></label></div>
 <details class="board-custom" ${o.mode === "study" ? "open" : ""}><summary>${t("Appearance & assistance", "Aspecto y ayuda")}</summary>
 ${id === "chess" ? `<div class="choice-row"><label>${t("Board", "Tablero")}<select name="palette">${options(palettes, o.palette)}</select></label><label>${t("Pieces", "Piezas")}<select name="pieces">${options(styles, o.pieces)}</select></label></div>` : ""}
 <div class="preferences">${check("sound", t("Effects", "Efectos"))}${o.mode === "cpu" ? check("hints", t("Hints & undo", "Pistas y deshacer")) : ""}${o.mode === "local" && board.rotate ? check("rotate", t("Auto flip", "Giro automático")) : ""}</div>
 <small>${t("Offline clocks pause when you leave or lose focus. Computer time counts.", "El reloj local se pausa al salir o perder el foco. El tiempo de la computadora cuenta.")}</small>
 </details>
 ${id === "chess" && o.mode === "cpu" ? `<small class="engine-label">Stockfish 19 Lite · Orion &amp; Singularity · <a href="/games/engines/sf19/SOURCE.txt" target="_blank">${t("Source", "Código")}</a> · <a href="/games/engines/sf19/COPYING.txt" target="_blank">GPLv3</a></small>` : ""}
 <button id="launch" class="primary" data-start="new">${id === "chess" && o.mode === "study" ? t("Practice", "Practicar") : saved ? t("New game", "Nueva partida") : t("Play", "Jugar")} <span>→</span></button>
 <div class="more-row">${id === "three-in-row" ? arenaLink(t) : ""}${id === "dots" ? trainingLink(t) : ""}${id === "chess" ? `<button data-start="lessons">${t("Openings", "Aperturas")} · ${openingScore()}</button><button data-start="puzzles">${t("Puzzles", "Problemas")}</button><button data-start="import">FEN / PGN</button>` : ""}${rateButton(t)}<button data-start="stats">${t("History", "Historial")}</button>${__ROOMS__ ? `<button data-start="room">${t("Private room", "Sala privada")}</button>` : ""}</div></div>`;
    if (id === "chess") preview(root, o);
  };
  render();
  root.onclick = (e) => {
    const el = (e.target as Element).closest("button");
    if (!el) return;
    const { rival, modeChoice, start } = el.dataset;
    if (rival !== undefined) {
      o.level = +rival;
      root.querySelector(".opponents")!.innerHTML = levelView();
      root
        .querySelector<HTMLButtonElement>('[data-rival="' + rival + '"]')
        ?.focus({ preventScroll: true });
    } else if (modeChoice) {
      o.mode = modeChoice as Mode;
      render();
    } else if (start) go(start);
  };
  root.oninput = (e) => {
    const el = e.target as HTMLInputElement;
    switch (el.name) {
      case "time": {
        const custom = +el.value < 0;
        root.querySelector<HTMLElement>(".custom-time")!.hidden = !custom;
        [o.minutes, o.extra] = times[+el.value] ?? [10, 0];
        if (custom) {
          root.querySelector<HTMLInputElement>("[name=minutes]")!.value = "10";
          root.querySelector<HTMLInputElement>("[name=extra]")!.value = "0";
        }
        break;
      }
      case "minutes":
      case "extra":
        o[el.name] = Math.min(
          +el.max,
          Math.max(+el.min, Math.floor(+el.value || 0)),
        );
        break;
      case "side":
      case "palette":
      case "pieces":
      case "series":
        o[el.name] = +el.value;
        if (el.name === "palette" || el.name === "pieces") preview(root, o);
        break;
      case "rotate":
      case "sound":
      case "hints":
        o[el.name] = el.checked;
        break;
      case "player0":
      case "player1":
        o.names[+el.name.slice(-1)] = el.value.trim();
        break;
    }
  };
}
