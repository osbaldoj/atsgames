// Build-time view for a fresh visitor. Only links are interactive until the
// client mounts. No account data, network access or browser state is required.
import type { Copy } from "../kit/core";
import type { Listing } from "../kit/library";
import { migrate } from "../kit/profile";
import { arcadePath, siteName } from "../metadata.mjs";
import { indexGames, select, options, genres, genreLabels } from "./model";
import { discover } from "./sections";
import { brand, icon, esc, toy } from "./ui";
import { art, banner, posterImage, posterCaption } from "./poster";

type Edition = { index: number; code: string; path: string };
type Hub = { id: string; names: string[]; picks?: string[] };

export function firstView(
  catalog: Listing[],
  hubs: Hub[],
  edition: Edition,
  studioPath: string,
  release: string,
) {
  const { code, path, index } = edition;
  const t: Copy = (en, es) => (index ? es : en);
  const url = (id: string) => arcadePath(id, code);
  const studioUrl = path + studioPath + "/";
  const studio = `<a href="${studioUrl}" class="studio-shortcut">${icon("building-2")}${t("Studio", "Estudio")}</a>`;
  const home = `<a href="${path}" class="brand">${brand}</a>`;
  const localized = catalog.map((g) => ({
    ...g,
    title: g.names?.[index] ?? g.title,
  }));
  const categories = (items: Hub[]) =>
    items
      .map((h) => `<a href="${url(h.id)}">${esc(h.names[index])}</a>`)
      .join("");
  const tile = (g: Listing, n: number) =>
    `<article class="poster"><a class="game-link" href="${url(g.id)}"><div class="film">${posterImage(g, n, true)}</div>${posterCaption(g, t)}</a></article>`;
  const links = categories(hubs);
  // Use the catalog's release dates, so rebuilding the same commit produces
  // identical HTML on the local machine and the deployment server.
  const asOf = Math.max(
    ...[release, ...Object.values(options.edits)].map((d) => Date.parse(d)),
  );
  const guest = migrate(null, code);
  const rows = indexGames(localized, guest, t, new Set(), asOf);
  const shelves = discover(
    select(rows, new URLSearchParams(), guest, t),
    guest,
    t,
  );
  let position = 0;
  const sections = shelves
    .map(({ key, title, items }) => {
      const rail = key !== "library";
      return `<section class="shelf-row"><div class="shelf-heading"><h2>${esc(title)}</h2></div>
      <div class="posters${rail ? " strip" : ""}">${items.map((r) => tile(r.g, position++)).join("")}</div></section>`;
    })
    .join("");
  const side = options.genreGroups
    .map(({ label, genres: keys }) => {
      const group = keys
        .filter((key) => rows.some((row) => row.facets.has(key)))
        .map((key) => {
          const glyph =
            options.icons[key as keyof typeof options.icons] ?? "gamepad-2";
          return `<a href="${path}?genre=${key}">${icon(glyph)}${esc((genres[key] ?? genreLabels[key])[index])}</a>`;
        })
        .join("");
      return group
        ? `<details open><summary>${esc(label[index])}${icon("chevron-down")}</summary><nav>${group}</nav></details>`
        : "";
    })
    .join("");
  const header = `<header class="mast"><div class="identity-bar"><a class="initial-menu" href="#categories" aria-label="${t("Categories", "Categorías")}">${icon("menu")}</a>${home}</div>
    <div class="catalog-tools"><a class="finder" href="#browse">${icon("search")}<span>${t("What will you play?", "¿Qué quieres jugar?")}</span></a>${studio}</div>
    <div class="personal"><a href="${url("daily")}" aria-label="${t("Daily challenge", "Reto diario")}">${icon("calendar-days")}</a>
    <a class="initial-favorite" href="${path}?other=favorites" aria-label="${t("Favorites", "Favoritos")}">${icon("heart")}</a><span class="initial-avatar">${toy("controller")}</span><span class="initial-chevron">${icon("chevron-down")}</span></div></header>`;
  const landing = (title: string, description: string) =>
    `<div class="catalog initial-home">${header}
    <aside class="side"><nav><a href="${path}" class="on">${icon("gamepad-2")}${t("Home", "Inicio")}</a>
    <a href="#browse">${icon("compass")}${t("Explore", "Explorar")}</a>
    <a href="${path}?other=recent">${icon("history")}${t("History", "Historial")}</a>
    <a href="${path}?other=favorites">${icon("heart")}${t("Favorites", "Favoritos")}</a>
    <a href="${url("daily")}">${icon("calendar-days")}${t("Daily challenge", "Reto diario")}</a>
    </nav>${side}</aside>
    <div class="content">${banner(t, "surprise", "random", "#browse")}
    <div id="browse" class="grid-v3 highlights">${sections}</div>
    <footer id="categories"><h1>${esc(title)}</h1><p>${esc(description)}</p><nav class="initial-links">${links}</nav></footer>
    </div></div>`;
  return (
    page: Listing | Hub | undefined,
    title: string,
    description: string,
  ) => {
    if (!page) return landing(title, description);
    const back = `<header>${home}<nav class="site-links"><a class="studio-link" href="${studioUrl}">${t("Studio", "Estudio")}</a>
       <a href="${url("classics")}">${t("Classics", "Clásicos")}</a></nav></header>
      <a class="return" href="${path}">← ${siteName}</a>`;
    const grid = (games: Listing[]) =>
      `<section><div class="catalog initial-tiles"><div class="posters">${games.map(tile).join("")}</div></div></section>`;
    const text = `<p>${esc(description)}</p>`;
    if (!("controls" in page)) {
      const members = localized.filter((g) => g.hubs.includes(page.id));
      const picks =
        page.picks?.map((id) => members.find((g) => g.id === id)!) ?? members;
      const images = picks
        .slice(0, 3)
        .map(
          (g) =>
            `<a href="${url(g.id)}"><img src="${art(g.thumbnail ?? g.cover)}" alt=""><strong>${esc(g.title)}</strong></a>`,
        )
        .join("");
      return (
        back +
        `<section class="lobby traditional"><div class="welcome"><h1>${esc(page.names[index])}<b>.</b></h1>${text}</div>
        <div class="picks">${images}</div></section>${grid(members)}`
      );
    }
    const name = esc(page.names?.[index] ?? page.title);
    const related = [
      ...new Set([
        ...(page.similar ?? []),
        ...localized
          .filter((g) => g.category === page.category)
          .map((g) => g.id),
      ]),
    ]
      .flatMap((id) => localized.filter((g) => g.id === id && id !== page.id))
      .slice(0, 4);
    return (
      back +
      `<section class="hero ${page.id} ${page.classic ? "classic-hero" : ""}"><img src="${art(page.cover)}" alt="${name}">
      <div class="info"><div class="eyebrow">${esc((page.subtitle ?? page.genre)[index])}</div>
      <h1>${page.classic ? name : name.split(" ").join(" <br>")}</h1>${text}</div></section>
      <section class="initial-guide"><h2>${t("How to play", "Cómo jugar")}</h2><p>${esc(page.controls[index])}</p>
      ${page.tip ? "<p>" + esc(page.tip[index]) + "</p>" : ""}
      <nav class="initial-links">${categories(hubs.filter((h) => page.hubs.includes(h.id)))}</nav></section>
      ${related.length ? "<h2>" + t("Related games", "Juegos relacionados") + "</h2>" + grid(related) : ""}`
    );
  };
}
