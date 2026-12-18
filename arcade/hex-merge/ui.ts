import { rateButton } from "../kit/rate";
import type { Copy } from "../kit/core";
import { daily, room, perRoom, zones } from "./missions";
import type { Play } from "./run";

export const name = (n: number, t: Copy) =>
  !n
    ? t("Classic", "Clásico")
    : n === daily
      ? t("Daily", "Diario")
      : n + " · " + t(...(zones[room(n)].name as [string, string]));
import { slots, rock, type Impact } from "./forge";
import { random } from "../quick/model";
const palette = [
  "#56e5fc",
  "#ff9297",
  "#fcce56",
  "#a58aff",
  "#54efac",
  "#ff8bd7",
  "#f8efa6",
];
const color = (v: number) => palette[(Math.log2(v) - 1) % palette.length];
const outline = "M0 -32L27.7 -16V16L0 32 -27.7 16V-16Z";
const glint = "M0 -8L1.7 -2 7 0 1.7 2 0 8 -1.7 2 -7 0 -1.7 -2Z";
const move = (i: number) => `translate(${slots[i].x} ${slots[i].y})`;
const gem = (v: number) => `<path d="${outline}" fill="${color(v)}"/>
 <path d="M0 -32L27.7 -16 18 -10 0 -20 -18 -10 -27.7 -16Z" fill="white" opacity=".58"/>
 <path d="M-27.7 -16L-18 -10V10L-27.7 16Z" fill="white" opacity=".25"/>
 <path d="M27.7 -16L18 -10V10L27.7 16Z" fill="#200944" opacity=".32"/>
 <path d="M-27.7 16L-18 10 0 20 18 10 27.7 16 0 32Z" fill="#200944" opacity=".5"/>
 <path d="M0 -32L8 -16 25 -17 18 10 27.7 16 0 20 0 32 -9 15 -27.7 16 -18 -10Z" fill="white" opacity=".2"/>
 <path d="${outline}" transform="scale(.67)" fill="url(#hmFacet)" stroke="#ffffff88"/>
 <path d="${glint}" transform="translate(-14 -16) scale(.75)" fill="white"/>
 <text dy=".34em" fill="#181234" font-weight="900" font-size="${v > 999 ? 13 : v > 99 ? 17 : 21}" text-anchor="middle">${v}</text>`;
