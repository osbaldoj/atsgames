import { browsingPath } from "../metadata.mjs";
import collections from "../collections.json";
import {prefersTouch} from "./input";
import weights from "../affinity.json";
import { checkpoint, lastPlayed } from "./progress";
import type { Listing } from "./library";
import type { Profile } from "./profile";
import { svg, type Copy } from "./core";

export function recommend(
  catalog: Listing[],
  source: Listing,
  history: Listing[],
  touch: boolean,
  player?: Profile,
) {
  const interests = new Set(history.slice(0, 8).flatMap((g) => g.tags));
  const avoid = new Set(history.slice(0, 3));
  const score = (g: Listing) => {
    const match = source.similar?.indexOf(g.id) ?? -1;
    const overlap = g.tags.filter((tag) => source.tags.includes(tag)).length;
    const style = g.engine === source.engine;
    return (
      (match < 0 ? 0 : weights.preferred - match * weights.preferredStep) +
      Number(g.category === source.category) * weights.sameGenre +
      overlap * weights.mechanic +
      Number(style) * weights.presentation +
      Number(!!source.classic === !!g.classic) * weights.family +
      Number(g.pace === source.pace) * weights.duration +
      Number(g.local === source.local) * weights.local +
      Number(g.inputs.some((k) => source.inputs.includes(k))) *
        weights.controls +
      Math.min(
        weights.interestLimit,
        g.tags.filter((tag) => interests.has(tag)).length,
      ) +
      Math.min(
        weights.returnLimit,
        Math.log2(
          1 +
            (player?.activity[g.id] ?? 0) +
            (player?.games[g.id]?.victories ?? 0),
        ),
      ) -
      Number(avoid.has(g)) * weights.recentPenalty
    );
  };
  const ranked = catalog
    .filter((g) => g.id !== source.id && (!touch || g.inputs.includes("touch")))
    .map((g) => ({ g, score: score(g) }))
    .sort((a, b) => b.score - a.score);
  const picks: Listing[] = [];
  while (picks.length < 6 && ranked.length) {
    const row = ranked.shift()!;
    picks.push(row.g);
    for (const other of ranked)
      if (
        other.g.category === row.g.category &&
        !source.similar?.includes(other.g.id)
      )
        other.score -= weights.overlapPenalty;
    ranked.sort((a, b) => b.score - a.score);
  }
  return picks.concat(ranked.map((row) => row.g));
}
export function newGames(catalog: Listing[]) {
  return catalog
    .filter((g) => g.releaseOrder)
    .sort((a, b) => a.releaseOrder! - b.releaseOrder!)
    .slice(0, 12);
}

export const ordered = (catalog: Listing[], ids: string[]) => [
  ...new Set(
    ids
      .map((id) =>
        catalog.find((g) => g.id === id || g.modes?.some((m) => m.id === id)),
      )
      .filter((g): g is Listing => !!g),
  ),
];
export const href = (g: Listing, p: Profile) => {
  const mode =
    g.modes?.find((m) => p.recent[0] === m.id) ??
    g.modes?.find((m) => p.recent.includes(m.id));
  return (
    browsingPath(g.id) +
    (mode && mode.id !== g.id ? "?mode=" + mode.key : "")
  );
};
export const isFavorite = (g: Listing, p: Profile) =>
  p.favorites.some((id) => g.id === id || g.modes?.some((m) => m.id === id));
export const heart = (g: Listing, p: Profile, t: Copy) =>
  `<button class="save-heart" data-save="${g.id}" aria-label="${t("Favorite", "Favorito")} · ${g.title}" aria-pressed="${isFavorite(g, p)}">${svg("heart")}</button>`;
export const quick = (
  g: Listing,
  p: Profile,
  t: Copy,
  target = href(g, p),
  resume = false,
) =>
  `<button class="quick" data-quick="${target}" aria-label="${resume ? t("Continue", "Continuar") : t("Play", "Jugar")} ${g.title}">${svg("play")}</button>`;
export const controls = (g: Listing, t: Copy) =>
  g.inputs
    .map(
      (k) =>
        (
          ({
            touch: t("Touch", "Táctil"),
            keyboard: t("Keyboard", "Teclado"),
            mouse: t("Mouse", "Ratón"),
            gamepad: t("Controller", "Mando"),
          }) as Record<string, string>
        )[k],
    )
    .join(" · ");
