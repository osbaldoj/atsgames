import { rateButton } from "../kit/rate";
import type { Copy } from "../kit/core";
import { daily, room, perRoom, zones, rounds } from "./routes";
import type { Play } from "./run";
import { reef } from "./reef";
export const name = (n: number, t: Copy) =>
  !n
    ? t("Classic", "Clásico")
    : n === daily
      ? t("Daily", "Diario")
      : n + " · " + t(...(zones[room(n)].name as [string, string]));
const colors = [
  "#3af5d5",
  "#ff737d",
  "#ffce46",
  "#ad91ff",
  "#53bbff",
  "#ff81dc",
  "#beef52",
];
const icons = [
  "M0 -15L14 0 0 15 -14 0Z",
  "M-14 0a14 14 0 1 0 28 0a14 14 0 1 0 -28 0M-6 0a6 6 0 1 1 12 0a6 6 0 1 1 -12 0",
  "M0 -15L15 12H-15Z",
  "M-12 -12H12V12H-12Z",
  "M-5 -15H5V-5H15V5H5V15H-5V5H-15V-5H-5Z",
  "M0 -16L5 -5 16 -5 8 3 11 15 0 8 -11 15 -8 3 -16 -5 -5 -5Z",
  "M-15 0L0 -14 15 0V12L0 -2 -15 12Z",
];
const defs = colors
  .map(
    (c, j) =>
      `<radialGradient id="flOrb${j}" cx=".37" cy=".26" r=".82"><stop stop-color="white"/><stop offset=".42" stop-color="${c}"/><stop offset=".8" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".45"/></radialGradient>`,
  )
  .join("");