function sky(zone: number) {
  const next = random(412 + zone);
  return `<svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <g fill="#100c29" stroke="#ffd594" stroke-opacity=".24"><circle cx="480" cy="418" r="560" fill="none"/><circle cx="480" cy="418" r="531" fill="none" stroke-width="4" stroke-dasharray="1 10"/><circle cx="480" cy="418" r="475" fill="none"/>
 ${Array.from({ length: 17 }, (_, i) => `<path transform="rotate(${(i * 360) / 17} 480 418)" d="M480 -160l17 47 -17 49 -17 -49Z" />`).join("")}</g>
 ${Array.from({ length: 135 }, (_, i) => `<path class="${i % 7 ? "" : "hm-star"}" transform="translate(${Math.round(next() * 1200)} ${Math.round(next() * 800)}) scale(${i % 7 ? 0.22 : 0.75})" fill="#ffe2a5" opacity="${0.22 + next() * 0.65}" d="${glint}"/>`).join("")}
 ${[0, 1]
   .map(
     (side) =>
       `<g transform="translate(${side * 1200} 800) scale(${side ? -1 : 1} 1)">${Array.from(
         { length: 17 },
         (_, i) => {
           const x = Math.round(next() * 300),
             h = Math.round(60 + (1 - x / 340) * next() * 220);
           return `<g transform="translate(${x} 28) rotate(${next() * 44 - 18})"><path fill="${i % 2 ? "#231842" : "#14102f"}" stroke="#f5c2fc45" d="M-42 60V-${h - 45}L0 -${h} 42 -${h - 45}V60Z"/><path d="M-42 -${h - 45}L0 -${h} 42 -${h - 45} 0 -${h - 20}Z" fill="#ae7ef944"/><path d="M0 -${h - 20}L42 -${h - 45}V60H0Z" fill="#09072188"/></g>`;
         },
       ).join("")}</g>`,
   )
   .join("")}</svg>`;
}
const plate = `<path d="${outline}" fill="#06061c" transform="translate(0 3)"/><path d="${outline}" fill="#292847" stroke="#9384bd" stroke-width="1.1"/><path d="${outline}" transform="scale(.82)" stroke="#665d90" fill="#171839"/><path d="${glint}" fill="#655785" transform="scale(.55)"/>`;
const stone = `<path d="${outline}" fill="#39384d" stroke="#78728d"/><path d="M-24 -10L-7 -22 19 -15 24 10 -2 24 -20 14Z" fill="#17152c"/><path fill="#636078" d="M-24 -10L-7 -22 19 -15 3 -9 -6 4ZM3 -9L19 -15 24 10 9 7Z"/><path d="M-20 14L-6 4 2 15 -2 24Z" fill="#302a49"/>`;
const star = `<path d="${outline}" fill="#764326" stroke="#ffdc71" stroke-width="3"/><path fill="#ffe484" d="M0 -20L5 -6 20 -6 8 3 13 18 0 9 -13 18 -8 3 -20 -6 -5 -6Z"/>`;
export function mount(hud: HTMLElement, t: Copy, reduced: boolean) {
  const root = document.createElement("section");
  root.className = "quick-play hm";
  root.innerHTML = `<div class="hm-back"></div><button id="hmMenu"><span aria-hidden="true">☰</span><span></span></button>
 <div class="hm-shell"><div class="well"><div class="hm-board" role="img">
 <svg viewBox="0 0 320 320" aria-hidden="true">
 <defs><linearGradient id="hmFacet" x2=".2" y2="1"><stop stop-color="white" stop-opacity=".45"/><stop offset="1" stop-color="white" stop-opacity=".05"/></linearGradient></defs>
 <circle cx="160" cy="160" r="157" stroke="#efbb77" fill="#130f2cd9" stroke-width="1.8"/><circle cx="160" cy="160" r="151" stroke="#d59358" stroke-dasharray=".8 4" stroke-width="4"/>
 ${slots.map((_, i) => `<g data-cell="${i}" transform="${move(i)}">${plate}<g class="hm-piece"></g></g>`).join("")}
 <g class="hm-overlay"></g><g class="hm-fx"></g></svg></div></div>
 <div class="hm-side"><header><small>✦　${t("ASTRAL FORGE", "FORJA ASTRAL")}　✦</small><h2>Hex <em>Merge</em></h2></header>
 <div class="hm-stats"><div><small>${t("Score", "Puntos")}</small><strong id="hmScore"></strong></div><div><small>${t("Next", "Sigue")}</small><b id="hmNextGems"></b></div><div><small id="hmLabel"></small><b id="hmGoal"></b></div></div>
 <div class="hm-tip" role="status"></div>
 <div class="hm-utils"><button id="hmUndo">${t("Undo", "Deshacer")}</button><button id="hmHint">${t("Hint", "Pista")}</button><button id="hmHelp"></button></div>
 </div></div>`;
  hud.append(root);
  const get = (s: string) => root.querySelector<HTMLElement>(s)!,
    grid = get(".hm-board"),
    fx = get(".hm-fx"),
    pieces = Array.from(grid.querySelectorAll<SVGGElement>(".hm-piece"));
  const put = (s: string, v: string) => {
    const el = get(s);
    if (el.textContent !== v) el.textContent = v;
  };
  let zone = -1;
  function paint(
    r: Play,
    title: string,
    guide: boolean,
    message: string,
    assist: boolean,
    hint: number,
    aim: number,
    forecast?: Impact,
  ) {
    const z =
      r.puzzle?.zone ?? Math.min(zones.length - 1, Math.floor(r.turn / 16));
    if (zone !== z) {
      zone = z;
      root.style.setProperty("--tint", String(zones[z].hue));
      get(".hm-back").innerHTML = sky(z);
    }
    root.classList.toggle("classic", !r.level);
    root.dataset.level = String(r.level);
    put("#hmMenu span:last-child", title);
    put("#hmScore", String(r.score).padStart(5, "0"));
    put("#hmLabel", r.puzzle ? t("Goal", "Meta") : t("Free", "Libres"));
    put(
      "#hmGoal",
      r.puzzle
        ? "★ " + r.puzzle.target
        : String(r.cells.filter((x) => !x).length),
    );
    const tray = get("#hmNextGems");
    if (tray.dataset.key !== String(r.hand)) {
      tray.dataset.key = String(r.hand);
      const gems = r.hand.slice(0, 3).map((value) => {
        const gem = document.createElement("span");
        gem.style.background = color(value);
        gem.textContent = String(value);
        return gem;
      });
      if (gems.length) tray.replaceChildren(...gems);
      else tray.textContent = "–";
    }
    put("#hmHelp", guide ? t("Skip", "Saltar") : t("Help", "Ayuda"));
    (get("#hmUndo") as HTMLButtonElement).disabled = !r.log.length || guide;
    (get("#hmHint") as HTMLButtonElement).disabled = guide;
    get("#hmHint").setAttribute("aria-pressed", String(assist));
    put(
      ".hm-tip",
      forecast?.waves.length && !guide
        ? t("Merge into ", "Al colocar obtienes ") +
            forecast.cells[aim] +
            " · +" +
            forecast.points
        : message,
    );
    const goal = r.puzzle?.socket;
    for (const [i, v] of r.cells.entries()) {
      const el = pieces[i],
        key = String(v) + (goal === i ? "*" : "");
      if (el.dataset.key === key) continue;
      el.dataset.key = key;
      el.innerHTML =
        v === rock
          ? stone
          : v
            ? gem(v) +
              (goal === i
                ? '<path d="M-6 -32L0 -24 6 -32Z" fill="#ffe06e"/>'
                : "")
            : goal === i
              ? star
              : "";
    }
    const mark = (i: number, c: string, glow = false) =>
      `<path transform="${move(i)}" stroke="${c}" d="${outline}" stroke-width="4" class="${glow ? "hm-pulse" : ""}"/>`;
    get(".hm-overlay").innerHTML =
      (forecast
        ? forecast.waves
            .flatMap((w) => w.slice(1))
            .map((i) => mark(i, "#ffdf79"))
            .join("")
        : "") +
      (aim >= 0 ? mark(aim, r.cells[aim] ? "#ff9984" : "#fff") : "") +
      (hint >= 0
        ? mark(hint, "#fff7b1", true) +
          (hint !== goal
            ? `<g transform="${move(hint)}"><path d="${outline}" fill="#fff" opacity=".25"/><text text-anchor="middle" dy=".34em" fill="white" font-size="20" font-weight="800">${r.value}</text></g>`
            : "")
        : "");
    grid.setAttribute("aria-label", title + " · " + message);
  }
  let mask: Animation | undefined;
  function clear() {
    mask?.cancel();
    mask = undefined;
    for (const a of fx.getAnimations({ subtree: true })) a.cancel();
    fx.replaceChildren();
  }
  function reject(i: number) {
    if (!reduced)
      pieces[i].animate(
        [
          { transform: "translateX(-3px)" },
          { transform: "translateX(3px)" },
          { transform: "none" },
        ],
        { duration: 145 },
      );
  }
  function impact(result: Impact) {
    clear();
    if (reduced) return;
    const { i, value, waves } = result;
    const target = slots[i];
    const burst = (
      svg: string,
      frames: Keyframe[],
      duration: number,
      delay = 0,
      fill: FillMode = "none",
    ) => {
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.innerHTML = svg;
      g.style.opacity = "0";
      fx.append(g);
      g.animate(
        frames.map((frame) => ({ opacity: 1, ...frame })),
        { duration, delay, fill, easing: "ease-out" },
      ).onfinish = () => g.remove();
    };
    const at = `translate(${target.x}px,${target.y}px)`;
    waves.forEach((wave, k) => {
      for (const j of wave.slice(1))
        burst(
          gem(value << k),
          [
            { transform: `translate(${slots[j].x}px,${slots[j].y}px)` },
            { transform: at + " scale(.35)", opacity: 0.4 },
          ],
          158,
          k * 155,
          "backwards",
        );
      burst(
        gem(value << k),
        [{ transform: at }, { transform: at + " scale(.91)" }],
        155,
        k * 155,
      );
    });
    const delay = waves.length * 155;
    if (delay)
      mask = pieces[i].animate([{ opacity: 0 }, { opacity: 0 }], delay);
    burst(
      gem(result.cells[i]),
      [
        { transform: at + " scale(.8)" },
        { transform: at + " scale(1.12)" },
        { transform: at },
      ],
      180,
      delay,
    );
    if (waves.length)
      burst(
        `<circle r="33" stroke="#ffe5ad" stroke-width="2"/>${[0, 60, 120, 180, 240, 300].map((a) => `<path transform="rotate(${a}) translate(0 -39)" d="${glint}" fill="#fff0bf"/>`).join("")}`,
        [
          { transform: at + " scale(.65)" },
          { transform: at + " scale(1.47)", opacity: 0 },
        ],
        320,
        delay,
      );
  }
  return { root, grid, paint, impact, reject, clear };
}

