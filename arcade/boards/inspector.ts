import { styleBoard } from "./marks/board";
import { explain as explainMark } from "./marks/strategy";
import { identify, hint } from "./dots/notation";
import { score } from "./dots/tactics";
import { stylePieces } from "./chess/art";
import { check, legal, piece, type S } from "../classics/rules/chess";
import { square } from "../classics/table";
import { san, fen, pgn } from "./chess/notation";
import { esc, profiles, catalog, colorName, difficulty } from "./config";
import type { Entry, Match, Report } from "./match";
import type { Copy } from "../kit/core";
import type { Choice } from "./brain";
import { Brain } from "./brain";

const worth = [0, 1, 3, 3, 5, 9, 0];
export function captured(m: Match, sign: number) {
  if (m.id !== "chess") return "";
  const b = m.position.b;
  const total =
    b.reduce((sum, v) => sum + Math.sign(v) * worth[Math.abs(v)], 0) * sign;
  const lost: number[] = [];
  for (const [i, line] of m.lines.entries()) {
    if (line.who !== sign) continue;
    const [from, to] = line.taps,
      old = (m.lines[i - 1]?.state ?? m.start).b;
    if (old[to]) lost.push(old[to]);
    else if (Math.abs(old[from]) === 1 && from % 8 !== to % 8) lost.push(-sign);
  }
  return `<span class="taken">${lost.map((v) => piece(v)).join("")}${total > 0 ? " +" + total : ""}</span>`;
}
export function attackMap(s: S) {
  return s.b.flatMap((v, i) =>
    check(s, s.turn, i) && v * s.turn >= 0 ? [i] : [],
  );
}
export function hintText(s: S, c: Choice, t: Copy) {
  const move = san(s, c.moves);
  const [from, to] = c.moves;
  const knightFork =
    Math.abs(s.b[from]) === 2 &&
    s.b.filter((v, i) => {
      const dx = Math.abs((i % 8) - (to % 8)),
        dy = Math.abs((i >> 3) - (to >> 3));
      return dx * dy === 2 && v * s.turn < 0 && Math.abs(v) >= 3;
    }).length >= 2;
  const label = move.endsWith("#")
    ? t("Checkmate", "Jaque mate")
    : knightFork
      ? t("Knight fork", "Doble de caballo")
      : move.startsWith("O-O")
        ? t("Castle", "Enroque")
        : move.endsWith("+")
          ? t("Check", "Jaque")
          : move.includes("x")
            ? t("Capture", "Captura")
            : t("Candidate", "Candidata");
  return (
    label +
    " · " +
    move +
    " · " +
    square(c.moves[0], 8) +
    " → " +
    square(c.moves[1], 8)
  );
}
export function exportText(m: Match, notation: "pgn" | "fen", victor?: number) {
  return notation === "fen"
    ? fen(m.state as S)
    : pgn(
        m.start as S,
        m.data.turns,
        victor === undefined
          ? "*"
          : victor === 1
            ? "1-0"
            : victor === -1
              ? "0-1"
              : "1/2-1/2",
      );
}
export function historyView(id: string, list: Report[], t: Copy) {
  const cpu = list.filter((m) => m.options.mode === "cpu");
  const local = list.filter((m) => m.options.mode === "local");
  const won = (ms: Report[]) => ms.filter((m) => m.victor === m.side).length;
  let streak = 0,
    longest = 0;
  for (const m of cpu.slice().reverse()) {
    streak = m.victor === m.side ? streak + 1 : 0;
    longest = Math.max(longest, streak);
  }
  const draws = cpu.filter((m) => m.victor === 0).length;
  const levels = catalog[id].levels
    .map((n, i) => ({ n, i, all: cpu.filter((m) => m.options.level === i) }))
    .filter((v) => v.all.length);
  const best = levels.filter((v) => won(v.all) > 0).at(-1);
  const fav = levels.slice().sort((a, b) => b.all.length - a.all.length)[0];
  const table = (a: string, b: string | number) =>
    `<div class="log-row"><span>${a}</span><b>${b}</b></div>`;
  const count = (ms: Report[]) => won(ms) + " / " + ms.length;
  const mode = (m: Entry) =>
    m.options.mode === "cpu"
      ? profiles[catalog[id].levels[m.options.level]]?.name
      : t("Local", "Local");
  const daily = list.filter(
    (m) => m.dailyDay !== undefined && m.victor === m.side,
  );
  return `<p>${t("Last 60 results on this device", "Últimos 60 resultados en este dispositivo")}</p>
 ${daily.length ? table(t("Daily wins · best time", "Victorias diarias · mejor tiempo"), daily.length + " · " + Math.ceil(Math.min(...daily.map((m) => m.seconds))) + " s") : ""}
 ${table(t("Computer", "Computadora"), cpu.length)}${table(t("Local", "Local"), local.length)}
 ${
   cpu.length
     ? `<h3>${t("Against the computer", "Contra la computadora")}</h3>
 ${table(t("Wins / draws / losses", "Victorias / tablas / derrotas"), [won(cpu), draws, cpu.length - draws - won(cpu)].join(" / "))}
 ${table(t("Win rate", "Victorias"), Math.round((won(cpu) * 100) / cpu.length) + " %")}
 ${table(t("Average time", "Tiempo medio"), Math.round(cpu.reduce((a, m) => a + m.seconds, 0) / cpu.length) + " s")}
 ${table(t("Streak / best", "Racha / mejor"), streak + " / " + longest)}
 ${table(t("Most played", "Rival habitual"), fav ? profiles[fav.n].name : "—")}
 ${table(t("Highest win", "Mayor nivel vencido"), best ? difficulty(id, best.i, t) : "—")}
 ${[1, -1].map((sign) => table(colorName(catalog[id], sign, t), count(cpu.filter((m) => m.side === sign)))).join("")}
 ${levels.map(({ n, all }) => table(profiles[n].name, count(all))).join("")}`
     : ""
 }
 <h3>${t("Replay", "Reproducir")}</h3>
 ${list.map((m, i) => `<button class="log-entry" data-history="${i}"><b>${m.dailyDay !== undefined ? "ATS Daily · " : ""}${mode(m)}</b> ${new Date(m.date).toLocaleDateString(t("en", "es"))} · ${m.victor ? colorName(catalog[id], m.victor, t) : t("Draw", "Tablas")} · ${m.turns.length} →</button>`).join("") || t("No matches yet.", "Todavía no hay partidas.")}`;
}
const openings = [
  ["e4 e5 Nf3 Nc6 Bb5", "Ruy López"],
  ["e4 e5 Nf3 Nc6 Bc4", "Italian / Italiana"],
  ["e4 c5", "Sicilian / Siciliana"],
  ["e4 e6", "French / Francesa"],
  ["e4 c6", "Caro–Kann"],
  ["d4 d5 c4", "Queen’s Gambit / Gambito de dama"],
  ["e4 e5", "Open game / Apertura abierta"],
];
export function review(
  root: HTMLElement,
  m: Match,
  t: Copy,
  url: string,
  exit: () => void,
  study: (index: number) => void,
) {
  const chess = m.id === "chess",
    states = [m.start, ...m.lines.map((l) => l.state)];
  const n = states.length - 1;
  let index = n,
    active = false,
    values: (Choice | undefined)[] = [],
    alive = true;
  const brain = new Brain(url);
  const sequence = m.lines.map((l) => l.text).join(" ");
  const name =
    chess && !m.data.origin
      ? openings.find(([prefix]) =>
          (sequence + " ").startsWith(prefix + " "),
        )?.[1]
      : "";
  root.innerHTML = `<div class="replay"><section><h2>${name || t("Replay", "Repetición")}</h2><div class="surface" inert></div></section><aside>
 <div class="review-nav"><button data-jump="0">|‹</button><button id="prev">‹</button><b id="move-index"></b><button id="next">›</button><button data-jump="${n}">›|</button></div>
 <div id="graph"></div><p id="finding" aria-live="polite"></p>
 ${chess ? `<div class="review-actions"><button id="scan">${t("Analyze", "Analizar")}</button><button id="deep">${t("Deeper", "Más a fondo")}</button><button id="fork">${t("Practice here", "Practicar aquí")}</button></div><small>${t("ATS estimates · pawns from White’s side. Select a bar to inspect a move.", "Estimación ATS · peones desde blancas. Toca una barra para revisar la jugada.")}</small>` : ""}
 <div class="turn-list">${m.lines.map((l, i) => `<button data-jump="${i + 1}">${i + 1}. ${esc(l.text)}</button>`).join("")}</div>
 <button class="primary" id="return-review">${t("Back", "Volver")}</button></aside></div>`;
  const q = (sel: string) => root.querySelector<HTMLElement>(sel)!;
  function draw() {
    q(".surface").innerHTML = m.rules.view(states[index], t);
    if (m.id === "dots")
      identify(root, states[index].b, t, m.lines[index - 1]?.taps[0]);
    if (m.id === "three-in-row")
      styleBoard(root, states[index].b, m.lines[index - 1]?.taps[0]);
    if (chess) stylePieces(q(".surface"), m.data.options.pieces);
    q("#move-index").textContent = index + " / " + n;
    q(".turn-list")
      .querySelectorAll("button")
      .forEach((el, i) =>
        el.setAttribute("aria-pressed", String(index === i + 1)),
      );
    explain();
  }
  function explain() {
    const here = values[index],
      before = values[index - 1];
    const title = m.lines[index - 1]?.text ?? t("Start", "Inicio");
    let text = title;
    if (m.id === "three-in-row" && index)
      text +=
        " · " + explainMark(states[index - 1], m.lines[index - 1].taps[0], t);
    if (m.id === "dots") {
      const [a, b] = score(states[index].b);
      text =
        "× " +
        a +
        " – ○ " +
        b +
        " · " +
        (index
          ? hint(
              states[index - 1].b,
              m.lines[index - 1].taps[0],
              t,
              !!states[index].end,
            )
          : title);
    }
    if (here)
      text +=
        " · " +
        Math.max(
          -99,
          Math.min(99, (here.score * states[index].turn) / 100),
        ).toFixed(2);
    if (chess && before && here) {
      const best = san(states[index - 1] as S, before.moves);
      const loss = before.score + here.score;
      const grade =
        best === title
          ? t("Top choice", "Primera opción")
          : best.endsWith("#")
            ? t("Missed mate", "Mate omitido")
            : loss >= 250
              ? t("Blunder", "Error grave")
              : loss >= 115
                ? t("Mistake", "Error")
                : loss >= 55
                  ? t("Inaccuracy", "Imprecisión")
                  : t("Close", "Similar");
      text += " · " + grade + " · " + t("ATS suggests ", "ATS sugiere ") + best;
    }
    q("#finding").textContent = text;
  }
  function graph() {
    const el = q("#graph");
    el.replaceChildren();
    for (const [i, c] of values.entries()) {
      if (!c) continue;
      const b = document.createElement("button");
      b.dataset.jump = String(i);
      b.ariaLabel = t("Position ", "Posición ") + i;
      const height = 50 + 46 * Math.tanh((c.score * states[i].turn) / 480);
      b.style.setProperty("--level", height + "%");
      el.append(b);
    }
    explain();
  }
  function stop() {
    active = false;
    brain.cancel();
    q("#scan").textContent = t("Analyze", "Analizar");
  }
  function analyze(deep: boolean) {
    if (active) {
      stop();
      return;
    }
    active = true;
    values = [];
    q("#scan").textContent = t("Stop", "Parar");
    function visit(i: number) {
      if (!active || !alive) return;
      if (i > n) {
        stop();
        return;
      }
      const state = states[i];
      if (state.end) {
        values[i] = {
          moves: [],
          score: state.tie ? 0 : -30000,
          nodes: 0,
          depth: 0,
          elapsed: 0,
        };
        graph();
        stop();
        return;
      }
      brain.request(
        "chess",
        state,
        deep ? 6 : 4,
        31,
        deep ? 850 : 130,
        (c) => {
          if (!c) {
            stop();
            q("#finding").textContent = t(
              "Analysis unavailable",
              "Análisis no disponible",
            );
            return;
          }
          values[i] = c;
          graph();
          visit(i + 1);
        },
        true,
      );
    }
    visit(0);
  }
  root.onclick = (e) => {
    const b = (e.target as Element).closest("button");
    if (!b) return;
    if (b.dataset.jump !== undefined) index = Number(b.dataset.jump);
    if (b.id === "prev") index = Math.max(0, index - 1);
    if (b.id === "next") index = Math.min(n, index + 1);
    if (b.id === "scan" || b.id === "deep") return analyze(b.id === "deep");
    if (b.id === "fork") return study(index);
    if (b.id === "return-review") return exit();
    draw();
  };
  draw();
  if (chess) window.addEventListener("blur", stop);
  return () => {
    window.removeEventListener("blur", stop);
    alive = false;
    brain.close();
  };
}
