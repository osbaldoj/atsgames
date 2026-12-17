import { rateButton } from "../kit/rate";
import type { Copy } from "../kit/core";
import { shapes, span } from "../quick/shapes";
import { daily, room, perRoom, workshops, firstFit } from "./mosaic";
import type { Play, Action } from "./run";
import { glassWindow } from "./window";

export const name = (n: number, t: Copy) =>
  !n
    ? t("Classic", "Clásico")
    : n === daily
      ? t("Daily glass", "Vitral diario")
      : n + " · " + t(...(workshops[room(n)].name as [string, string]));
const icon = (path: string) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
export const star = "★";
export function mount(hud: HTMLElement, t: Copy, reduced: boolean) {
  const root = document.createElement("section");
  root.className = "quick-play bp";
  root.innerHTML = `<div class="bp-back"></div>
 <div class="bp-shell">
 <div class="bp-grid"><div class="well bp-board" role="grid" aria-label="${t("Glass board", "Tablero de cristal")}">${Array.from({ length: 64 }, (_, i) => `<i data-cell="${i}" role="gridcell"></i>`).join("")}</div></div>
 <section class="bp-info">
 <header><button id="bpMenu">${icon("M4 6h16M4 12h16M4 18h16")}<span></span></button></header>
 <div class="bp-title"><small>✧ &nbsp; ATS &nbsp; ✧</small><h2>Block Puzzle</h2></div>
 <div class="bp-stats"><div><small>${t("Score", "Puntos")}</small><strong id="bpScore"></strong></div><div><small></small><b></b></div><div><small></small><b></b></div><div><small></small><b></b></div></div>
 <div class="bp-rack">${[0, 1, 2].map((i) => `<button data-piece="${i}" aria-label="${t("Piece", "Pieza")} ${i + 1}"></button>`).join("")}</div>
 <p class="bp-tip" aria-live="polite"></p>
 <div class="bp-actions"><button id="bpUndo" aria-label="${t("Undo", "Deshacer")}">${icon("M9 5l-6 6 6 6M4 11h9a7 7 0 0 1 7 7v1")}</button><button id="bpHint">${t("Hint", "Pista")}</button><button id="bpHelp">${t("Rules", "Reglas")}</button><button id="bpPlace">${t("Place", "Colocar")}</button></div>
 </section></div>`;
  hud.append(root);
  const get = (s: string) => root.querySelector<HTMLElement>(s)!;
  const rack = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-piece]"),
  );
  const grid = get(".bp-board"),
    cells = Array.from(grid.querySelectorAll("i")),
    stats = Array.from(root.querySelectorAll<HTMLElement>(".bp-stats div"));

  let zone = -1;
  const put = (el: Element, value: string) => {
    if (el.textContent !== value) el.textContent = value;
  };
  const pulse = (el: HTMLElement, key: Keyframe[], ms: number) => {
    if (reduced) return;
    for (const anim of el.getAnimations()) anim.cancel();
    el.animate(key, { duration: ms, easing: "ease-out" });
  };
  function paint(
    r: Play,
    title: string,
    preview: boolean,
    guide: number,
    tip: string,
    undoHint: boolean,
  ) {
    const z = room(r.level);
    if (z !== zone) {
      get(".bp-back").innerHTML = glassWindow(z);
      zone = z;
    }
    root.classList.toggle("bp-free", !r.level);
    (get("#bpHint") as HTMLButtonElement).disabled = guide >= 0;
    put(get("#bpMenu span"), title);
    put(get("#bpScore"), String(r.score).padStart(5, "0"));
    const info = r.level
      ? [
          [
            t("Stars", "Estrellas"),
            star + " " + r.lit + "/" + r.glass.stars.length,
          ],
          [t("Pieces", "Piezas"), r.left],
          [t("Combo", "Combo"), "×" + r.chain],
        ]
      : [
          [t("Lines", "Líneas"), r.lines],
          [t("Combo", "Combo"), "×" + r.chain],
          [t("Chain", "Racha"), "×" + r.peak],
        ];
    info.forEach(([label, value], i) => {
      put(stats[i + 1].children[0], String(label));
      put(stats[i + 1].children[1], String(value));
    });
    put(get(".bp-tip"), tip);
    const undo = get("#bpUndo") as HTMLButtonElement;
    undo.disabled = !r.log.length;
    undo.classList.toggle("bp-prompt", undoHint);
    const show = preview && !r.over,
      ghost = show ? r.ghost : [],
      sweep = show ? r.preview.flat() : [],
      legal = r.legal;
    for (let i = 0; i < cells.length; i++) {
      const el = cells[i],
        hint = guide >= 0 && guide === r.slot && ghost.includes(i);
      const ink = r.cells[i] || (ghost.includes(i) ? 1 + (r.shape % 7) : 0);
      const cls = [
        ink ? "bp-jewel j" + ink : "",
        r.stars.includes(i) ? "bp-star" : "",
        ghost.includes(i) ? (legal ? "bp-ghost" : "bp-wrong") : "",
        sweep.includes(i) ? "bp-line" : "",
        hint ? "bp-target" : "",
      ].join(" ");
      if (el.className !== cls) el.className = cls;
    }
    rack.forEach((el, id) => {
      const k = r.rack[id];
      if (el.dataset.shape !== String(k)) {
        el.dataset.shape = String(k);
        const p = shapes[k];

        if (k < 0) el.textContent = "✓";
        else {
          const piece = document.createElement("span");
          piece.style.setProperty("--cols", String(span(p)));
          piece.style.setProperty("--rows", String(span(p, 1)));
          for (const [x, y] of p) {
            const tile = document.createElement("i");
            tile.className = "bp-jewel j" + (1 + (k % 7));
            tile.style.gridArea = y + 1 + " / " + (x + 1);
            piece.append(tile);
          }
          el.replaceChildren(piece);
        }
      }
      const blocked = k >= 0 && firstFit(r.cells, k) < 0;
      el.classList.toggle("bp-blocked", blocked);
      el.setAttribute("aria-pressed", String(id === r.slot && k >= 0));
      el.disabled = k < 0;
    });
  }
  function impact(a: Action, score: number) {
    if (reduced) return;
    for (const i of a.put)
      pulse(
        cells[i],
        [
          { transform: "scale(.72)" },
          { transform: "scale(1.1)", offset: 0.45 },
          { transform: "none" },
        ],
        215,
      );
    for (const line of a.clear)
      for (const [j, i] of line.entries()) {
        const el = cells[i];
        pulse(
          el,
          [
            {
              background: "#fffedc",
              boxShadow: "0 0 13px #fff69e",
              transform: "scale(1.12)",
            },
            {
              background: "#ffb74a",
              transform: "scale(.7) rotate(18deg)",
              offset: 0.42,
            },
            {
              background: "transparent",
              transform: "scale(.06) rotate(80deg)",
            },
          ],
          260 + j * 26,
        );
      }
    pulse(
      get("#bpScore"),
      [{ color: "#fff", transform: "scale(1.12)" }, { transform: "none" }],
      290,
    );
    if (a.clear.length) {
      const s = document.createElement("b");
      s.className = "bp-gain";
      s.textContent = (a.lit ? "★ +" + a.lit + "  ·  " : "") + "+" + score;
      grid.append(s);
      s.animate(
        [
          { opacity: 0, transform: "scale(.6)" },
          { opacity: 1, transform: "scale(1)", offset: 0.22 },
          { opacity: 1, offset: 0.72 },
          { opacity: 0, transform: "translateY(-35%)" },
        ],
        { duration: 790 },
      ).onfinish = () => s.remove();
    }
  }
  return { root, grid, rack, paint, impact, get };
}
export function mapHTML(
  group: number,
  r: Play,
  saved: Record<string, number>,
  t: Copy,
) {
  const start = group * perRoom + 1;
  const rank = (level: number) => saved["glassStars" + level] || 0;
  const total = Array.from({ length: daily - 1 }, (_, j) => rank(j + 1)).reduce(
    (a, b) => a + b,
  );
  return `<div class="bp-maphead"><button data-dir="-1" aria-label="${t("Previous", "Anterior")}">‹</button><div><small>${group + 1} / ${workshops.length}　·　★ ${total}/${(daily - 1) * 3}</small><h2>${t(...(workshops[group].name as [string, string]))}</h2></div><button data-dir="1" aria-label="${t("Next", "Siguiente")}">›</button></div>
 <div class="bp-levels">${Array.from({ length: perRoom }, (_, j) => {
   const level = start + j;
   return `<button data-stage="${level}" aria-current="${level === r.level}">${level}<small>${rank(level) ? star.repeat(rank(level)) : saved["glassOpen" + level] ? "◆" : "·"}</small></button>`;
 }).join("")}</div>
 <footer><button data-stage="0">${name(0, t)}</button><button data-stage="${daily}">${name(daily, t)} · ${saved.glassStreak || 0}</button><button id="bpTeach">${t("Guide", "Guía")}</button></footer>
 <button class="bp-primary" id="bpContinue">${t("Continue", "Continuar")} · ${name(r.level, t)}</button>${rateButton(t)}`;
}