export function mapHTML(
  group: number,
  r: Play,
  saved: Record<string, number>,
  t: Copy,
) {
  const start = group * perRoom + 1;
  const rank = (level: number) => saved["geodeStars" + level] || 0;
  const total = Array.from({ length: daily - 1 }, (_, j) => rank(j + 1)).reduce(
    (a, b) => a + b,
  );
  return `<div class="hm-maphead"><button data-dir="-1" aria-label="${t("Previous", "Anterior")}">‹</button><div><small>${group + 1} / ${zones.length}　·　★ ${total}/${(daily - 1) * 3}</small><h2>${t(...(zones[group].name as [string, string]))}</h2></div><button data-dir="1" aria-label="${t("Next", "Siguiente")}">›</button></div>
 <div class="hm-levels">${Array.from({ length: perRoom }, (_, j) => {
   const level = start + j;
   return `<button data-stage="${level}" aria-current="${level === r.level}">${level}<small>${rank(level) ? "★".repeat(rank(level)) : saved["geodeOpen" + level] ? "◆" : "·"}</small></button>`;
 }).join("")}</div>
 <footer><button data-stage="0">${name(0, t)}</button><button data-stage="${daily}">${name(daily, t)} · ${saved.geodeStreak || 0}</button><button id="hmTeach">${t("Guide", "Guía")}</button></footer>
 <button class="hm-primary" id="hmContinue">${t("Continue", "Continuar")} · ${name(r.level, t)}</button>${rateButton(t)}`;
}
