import { rateButton } from "../kit/rate";
import type { Copy } from "../kit/core";
import {
  turns,
  daily,
  room,
  perRoom,
  districts,
  width,
  height,
} from "./district";
import type { Play, Impact } from "./run";
import { skyline } from "./sky";
export const name = (n: number, t: Copy) =>
  !n
    ? t("Classic", "Clásico")
    : n === daily
      ? t("Daily", "Diario")
      : n + " · " + t(...(districts[room(n)].name as [string, string]));
const mini = (id: number) =>
  id < 0
    ? "—"
    : `<svg viewBox="0 0 60 60" aria-hidden="true">${turns[id][0].map(([x, y]) => `<rect width="18" height="18" rx="3" x="${1 + x * 20}" y="${1 + y * 20}" fill="currentColor"/>`).join("")}</svg>`;
export function mount(hud: HTMLElement, t: Copy, reduced: boolean) {
  const root = document.createElement("section");
  root.className = "quick-play fb";
  const button = (id: string, text: string, label: string) =>
    `<button data-act="${id}" aria-label="${label}">${text}</button>`;
  root.innerHTML = `<div class="fb-back"></div>
 <button id="fbMenu"><span aria-hidden="true">☰</span><span></span></button>
 <div class="fb-shell">
 <div class="well"><div class="fb-board" role="img" aria-label="${t("Nine-column skyline", "Tablero de nueve columnas")}">${"<i></i>".repeat(width * height)}</div></div>
 <div class="fb-side"><header><small>ATS · SKYLINE</small><h2>Falling<br>Blocks</h2></header>
 <div class="fb-stats">
 <div><small>${t("Score", "Puntos")}</small><strong id="fbScore"></strong><small id="fbBest"></small></div>
 <div><small>${t("Rows", "Filas")}</small><b id="fbLines"></b><small id="fbWave"></small></div>
 <div><small>${t("Next", "Sigue")}</small><b id="fbNextShape"></b></div>
 </div>
 <div class="fb-tip" role="status"></div>
 <div class="fb-utils"><button id="fbUndo">${t("Undo", "Deshacer")}</button><button id="fbHint">${t("Hint", "Pista")}</button><button id="fbHelp"></button></div>
 <footer>${button("left", "←", t("Left", "Izquierda"))}${button("up", "↻", t("Rotate", "Girar"))}${button("right", "→", t("Right", "Derecha"))}${button("down", "↓", t("Lower", "Bajar"))}${button("boost", "⇊", t("Drop", "Soltar"))}</footer>
 </div></div>`;
  hud.append(root);
  const get = (s: string) => root.querySelector<HTMLElement>(s)!;
  const grid = get(".fb-board"),
    cells = Array.from(grid.querySelectorAll("i"));
  const put = (s: string, v: string) => {
    const el = get(s);
    if (el.textContent !== v) el.textContent = v;
  };
  let sky = -1,
    next = -2;
  function paint(
    r: Play,
    title: string,
    guide: boolean,
    message: string,
    best: number,
    assist: boolean,
  ) {
    const z = r.mission?.zone ?? Math.floor(r.lines / 4) % districts.length;
    if (sky !== z) {
      get(".fb-back").innerHTML = skyline(z);
      sky = z;
    }
    root.dataset.level = String(r.level);
    root.classList.toggle("fb-free", !r.level);
    put("#fbMenu span:last-child", title);
    put("#fbScore", String(r.score).padStart(5, "0"));
    put("#fbBest", t("Best ", "Récord ") + Math.max(best, r.score));
    put("#fbLines", r.lines + (r.mission ? " / " + r.mission.target : ""));
    put(
      "#fbWave",
      r.mission
        ? t("Set ", "Serie ") + (r.wave + 1) + "/" + r.mission.waves.length
        : t("Speed ", "Ritmo ") + (1 + Math.min(7, Math.floor(r.lines / 4))),
    );
    if (next !== r.next) {
      next = r.next;
      get("#fbNextShape").innerHTML = mini(next);
      get("#fbNextShape").className = "fb-c" + (1 + (next % 7));
    }
    put(".fb-tip", message);
    put("#fbHelp", guide ? t("Skip", "Omitir") : t("Rules", "Reglas"));
    (get("#fbUndo") as HTMLButtonElement).disabled = !r.log.length || guide;
    (get("#fbHint") as HTMLButtonElement).disabled = guide;
    const state = r.grid.cells.map((k) => (k ? "fb-tile fb-c" + k : ""));
    if (!r.over) {
      const y = r.bottom(),
        ghost = r.piece.map(([a, b]) => (y + b) * width + r.x + a);
      for (const i of ghost) state[i] = "fb-ghost";
      for (const row of new Set(ghost.map((i) => Math.floor(i / width)))) {
        const start = row * width;
        if (state.slice(start, start + width).every(Boolean))
          for (let i = start; i < start + width; i++) state[i] += " fb-clear";
      }
      const goal = (guide || assist) && r.suggestion;
      if (goal) {
        const shape = turns[goal.id][goal.angle];
        let bottom = 0;
        while (r.grid.fits(shape, goal.x, bottom + 1)) bottom++;
        for (const [u, v] of shape)
          state[(bottom + v) * width + goal.x + u] += " fb-aim";
      }
      for (const [u, v] of r.piece)
        state[(r.y + v) * width + r.x + u] = "fb-tile fb-lit fb-c" + r.color;
    }
    grid.classList.toggle(
      "fb-risk",
      !r.level && r.grid.cells.slice(0, width * 4).some(Boolean),
    );
    state.forEach((value, i) => {
      if (cells[i].className !== value) cells[i].className = value;
    });
  }
  function impact(hit: Impact) {
    if (reduced) return;
    const flash = (el: HTMLElement, key: Keyframe[], duration: number) => {
      el.getAnimations().forEach((a) => a.cancel());
      el.animate(key, { duration, easing: "ease-out" });
    };
    for (const i of hit.at)
      flash(
        cells[i],
        [
          { transform: "scale(.8)", filter: "brightness(2.3)" },
          { transform: "none", filter: "none" },
        ],
        180,
      );
    for (const row of hit.rows)
      for (const el of cells.slice(row * width, (row + 1) * width))
        flash(
          el,
          [
            { background: "#fff" },
            { background: "#83fbff", offset: 0.28 },
            { background: "transparent" },
          ],
          330,
        );
    if (hit.rows.length) {
      const sign = document.createElement("b");
      sign.className = "fb-gain";
      sign.textContent = "+" + hit.points;
      grid.append(sign);
      const a = sign.animate(
        [
          { opacity: 0, transform: "scale(.6)" },
          { opacity: 1, transform: "scale(1)", offset: 0.22 },
          { opacity: 1, offset: 0.68 },
          { opacity: 0, transform: "translateY(-55%)" },
        ],
        660,
      );
      a.onfinish = a.oncancel = () => sign.remove();
    }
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
  const rank = (level: number) => saved["skyStars" + level] || 0;
  const total = Array.from({ length: daily - 1 }, (_, j) => rank(j + 1)).reduce(
    (a, b) => a + b,
  );
  return `<div class="fb-maphead"><button data-dir="-1" aria-label="${t("Previous", "Anterior")}">‹</button><div><small>${group + 1} / ${districts.length}　·　★ ${total}/${(daily - 1) * 3}</small><h2>${t(...(districts[group].name as [string, string]))}</h2></div><button data-dir="1" aria-label="${t("Next", "Siguiente")}">›</button></div>
 <div class="fb-levels">${Array.from({ length: perRoom }, (_, j) => {
   const level = start + j;
   return `<button data-stage="${level}" aria-current="${level === r.level}">${level}<small>${rank(level) ? "★".repeat(rank(level)) : saved["skyOpen" + level] ? "◆" : "·"}</small></button>`;
 }).join("")}</div>
 <footer><button data-stage="0">${name(0, t)}</button><button data-stage="${daily}">${name(daily, t)} · ${saved.skyStreak || 0}</button><button id="fbTeach">${t("Guide", "Guía")}</button></footer>
 <button class="fb-primary" id="fbContinue">${t("Continue", "Continuar")} · ${name(r.level, t)}</button>${rateButton(t)}`;
}