export function mount(hud: HTMLElement, t: Copy, reduced: boolean) {
  const root = document.createElement("section");
  root.className = "quick-play fl";
  root.innerHTML = `<div class="fl-back"></div>
 <button id="flMenu"><span aria-hidden="true">☰</span><span></span></button>
 <div class="fl-shell"><div class="well"><div class="fl-board" role="img"></div></div>
 <div class="fl-side"><header><small>✧　PELAGIA　✧</small><h2>Flow <em>Lines</em></h2></header>
 <div class="fl-stats"><div><small>${t("Pairs", "Pares")}</small><b id="flPairs"></b></div><div><small>${t("Filled", "Lleno")}</small><b id="flFill"></b></div><div><small>${t("Score", "Puntos")}</small><strong id="flScore"></strong></div></div>
 <div class="fl-tip" role="status"></div>
 <div class="fl-utils"><button id="flUndo">${t("Undo", "Deshacer")}</button><button id="flHint">${t("Hint", "Pista")}</button><button id="flHelp"></button></div></div></div>`;
  hud.append(root);
  const get = (s: string) => root.querySelector<HTMLElement>(s)!,
    grid = get(".fl-board");
  let previous = "",
    zone = -1;
  function paint(
    r: Play,
    title: string,
    guide: boolean,
    message: string,
    assist: boolean,
    focus: boolean,
  ) {
    const { side: w, selected: j } = r;
    root.dataset.level = String(r.level);
    if (zone !== r.zone) {
      zone = r.zone;
      root.style.setProperty("--sea", zones[zone].sky);
      get(".fl-back").innerHTML = reef(zone);
    }
    const put = (s: string, v: string) => {
      const el = get(s);
      if (el.textContent !== v) el.textContent = v;
    };
    put(
      "#flMenu span:last-child",
      title + (r.level ? "" : " " + r.round + "/" + rounds),
    );
    put("#flPairs", r.connected + "/" + r.solution.length);
    put("#flFill", Math.floor((100 * r.coverage) / (w * w)) + "%");
    put("#flScore", String(r.score).padStart(5, "0"));
    put("#flHelp", guide ? t("Skip", "Saltar") : t("Help", "Ayuda"));
    put(".fl-tip", message);
    (get("#flUndo") as HTMLButtonElement).disabled = !r.log.length;
    (get("#flHint") as HTMLButtonElement).disabled = guide;
    get("#flHint").setAttribute("aria-pressed", String(assist));
    const xy = (i: number) => [
      50 + (i % w) * 100,
      50 + Math.floor(i / w) * 100,
    ];
    const sig = w + "-" + r.level + "-" + r.round + "-" + r.seed;
    if (previous !== sig) {
      previous = sig;
      grid.setAttribute("aria-label", title + " · " + w + " × " + w);
      grid.innerHTML = `<svg viewBox="0 0 ${w * 100} ${w * 100}" aria-hidden="true"><defs>${defs}</defs>
 ${Array.from({ length: w * w }, (_, i) => {
   const [x, y] = xy(i);
   return `<rect x="${x - 48}" y="${y - 48}" width="96" height="96" rx="19" fill="#113455" stroke="#255779"/><circle cx="${x}" cy="${y}" r="4" fill="#78d5f457"/>`;
 }).join("")}
 <g class="fl-lines"></g>
 ${r.solution
   .map((path, k) =>
     [path[0], path.at(-1)!, r.gate(k)]
       .map((i) => {
         if (i === undefined) return "";
         const gate = r.gates.includes(i);
         return `<g transform="translate(${xy(i)})"><circle r="${gate ? 23 : 36}" cy="3" fill="#050f27"/><circle r="${gate ? 20 : 33}" fill="${gate ? "#08203b" : "url(#flOrb" + k + ")"}" stroke="${colors[k]}" stroke-width="${gate ? 6 : 2}"/><path d="${icons[k]}" fill="${gate ? colors[k] : "#081e38"}" fill-rule="evenodd" transform="scale(${gate ? 0.78 : 1.17})"/>${gate ? "" : '<path d="M-22 -15Q-16 -25 -5 -26" fill="none" stroke="white" stroke-opacity=".83" stroke-width="4" stroke-linecap="round"/>'}</g>`;
       })
       .join(""),
   )
   .join("")}<g class="fl-mark"></g></svg>`;
    }
    const points = (p: number[]) => p.map(xy).join(" ");
    get(".fl-lines").innerHTML = r.routes
      .map((path, k) =>
        path.length < 2
          ? ""
          : `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${[48, 38, 24, 6].map((n, a) => `<polyline points="${points(path)}" stroke="${a === 0 ? "#031631" : a === 3 ? "white" : colors[k]}" stroke-width="${n}" opacity="${[0.8, 0.6, 1, 0.46][a]}"/>`).join("")}</g>`,
      )
      .join("");
    const mark = (i: number, c: string) =>
      `<circle cx="${xy(i)[0]}" cy="${xy(i)[1]}" r="41" fill="none" stroke="${c}" stroke-width="5"/>`;
    const hint = assist || guide ? r.hint : [];
    const [x, y] = xy(r.cursor);
    get(".fl-mark").innerHTML =
      (hint.length
        ? `<polyline points="${points(hint)}" fill="none" stroke="white" stroke-width="9" stroke-linecap="round" stroke-dasharray="6 22" class="fl-dash"/>${mark(hint[0], "white")}`
        : "") +
      (j >= 0 ? mark(r.routes[j].at(-1)!, colors[j]) : "") +
      (focus
        ? `<rect x="${x - 46}" y="${y - 46}" width="92" height="92" rx="17" fill="none" stroke="#fff" stroke-width="6"/>`
        : "");
  }
  function impact(i: number, size: number) {
    if (reduced) return;
    const el = document.createElement("i");
    el.style.left = (((i % size) + 0.5) / size) * 100 + "%";
    el.style.top = ((Math.floor(i / size) + 0.5) / size) * 100 + "%";
    grid.append(el);
    el.animate(
      [
        { transform: "scale(.4)", opacity: 1 },
        { transform: "scale(1.7)", opacity: 0 },
      ],
      { duration: 480 },
    ).onfinish = () => el.remove();
  }

  return { root, grid, get, paint, impact };
}
export function mapHTML(
  group: number,
  r: Play,
  saved: Record<string, number>,
  t: Copy,
) {
  const start = group * perRoom + 1;
  const rank = (level: number) => saved["fluxStars" + level] || 0;
  const total = Array.from({ length: daily - 1 }, (_, j) => rank(j + 1)).reduce(
    (a, b) => a + b,
  );
  return `<div class="fl-maphead"><button data-dir="-1" aria-label="${t("Previous", "Anterior")}">‹</button><div><small>${group + 1} / ${zones.length}　·　★ ${total}/${(daily - 1) * 3}</small><h2>${t(...(zones[group].name as [string, string]))}</h2></div><button data-dir="1" aria-label="${t("Next", "Siguiente")}">›</button></div>
 <div class="fl-levels">${Array.from({ length: perRoom }, (_, j) => {
   const level = start + j;
   return `<button data-stage="${level}" aria-current="${level === r.level}">${level}<small>${rank(level) ? "★".repeat(rank(level)) : saved["fluxOpen" + level] ? "◆" : "·"}</small></button>`;
 }).join("")}</div>
 <footer><button data-stage="0">${name(0, t)}</button><button data-stage="${daily}">${name(daily, t)} · ${saved.fluxStreak || 0}</button><button id="flTeach">${t("Guide", "Guía")}</button></footer>
 <button class="fl-primary" id="flContinue">${t("Continue", "Continuar")} · ${name(r.level, t)}</button>${rateButton(t)}`;
}