export function rail(
  id: string,
  title: string,
  games: Listing[],
  p: Profile,
  t: Copy,
  link?: string,
  progress?: Map<Listing, ReturnType<typeof checkpoint>>,
) {
  if (!games.length) return "";
  return `<section class="rail" data-rail="${id}"><div class="rail-head"><h2>${title}</h2>${link ? `<a href="${browsingPath(link)}">${t("See all", "Ver todo")} →</a>` : ""}
 <div class="rail-nav" ${games.length < 2 ? "hidden" : ""}><button data-step="-1" aria-label="${t("Previous", "Anterior")} · ${title}">${svg("left")}</button><button data-step="1" aria-label="${t("Next", "Siguiente")} · ${title}">${svg("right")}</button></div></div>
 <div class="strip">${games
   .map((g) => {
     const resume = progress?.get(g);
     const history = resume || id === "recent";
     const key =
       resume?.id ??
       p.recent.find(
         (key) => g.id === key || g.modes?.some((m) => m.id === key),
       ) ??
       g.id;
     const mode = g.modes?.find((m) => m.id === key);
     const target = mode
       ? browsingPath(g.id) + (mode.id !== g.id ? "?mode=" + mode.key : "")
       : href(g, p);
     const best = p.games[key]?.best;
     const meta = history
       ? [
           resume?.label,
           lastPlayed(p, key, t),
           best ? t("Best", "Récord") + " " + best : "",
         ]
           .filter(Boolean)
           .join(" · ")
       : "";
     return `<article class="pick-card" data-preview="${g.preview ?? ""}">
 <a href="${target}"><div class="film"><img src="/games/art/${g.thumbnail}" loading="lazy" alt=""><small>${controls(g, t)}</small></div><strong>${g.title}</strong>${meta ? `<small class="progress-info">${meta}</small>` : ""}</a>${heart(g, p, t)}${quick(g, p, t, target, !!resume)}</article>`;
   })
   .join("")}</div></section>`;
}
export function browse(catalog:Listing[], t:Copy){
 const items=collections.filter(h=>h.browse)
 const i=+ (t('en','es')==='es')
 return '<nav class="arcade-categories" aria-label="'+t('Categories','Categorías')+'">'+items.map(h=>{
  const count=catalog.filter(g=>g.hubs.includes(h.id)).length
  return '<a href="'+browsingPath(h.id)+'">'+h.names[i]+'<small>'+count+'</small></a>'
 }).join('')+'</nav>'
}
export function shelves(
  catalog: Listing[],
  p: Profile,
  t: Copy,
  featured: Listing[],
  daily: string,
) {
  const recent = ordered(catalog, p.recent);
  const progress = new Map(
    [...recent, ...catalog.filter((g) => !recent.includes(g))].map(
      (g) => [g, checkpoint(g, p, t)] as const,
    ),
  );
  const saved = [...progress.keys()].filter((g) => progress.get(g));
  const history = recent.filter((g) => !progress.get(g));
  const choices = catalog.filter((g) => !featured.includes(g));
  const suggested = ordered(catalog, [...p.recent, ...p.favorites]);
  const games = (test: (g: Listing) => boolean) =>
    choices.filter(test).slice(0, 12);
  return (
    rail(
      "resume",
      t("Continue playing", "Seguir jugando"),
      saved,
      p,
      t,
      undefined,
      progress,
    ) +
    (saved.length
      ? ""
      : rail("recent", t("Recently played", "Recientes"), history, p, t)) +
    daily +
    rail(
      "new",
      t("Recently added", "Recién añadidos"),
      newGames(choices),
      p,
      t,
      "new-games",
    ) +
    (saved.length
      ? rail("recent", t("Recently played", "Recientes"), history, p, t)
      : "") +
    (suggested.length
      ? rail(
          "personal",
          t("For you", "Para ti"),
          recommend(
            choices,
            suggested[0],
            suggested,
            prefersTouch(),
            p,
          )
            .filter((g) => !suggested.includes(g))
            .slice(0, 6),
          p,
          t,
        )
      : "") +
    rail(
      "originals",
      "ATS Originals",
      games((g) => !g.classic),
      p,
      t,
      "arcade",
    ) +
    rail(
      "quick",
      t("Quick games", "Partidas rápidas"),
      games((g) => g.pace === "short"),
      p,
      t,
      "quick-games",
    ) +
    rail(
      "classics",
      t("Classics", "Clásicos"),
      games((g) => !!g.classic),
      p,
      t,
      "classics",
    ) +
    rail(
      "together",
      t("Play together", "Jueguen juntos"),
      games((g) => g.local),
      p,
      t,
      "two-player-games",
    ) +
    rail(
      "brain",
      t("Brain training", "Lógica y números"),
      games((g) => g.hubs.includes("puzzle-games")),
      p,
      t,
      "puzzle-games",
    )
  );
}
export function spotlight(games: Listing[], p: Profile, t: Copy) {
  const [lead, ...others] = games,
    i = +(p.language === "es");
  return `<section class="spotlight picks" aria-label="${t("Featured", "Destacados")}">
 <div class="lead" data-preview="${lead.preview ?? ""}"><div class="film"><img fetchpriority="high" src="/games/art/${lead.cover}" alt=""></div>
 <div class="lead-copy"><div class="eyebrow"><i></i>${t("Editor's pick", "Selección de ATS")}</div><h1><span class="sr-only">ATS Arcade · </span><a href="${href(lead, p)}">${lead.title}</a></h1>
 <p>${lead.description[i]}</p><div class="hero-inputs">${svg("pad")} ${controls(lead, t)}</div><div class="row"><button class="primary" data-quick="${href(lead, p)}">${svg("play")}${t("Play now", "Jugar ahora")}</button>
 <button id="explore">${t("All games", "Todos los juegos")} ↓</button></div></div>
 <div class="reel">${lead.preview ? `<button id="preview" aria-label="${t("Gameplay preview", "Vista previa")}">${svg("play")}</button>` : ""}
 <button data-rotate="-1" aria-label="${t("Previous", "Anterior")}">${svg("left")}</button><button data-rotate="1" aria-label="${t("Next", "Siguiente")}">${svg("right")}</button></div></div>
 ${others.map((g) => `<a href="${href(g, p)}" data-preview="${g.preview ?? ""}"><div class="film"><img src="/games/art/${g.thumbnail}" alt=""></div><strong>${g.title}</strong></a>`).join("")}</section>`;
}
