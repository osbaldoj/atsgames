import { art } from "../catalog/poster";
import { browsingPath } from "../metadata.mjs";
import { isHome } from "./entry";
import { prefersTouch } from "./input";
import {
  newGames,
  isFavorite,
  recommend,
  heart,
  quick,
  controls,
} from "./discovery";
import { rank, streak, calendar } from "./daily";
import collections from "../collections.json";
import { q, svg, btn, type Copy } from "./core";
import { companion } from "./companion";
import {
  avatars,
  finalAvatarLevel,
  badges,
  tier,
  type Profile,
} from "./profile";
export type Listing = {
  searchNames?: string[];
  tip?: string[];
  classic?: boolean;
  opponent?: boolean;
  brain?: string;
  added?: string;
  releaseOrder?: number;
  hubs: string[];
  engine: "webgl2" | "board" | "canvas";
  pace: "short" | "medium" | "long";
  local: boolean;
  seeded?: boolean;
  raceOptions?: { tracks: number; vehicles: number; levels: number };
  tags: string[];
  similar?: string[];
  preview?: string;
  playPath?: string;
  names?: string[];
  aliases?: string[];
  subtitle?: string[];
  modeLabel?: string[];
  switchLabel?: string[];
  modes?: {
    controls?: string[];
    description?: string[];
    thumbnail?: string;
    preview?: string;
    id: string;
    key: string;
    label: string[];
    url: string;
    cover: string;
    shots: string[];
  }[];
  id: string;
  title: string;
  genre: string[];
  description: string[];
  url: string;
  cover: string;
  thumbnail?: string;
  small?: string;
  orientations?:string[];
  shots: string[];
  bytes: number;
  downloadBytes?: number;
  offline: boolean;
  players: number;
  category: string;
  feature?: number;
  controls: string[];
  inputs: string[];
  css?: string;
  readySelector: string;
};
export const url = (g: Listing) => browsingPath(g.id);
export const owns = (g: Listing, id: string) =>
  g.id === id || !!g.modes?.some((m) => m.id === id);
export const findListing = (catalog: Listing[], id: string) =>
  catalog.find((g) => owns(g, id));
export const modeUrl = (g: Listing, id: string) => {
  const mode = g.modes?.find((m) => m.id === id);
  return url(g) + (mode && mode.id !== g.id ? "?mode=" + mode.key : "");
};
export { art };
export const action = (id: string, label: string, primary = false) =>
  `<button id="${id}" class="${primary ? "primary" : ""}">${primary ? svg("play") : ""}${label}</button>`;
const card = (g: Listing, p: Profile, t: Copy) =>
  `<article class="entry" data-preview="${g.preview ?? ""}"><a class="tile" href="${modeUrl(g, p.recent.find((id) => owns(g, id)) ?? g.id)}"><div class="film"><img loading="lazy" src="${art(g.thumbnail ?? g.cover)}" alt=""><small>${controls(g, t)}</small></div><span>${g.title}</span><small>${(g.subtitle ?? g.genre)[+(p.language === "es")]}${p.games[g.id]?.best ? " · " + p.games[g.id].best : ""}</small></a>${heart(g, p, t)}${quick(g, p, t)}</article>`;
const genres: Record<string, string[]> = {
  board: ["Board", "Tablero"],
  cards: ["Cards", "Cartas"],
  puzzles: ["Puzzles", "Ingenio"],
  numbers: ["Numbers", "Números"],
  racing: ["Racing", "Carreras"],
  action: ["Action", "Acción"],
  strategy: ["Strategy", "Estrategia"],
  casual: ["Casual", "Casual"],
  adventure: ["Adventure", "Aventura"],
  sports: ["Sports", "Deportes"],
};
export const hubPath = (id: string) => browsingPath(id);
export const currentHub = () =>
  collections.find((c) => hubPath(c.id) === location.pathname);
