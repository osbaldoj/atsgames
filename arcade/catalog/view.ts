import collections from "../collections.json";
import { type Copy } from "../kit/core";
import { type Listing, art, modeUrl, avatar, hubPath } from "../kit/library";
import type { Profile } from "../kit/profile";
import { isFavorite, href } from "../kit/discovery";
import { lastPlayed } from "../kit/progress";
import { studio } from "../kit/entry";
import {
  options,
  genres,
  genreOrder,
  sorts,
  labels,
  duration,
  type Row,
} from "./model";
import { ui, brand, icon, toy, badges, deviceIcons, esc } from "./ui";
import { summary } from "./ratings";
export function banner(
  t: Copy,
  variant: keyof typeof options.banners = "surprise",
  target = "random",
) {
  const [en, es, pose] = options.banners[variant];
  return `<section class="cosmos"><div><strong>${t(en, es)}</strong><button data-act="${target}">${icon("dice-5")}${target === "random" ? t("Surprise me", "Sorpréndeme") : t("Explore", "Explorar")}${icon("chevron-right")}</button></div>${pose === "controller" ? `<span class="mascot toy"><img src="${ui}${pose}.webp" alt=""></span>` : toy(pose)}</section>`;
}
export function card(r: Row, p: Profile, t: Copy, n: number, resume = false) {
  const { g, saved } = r,
    on = isFavorite(g, p),
    link = saved ? modeUrl(g, saved.id) : href(g, p);
  const record = p.games[saved?.id ?? g.id]?.best;
  const tag =
    r.facets.has("updated") && r.updated >= r.added
      ? t("Updated", "Actualizado")
      : r.facets.has("new")
        ? t("New", "Nuevo")
        : "";
  const info = labels(t).time[duration(g)];
  const title = esc(g.title),
    fav = t("Favorite", "Favorito");
  return `<article class="poster" data-id="${g.id}" data-preview="${g.preview || ""}"><a class="game-link" href="${link}"><div class="film"><img ${n >= 10 ? 'loading="lazy"' : ""} src="${art(g.thumbnail || g.cover)}" ${g.small && navigator.onLine ? `srcset="${art(g.small)} 300w, ${art(g.thumbnail!)} 520w" sizes="(max-width:600px) 45vw, 330px"` : ""} width="520" height="260" alt="">${tag ? `<span class="release">${tag}</span>` : ""}${record ? `<span class="record">${icon("trophy")}${Number(record).toLocaleString(p.language)}</span>` : ""}</div><b>${title}</b><div class="facts">${summary(g.id, info)}${badges(g, t)}</div>${resume && saved ? `<small>${esc(saved.label)}${lastPlayed(p, saved.id, t) ? `<span class="last-played"> · ${lastPlayed(p, saved.id, t)}</span>` : ""}</small>` : ""}</a><button class="like" aria-label="${fav} · ${title}" title="${fav}" aria-pressed="${on}" data-save="${g.id}">${icon("heart")}</button><button class="instant${resume ? " resume" : ""}" data-quick="${link}" aria-label="${resume ? t("Continue", "Continuar") : t("Play", "Jugar")} ${title}">${icon("circle-play")}${resume ? t("Resume", "Continuar") : ""}</button></article>`;
}
export function shell(p: Profile, t: Copy, rows: Row[], installed: boolean) {
  const favorite = t("Favorites", "Favoritos"),
    home = t("Home", "Inicio"),
    explore = t("Explore", "Explorar"),
    player = t("Profile", "Perfil"),
    daily = t("Daily challenge", "Reto diario"),
    settings = t("Settings", "Ajustes"),
    random = t("Surprise me", "Sorpréndeme"),
    find = t("What will you play?", "¿Qué quieres jugar?"),
    filters = t("Filters", "Filtros"),
    close = t("Close", "Cerrar"),
    all = t("All", "Todos"),
    sort = sorts(t),
    l = labels(t),
    other = l.other;
  const list = genreOrder.filter(
    (k) => k === "all" || rows.some((r) => r.facets.has(k)),
  );
  const nav = (key: string, s: string, name: string, only = false, id = "") =>
    `<button ${id ? 'id="' + id + '"' : ""} data-act="${key}" title="${name}" aria-label="${name}">${icon(s)}${only ? "" : "<span>" + name + "</span>"}</button>`;
  const genre = (k: string, sidebar = false) => {
    const [a, b] = genres[k];
    return `<button data-genre="${k}" title="${t(a, b)}" aria-label="${t(a, b)}">${sidebar ? icon(options.icons[k as keyof typeof options.icons] ?? "gamepad-2") : `<i>${toy(k)}</i>`}<span>${t(a, b)}</span></button>`;
  };
  const account = `${nav("profile", "user-round", player)}${nav("achievements", "trophy", t("Achievements", "Logros"))}${nav("settings", "settings", settings)}${installed ? "" : nav("install", "arrow-down-to-line", t("Install", "Instalar"))}${nav("language", "languages", t("Language", "Idioma"))}<a href="${studio(p.language)}" title="${t("Studio", "Estudio")}">${icon("building-2")}<span>${t("Studio", "Estudio")}</span></a>${nav("help", "circle-help", t("Help", "Ayuda"))}`;
  const dailyLink = `<a href="${hubPath("daily")}" title="${daily}">${icon("calendar-days")}<span>${daily}</span></a>`;
  const shortcuts = collections
    .filter((collection) => collection.footer)
    .map(({ id, names }) =>
      id === "daily"
        ? dailyLink
        : `<a href="${hubPath(id)}">${esc(t(names[0], names[1]))}</a>`,
    )
    .join("");
  const primary = `${rows.some((r) => r.saved) ? nav("saved", "circle-play", other.saved) : ""}${nav("recent", "history", t("History", "Historial"))}${nav("favorites", "heart", favorite)}${dailyLink}`;
  return `<div class="catalog">
<header class="mast"><div class="identity-bar">${nav("collapse", "menu", t("Toggle menu", "Alternar menú"), true)}<a href="${location.pathname}">${brand}</a></div>
<div class="catalog-tools"><div class="finder">${icon("search")}<input type="search" maxlength="70" id="search" placeholder="${find}" aria-label="${find}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="suggestions" aria-autocomplete="list">${nav("reset-search", "x", t("Clear search", "Borrar búsqueda"), true)}<div id="suggestions" role="listbox" hidden></div></div>
<a class="studio-shortcut" href="${studio(p.language)}">${icon("building-2")}${t("Studio", "Estudio")}</a></div>
<div class="personal"><a class="daily-shortcut" href="${hubPath("daily")}" aria-label="${daily}" title="${daily}">${icon("calendar-days")}</a>${nav("favorites", "heart", favorite, true)}<button id="profile" data-act="menu" aria-label="${player}" aria-expanded="false">${p.avatar ? avatar(p.avatar) : toy("controller")}</button>${nav("menu", "chevron-down", t("Account menu", "Menú de perfil"), true)}<div class="account" hidden>${account}${primary}</div></div></header>
<aside class="side"><nav>${nav("home", "gamepad-2", home)}${nav("catalog", "compass", explore)}${primary}</nav>${options.genreGroups
    .map(
      ({ label, genres: keys }) =>
        `<details open><summary>${t(label[0], label[1])}${icon("chevron-down")}</summary><nav>${keys
          .filter((k) => list.includes(k))
          .map((k) => genre(k, true))
          .join("")}</nav></details>`,
    )
    .join("")}
<details open><summary>${t("Collections", "Colecciones")}${icon("chevron-down")}</summary><nav>${nav("new", "sparkles", other.new)}${nav("played", "flame", sort.played)}${nav("best", "star", sort.best)}${nav("original", "trophy", other.original)}${nav("short", "clock-3", t("Quick games", "Juegos rápidos"))}${nav("duo", "users", t("Two players", "Dos jugadores"))}${nav("offline", "cloud-download", l.network.offline)}${nav("gamepad", "gamepad-2", l.input.gamepad)}</nav></details><nav>${account}</nav></aside>
<div class="content"><span id="pad-status" role="status"></span><span id="update" role="status"></span>${banner(t)}<div class="news" hidden></div>
<div class="grid-v3 highlights"></div>
<div class="toolbar"><div class="heading"><h1>${t("Explore games", "Explorar juegos")}</h1><button class="all-games" data-act="catalog"></button><div class="sort">${icon("chevron-down")}<select id="sort" aria-label="${t("Sort", "Ordenar")}">${Object.entries(
    sort,
  )
    .map(([k, v]) => `<option value="${k}">${v}</option>`)
    .join("")}</select></div></div>
<div class="swipe">${list.map((k) => genre(k)).join("")}</div><div class="dots"></div>
<div class="quick-filters">${nav("all", "globe", all)}${Object.entries(
    deviceIcons,
  )
    .map(([k, s]) =>
      nav(
        k,
        s,
        k === "gamepad"
          ? l.input.gamepad
          : l.device[k as keyof typeof l.device],
      ),
    )
    .join(
      "",
    )}${nav("filters", "sliders-horizontal", filters)}${nav("random", "dice-5", random, true)}</div></div>
<div class="chosen" aria-live="polite"></div><div class="grid-v3" id="library"></div><div id="consent"></div><div class="end-links">${shortcuts}${nav("settings", "settings", settings, false, "settings")}<a href="${studio(p.language)}">${t("Studio", "Estudio")}</a></div>
</div>
<nav class="dock">${nav("home", "house", home)}${nav("catalog", "gamepad-2", explore)}${nav("favorites", "heart", favorite)}${nav("profile", "user-round", player)}</nav>
<dialog class="sheet" aria-label="${filters}"><div class="sheet-title"><h2>${filters}</h2>${nav("close", "x", close, true)}</div><div class="facets"></div><div class="apply">${nav("clear", "list-restart", t("Clear", "Limpiar"))}<button data-act="apply"></button></div></dialog>
</div>`;
}
