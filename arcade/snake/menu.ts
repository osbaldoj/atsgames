import type { Copy } from "../kit/core";
import { modes, recordKey, type Play } from "./rules";
import { skins, portrait } from "./art";
import { Scores, type Table } from "./storage";
export const glyph = {
  play: "M7 4L20 12 7 20Z",
  home: "M3 11L12 3 21 11V21H15V14H9V21H3Z",
  modes: "M3 3H10V10H3Z M14 3H21V10H14Z M3 14H10V21H3Z M14 14H21V21H14Z",
  skins:
    "M4 15C0 6 10 0 17 4S23 15 17 15H14C10 15 16 20 12 21Q6 21 4 15 M7 11h.1 M11 7h.1 M16 9h.1",
  ranking:
    "M7 3H17V9Q17 15 12 15T7 9Z M7 5H3Q3 11 7 11M17 5H21Q21 11 17 11 M12 15V20 M7 21H17",
  back: "M15 5L8 12 15 19",
  right: "M9 5L16 12 9 19",
  left: "M15 5L8 12 15 19",
  up: "M5 15L12 8 19 15",
  down: "M5 9L12 16 19 9",
  check: "M4 12L10 18 20 6",
  lock: "M5 10H19V21H5Z M8 10V7A4 4 0 0 1 16 7V10",
  exit: "M10 4H4V20H10 M9 12H21 M16 7L21 12 16 17",
};
export function icon(k: keyof typeof glyph) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="${k === "play" ? "currentColor" : "none"}"><path d="${glyph[k]}"/></svg>`;
}
export type Page = "home" | "playing" | "modes" | "skins" | "ranking";
export const modeTitle = (i: number, t: Copy) => t(modes[i].en, modes[i].es);
export function help(g: Play, t: Copy) {
  const m = modes[g.mode];
  if (g.active && g.board.fruit.length)
    return (
      t("Finish bonus", "Bonus al terminar") +
      " · +" +
      Math.max(0, 200 - g.steps)
    );
  return t(m.hint[0], m.hint[1]);
}
export function menuHTML(
  page: Page,
  mode: number,
  t: Copy,
  s: Record<string, number>,
  rank: Scores,
  table: Table | undefined,
  loading: boolean,
) {
  const names = {
    modes: t("Game modes", "Modos de juego"),
    skins: t("Skins", "Aspectos"),
    ranking: t("Leaderboard", "Clasificación"),
    home: "",
    playing: "",
  };
  const header = `<div class="snTitle"><button data-go="back" aria-label="${t("Back", "Volver")}">${icon("back")}</button><h2 id="snHeading">${names[page]}</h2></div>`;
  const best = (i: number) => s[recordKey(i)] || 0;
  if (page === "modes")
    return (
      header +
      `${s.legacyBest ? `<small>${t("Previous shared best", "Récord anterior compartido")} · ${s.legacyBest}</small>` : ""}<div class="snModes">${modes.map((m, i) => `<button data-go="mode:${i}" aria-pressed="${mode === i}"><i style="--swatch:${["#99e980", "#ffe899", "#afcf73", "#ff9386", "#a590fb", "#ffbc57", "#5bddea"][i]}">${["●", "∞", "▦", "60", "✧", "1", "2"][i]}</i><span>${modeTitle(i, t)}<small>${t(m.hint[0], m.hint[1])}</small></span><b>${best(i)}</b></button>`).join("")}</div><p>${t("Your best is saved separately in each mode. Finish a level in fewer moves for a bonus.", "Cada modo guarda su récord. Completa los niveles con menos pasos para ganar un bonus.")}</p>`
    );
  if (page === "skins")
    return (
      header +
      `<p>${t("Apples collected", "Manzanas recogidas")} · ${s.apples || 0}</p><div class="snSkins">${skins
        .map((v, i) => {
          const locked = (s.apples || 0) < v.need,
            chosen = (s.skin || 0) === v.key;
          return `<button data-go="skin:${i}" aria-pressed="${chosen}" ${locked ? "disabled" : ""}>${portrait(v)}<span>${t(v.name[0], v.name[1])}</span><small>${locked ? icon("lock") + v.need + " " + t("apples", "manzanas") : chosen ? icon("check") + t("Equipped", "En uso") : t("Equip", "Usar")}</small></button>`;
        })
        .join(
          "",
        )}</div><p>${t("Looks only. Speed and scoring stay the same.", "Solo cambia tu aspecto. La velocidad y los puntos son iguales.")}</p>`
    );
  const selector = `<div class="snSelect"><button data-go="prev" aria-label="${t("Previous mode", "Modo anterior")}">${icon("left")}</button><b>${modeTitle(mode, t)}</b><button data-go="next" aria-label="${t("Next mode", "Modo siguiente")}">${icon("right")}</button></div><p>${t("Local best", "Récord local")} · ${best(mode)}</p>`;
  if (!rank.enabled)
    return (
      header +
      selector +
      `<div class="snConsent">${icon("ranking")}<h3>${t("Join the leaderboard?", "¿Participar en la clasificación?")}</h3><p>${t("Optional. New results are public under a random alias tied to this browser. We send the mode, score, seed and moves for verification. Offline results sync when you're back online. Turn off to stop sharing. Published scores remain.", "Es opcional. Tus nuevos resultados serán públicos con un alias aleatorio de este navegador. Enviamos modo, puntos, semilla y movimientos para verificarlos. Las partidas sin conexión se sincronizan al volver. Si desactivas los envíos, se conservan los resultados publicados.")}</p><button data-go="enable" class="snGo">${t("Join with an alias", "Participar con alias")}</button><button data-go="back">${t("Keep playing locally", "Seguir en local")}</button></div>`
    );
  const esc = (v: string) =>
    String(v)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  return (
    header +
    selector +
    `<div aria-live="polite" class="snTable">${loading ? t("Loading…", "Cargando…") : table ? `<p>${t("Your alias", "Tu alias")} · ${esc(table.name)}</p>${table.rows.length ? table.rows.map((r) => `<div class="${r.me ? "snMine" : ""}"><b>#${Number(r.rank)}</b><span>${esc(r.name)}</span><b>${Number(r.score)}</b></div>`).join("") : t("No scores yet. Finish a game to enter.", "Aún no hay marcas. Completa una partida para participar.")}${table.own ? `<p>${t("Your position", "Tu puesto")} · #${Number(table.own.rank)} · ${Number(table.own.score)}</p>` : ""}` : `<p>${t("Leaderboard unavailable. Your local game is safe.", "Clasificación no disponible. Tu partida local se conserva.")}</p><button data-go="reload">${t("Retry", "Reintentar")}</button>`}</div><button data-go="disable">${t("Stop sharing scores", "Dejar de compartir puntos")}</button>`
  );
}