export function library(
  catalog: Listing[],
  selected: Listing,
  state: Profile,
  t: Copy,
) {
  const section = q("#library");
  const i = +(state.language === "es");
  const hub = currentHub();
  const detail = !hub && !isHome();
  if (catalog.length < 2) return;
  if (hub) {
    catalog = catalog.filter((g) => g.hubs.includes(hub.id));
    if(hub.latest) catalog.sort((a,b)=>(a.releaseOrder??0)-(b.releaseOrder??0))
  }
  const byId = (ids: string[]) => [
    ...new Set(
      ids
        .map((id) => findListing(catalog, id))
        .filter((g): g is Listing => !!g),
    ),
  ];
  const interests = byId([...state.recent, ...state.favorites]);
  const related = recommend(
    catalog,
    detail ? selected : (interests[0] ?? selected),
    interests,
    prefersTouch(),
    state,
  );
  const groups: [string, Listing[]][] = hub
    ? [
        [t("All", "Todos"), catalog],
        ...Array.from(new Set(catalog.map((g) => g.category)))
          .sort(
            (a, b) =>
              Object.keys(genres).indexOf(a) - Object.keys(genres).indexOf(b),
          )
          .filter(() => hub.classic)
          .map((cat): [string, Listing[]] => [
            genres[cat][i],
            catalog.filter((g) => g.category === cat),
          ]),
      ]
    : [
        [t("All", "Todo"), catalog],
        [t("Favorites", "Favoritos"), byId(state.favorites)],
        [t("Recently played", "Recientes"), byId(state.recent)],
        [t("New", "Novedades"), newGames(catalog)],
        [
          t("For you", "Para ti"),
          interests.length
            ? related
                .filter((g) => !state.recent.some((id) => owns(g, id)))
                .slice(0, 4)
            : [],
        ],
      ];
  const controls = `<div class="browse"><input maxlength="56" type="search" id="search" aria-label="${t("Search", "Buscar")}" placeholder="${t("Search games", "Buscar juegos")}"><select id="genre" ${hub ? "hidden" : ""} aria-label="${t("Genre", "Género")}"><option value="">${t("Categories", "Categorías")}</option>${[...new Set(catalog.map((g) => g.category))].map((k) => `<option value="${k}">${genres[k]?.[i] ?? k}</option>`).join("")}</select></div>`;
  section.innerHTML = detail
    ? `<h2>${t("More to play", "Otros juegos")}</h2><div class="tiles">${related
        .slice(0, 4)
        .map((g) => card(g, state, t))
        .join("")}</div>`
    : `<div class="shelf"><nav></nav>${controls}</div><div class="tiles"></div>`;
  if (detail) return;
  const nav = q("#library nav"),
    grid = q("#library .tiles"),
    search = q<HTMLInputElement>("#search"),
    genre = q<HTMLSelectElement>("#genre");
  let list = catalog;
  const normalize = (s: string) =>
    s
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replaceAll("×", "x")
      .replace(/[^\p{L}\p{N}]+/gu, "")
      .replaceAll("sudoku", "numberplace");
  const index = new Map(
    catalog.map((g) => [
      g,
      [
        g.title,
        ...(g.names ?? []),
        ...(g.aliases ?? []),
        ...(g.subtitle ?? []),
        ...g.genre,
        ...g.tags,
        ...genres[g.category],
      ].map(normalize),
    ]),
  );
  const apply = () => {
    const needle = normalize(search.value.trim());

    const visible = list.filter(
      (g) =>
        (!genre.value || genre.value === g.category) &&
        index.get(g)!.some((term) => term.includes(needle)),
    );
    grid.innerHTML =
      visible.map((g) => card(g, state, t)).join("") ||
      `<p role="status">${t("No matches. Try another title or genre.", "Prueba otro título o género.")}</p>`;
  };
  search.oninput = genre.onchange = apply;
  for (const [title, games] of groups) {
    if (!games.length) continue;
    const button = document.createElement("button");
    button.textContent = title;
    nav.append(button);
    button.onclick = () => {
      for (const other of nav.children)
        other.setAttribute("aria-pressed", String(other === button));
      list = games;
      search.value = "";
      genre.value = "";
      apply();
    };
    if (nav.children.length === 1) {
      button.click();
      if (!hub)
        for (const c of collections) {
          const link = document.createElement("a");
          link.href = hubPath(c.id);
          link.textContent = c.names[i];
          nav.append(link);
        }
    }
  }
}
export function avatar(n: number) {
  const suit = avatars[n]?.suit;
  if (suit != null) return companion(suit);
  const glyphs = [
    "M3 14Q11 3 21 10Q13 22 3 14ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
    "M3 19l9-9m-8 5 8-9m3 1a4 4 0 1 0 5 5 4 4 0 0 0-5-5",
    "M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z",
    "M17 4a9 9 0 1 0 3 13A10 10 0 0 1 17 4",
    "M3 15l4-7 5 8 5-10 4 8",
    "M3 12h18M12 3v18M5 5l14 14M5 19L19 5",
  ];
  return `<svg class="portrait art${n}" viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[n]}"/></svg>`;
}
export function profile(
  p: Profile,
  t: Copy,
  modal: (s: string) => void,
  save: () => void,
  catalog: Listing[],
) {
  const level = tier(p.xp),
    i = +(p.language === "es");
  const objectives = [
    [
      t("Daily · Play 2 games", "Diario · Juega 2 títulos"),
      p.daily.ids.length,
      2,
    ],
    [
      t("Weekly · Play 4 games", "Semanal · Juega 4 títulos"),
      p.weekly.ids.length,
      4,
    ],
  ];
  modal(`<h2>${t("Player", "Jugador")}</h2><div class="identity">${avatar(p.avatar)}<input id="nick" aria-label="${t("Nickname", "Apodo")}" maxlength="18" placeholder="${t("Guest", "Invitado")}"></div><div id="avatars">${avatars.map(({ name, level: unlock }, n) => `<button class="icon" data-face="${n}" title="${name} · ${t("Level", "Nivel")} ${unlock}" aria-label="${name}${level < unlock ? " · " + t("Level", "Nivel") + " " + unlock : ""}" aria-pressed="${n === p.avatar}" ${level < unlock ? "disabled" : ""}>${avatar(n)}</button>`).join("")}</div>
 <p>${t("Level", "Nivel")} ${level} · ${p.xp} XP · ${Math.floor(p.seconds / 60)} min · ${p.played} ${t("plays", "partidas")}</p>
 <div class="rank-line"><b>${rank(level)}</b><progress max="${(level * 2 - 1) * 80}" value="${p.xp - (level - 1) ** 2 * 80}"></progress><small>${level * level * 80 - p.xp} XP</small></div>
 <small>${t("New icons at each level up to", "Nuevos iconos en cada nivel hasta el")} ${finalAvatarLevel}.</small>
 <label class="include-name"><input type="checkbox" id="include-name" ${p.includeName ? "checked" : ""}>${t("Include my nickname in challenge links", "Incluir mi apodo en enlaces de retos")}</label>
 <h3>ATS Daily · ${t("Streak", "Racha")} ${streak(p)} ${t("days", "días")}</h3>
 ${calendar(p)}
 <small>${t("Complete one daily challenge to extend your streak.", "Completa un reto diario para mantener tu racha.")}</small>
 <h3>${t("Favorites", "Favoritos")} · ${catalog.filter((g) => isFavorite(g, p)).length}</h3>
 <p>${
   catalog
     .filter((g) => isFavorite(g, p))
     .map((g) => `<a href="${url(g)}">${g.title}</a>`)
     .join(" · ") || "—"
 }</p>
 <h3>${t("Personal bests", "Récords personales")}</h3>
 ${catalog.flatMap((g) => (g.modes ?? [{ id: g.id, label: ["", ""] }]).map((m) => (p.games[m.id]?.best ? `<div class="challenge"><span>${g.title} ${m.label[i]}</span><b>${p.games[m.id].best}</b></div>` : ""))).join("") || t("Set your first record to see it here.", "Aquí aparecerá tu primer récord.")}
 <h3>${t("Challenges", "Retos")}</h3>
 ${objectives.map(([label, n, max]) => `<div class="challenge">${label} <b>${Math.min(+n, +max)}/${max}</b></div>`).join("")}
 <small>${t("20 active seconds per title. Daily reset at 00:00 UTC. Weekly reset on Monday.", "20 segundos activos por título. Reinicio diario a las 00:00 UTC y semanal los lunes.")}</small>
 <h3 id="achievements">${t("Achievements", "Logros")}</h3>
 ${badges.map(([id, en, es]) => `<div class="challenge">${[en, es][i]}${p.unlocks.includes(id) ? (Number.isFinite(p.unlockedAt[id]) ? new Date(p.unlockedAt[id]).toLocaleDateString(p.language) : "") + svg("check") : ""}</div>`).join("")}
 <p>${t("Saved in this browser.", "Guardado en este navegador.")}</p><button id="profile-done">${t("Done", "Listo")}</button>`);
  q("#profile-done").onclick = () => q<HTMLDialogElement>("body > dialog").close();
  const nick = q<HTMLInputElement>("#nick");
  const shareName = q<HTMLInputElement>("#include-name");
  shareName.onchange = () => {
    p.includeName = shareName.checked;
    save();
  };
  nick.value = p.nickname;
  nick.oninput = () => {
    p.nickname = nick.value.trim().slice(0, 18);
    save();
  };
  document.querySelectorAll<HTMLButtonElement>("[data-face]").forEach(
    (b) =>
      (b.onclick = () => {
        p.avatar = Number(b.dataset.face);
        q("#profile").innerHTML = q(".identity").firstElementChild!.outerHTML =
          avatar(p.avatar);
        document
          .querySelectorAll("[data-face]")
          .forEach((el) => el.setAttribute("aria-pressed", String(el === b)));
        save();
      }),
  );
}
