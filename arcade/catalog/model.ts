import options from "./options.json";
import type { Listing } from "../kit/library";
import type { Profile } from "../kit/profile";
import type { Copy } from "../kit/core";
import { ordered, recommend, isFavorite } from "../kit/discovery";
import { checkpoint } from "../kit/progress";
import { schedule, extras, boardTasks, mateTask, today } from "../kit/daily";
import { prefersTouch } from "../kit/input";
import { totals } from "./ratings";
export { options };
export const genres: Record<string, string[]> = options.genres;
// Promote sections in navigation without renumbering existing category events.
export const genreOrder = [
  ...new Set([
    "all",
    ...Object.keys(options.featuredGenres),
    ...Object.keys(genres),
  ]),
];
export const genreLabels: Record<string, string[]> = {
  ...genres,
  ...options.featuredGenres,
};
const extra = Object.entries(options.extra).map(([key, ids]) => ({
  key,
  ids: new Set(ids.split(" ")),
}));
const tidy = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const aliases: Record<string, string> = {
  toddlers:
    "toddler toodlers pequeños infantil preescolar bebés niños 2 3 años ages",
  pairs: "memorama memoria memory",
  snake: "serpiente vibora culebra",
  chess: "ajedrez",
  "eight-ball-pool": "8 ball pool billar",
  "number-grid": "sudoku sudoko",
  racing: "autos conducir carros coches driving cars",
  gamepad: "control mando controller",
  offline: "sin internet sin conexion",
  mobile: "movil celular telefono touch",
  desktop: "pc computadora ordenador desktop",
  keyboard: "teclado",
  mouse: "raton",
};
export function fuzzy(term: string, word: string) {
  if (term.length < 4 || Math.abs(term.length - word.length) > 1) return false;
  if (term.length > word.length) return fuzzy(word, term);
  let i = 0;
  while (i < term.length && term[i] === word[i]) i++;
  return (
    term.slice(i + Number(term.length === word.length)) === word.slice(i + 1) ||
    (term[i] === word[i + 1] &&
      term[i + 1] === word[i] &&
      term.slice(i + 2) === word.slice(i + 2))
  );
}
export const devices = (g: Listing) => [
  ...(g.inputs.includes("touch") ? ["mobile", "tablet"] : []),
  ...(g.inputs.some((v) => v === "keyboard" || v === "mouse")
    ? ["desktop"]
    : []),
];
export function groups(t: Copy) {
  return {
    genre: t("Genres", "Géneros"),
    device: t("Device", "Dispositivo"),
    input: t("Controls", "Controles"),
    time: t("Session", "Duración"),
    players: t("Players", "Jugadores"),
    orientation: t("Orientation", "Orientación"),
    network: t("Connection", "Conexión"),
    rating: t("Minimum rating", "Valoración mínima"),
    other: t("More options", "Más opciones"),
  };
}
export function labels(t: Copy) {
  return {
    device: {
      mobile: t("Mobile", "Celular"),
      desktop: t("Computer", "Computadora"),
      tablet: t("Tablet", "Tableta"),
    },
    input: {
      gamepad: t("Controller", "Control"),
      touch: t("Touch", "Táctil"),
      mouse: t("Mouse", "Ratón"),
      keyboard: t("Keyboard", "Teclado"),
      gesture: t("Gestures", "Gestos"),
      onehand: t("One hand", "Una mano"),
    },
    time: {
      short: "< 5 min",
      medium: "5–15 min",
      long: "15–30 min",
      extended: "+30 min",
      open: t("Open-ended", "Sin límite"),
    },
    players: {
      solo: t("Single player", "Un jugador"),
      computer: t("Vs. computer", "Contra la máquina"),
      duo: t("Two players · local", "Dos jugadores · local"),
    },
    orientation: {
      portrait: t("Portrait", "Vertical"),
      landscape: t("Landscape", "Horizontal"),
      both: t("Both", "Ambas"),
    },
    network: {
      offline: t("Offline", "Sin conexión"),
      downloaded: t("Downloaded", "Descargados"),
      internet: t("Online only", "Requiere internet"),
    },
    rating: { "3": "3 ★ +", "4": "4 ★ +", "4.5": "4.5 ★ +" },
    other: {
      new: t("New games", "Nuevos"),
      updated: t("Updated", "Actualizados"),
      original: "ATS Originals",
      favorites: t("Favorites", "Favoritos"),
      unplayed: t("Never played", "Sin jugar"),
      recent: t("Recently played", "Recientes"),
      saved: t("Continue playing", "Seguir jugando"),
      daily: t("Today's challenges", "Retos de hoy"),
      procedural: t("Procedural", "Procedural"),
      endless: t("Endless", "Infinito"),
      campaign: t("Campaign", "Campaña"),
    },
  };
}
export const sorts = (t: Copy) => ({
  recommended: t("Recommended", "Recomendados"),
  played: t("Most played", "Más jugados"),
  trend: t("Trending", "Tendencias"),
  best: t("Highest rated", "Mejor valorados"),
  votes: t("Most rated", "Más valorados"),
  new: t("Recently added", "Recién añadidos"),
  updated: t("Recently updated", "Actualizados"),
  az: "A–Z",
  za: "Z–A",
  recent: t("Recently played", "Recientes"),
  time: t("Shortest sessions", "Más cortos"),
});
export const duration = (g: Listing) =>
  (extra.find((x) => ["open", "extended"].includes(x.key) && x.ids.has(g.id))
    ?.key as "open" | "extended" | undefined) ?? g.pace;
export function indexGames(
  catalog: Listing[],
  p: Profile,
  t: Copy,
  downloaded: Set<string>,
  now = Date.now(),
) {
  const recent = ordered(catalog, p.recent),
    interests = ordered(catalog, [...p.favorites, ...p.recent]);
  const day = today(now),
    daily = [
      ...schedule(day),
      ...extras(day),
      ...boardTasks(day),
      mateTask(day),
    ].map((a) => a.id);
  const primary = interests.length
    ? recommend(catalog, interests[0], interests, prefersTouch(), p)
    : ordered(catalog, [...options.featured, ...options.order]);
  // Preserve editorial order, then mix genres even when many titles have the same rank.
  const counts = new Map<string, number>();
  const rest = catalog
    .filter((g) => !primary.includes(g))
    .sort((a, b) => (a.feature ?? 100) - (b.feature ?? 100))
    .map((g) => {
      const priority = counts.get(g.category) ?? 0;
      counts.set(g.category, priority + 1);
      return { g, priority };
    })
    .sort((a, b) => a.priority - b.priority)
    .map(({ g }) => g);
  const picks = [...primary, ...rest];
  const edits: Record<string, string> = options.edits;
  return catalog.map((g) => {
    const flags = extra.filter((x) => x.ids.has(g.id)).map((x) => x.key);
    const saved = checkpoint(g, p, t),
      added = Date.parse(g.added ?? "") || 0,
      updated = Date.parse(edits[g.id]) || 0,
      played =
        recent.includes(g) || !!p.games[g.id]?.lastPlayed || !!p.activity[g.id];
    const orient = g.orientations ?? ["portrait", "landscape"];
    const facets = new Set([
      ...flags,
      g.category,
      ...devices(g),
      ...g.inputs,
      ...orient,
      orient.length === 2 ? "both" : "",
      g.classic ? "classic" : "original",
      g.offline ? "offline" : "internet",
      downloaded.has(g.id) ? "downloaded" : "",
      g.opponent || flags.includes("ai") ? "computer" : "",
      g.local ? "duo" : "",
      !g.local || g.opponent || !g.classic ? "solo" : "",
      duration(g),
      played ? "recent" : "unplayed",
      added && added <= now && now - added < options.newDays * 864e5
        ? "new"
        : "",
      daily.includes(g.id) ? "daily" : "",
      saved ? "saved" : "",
      updated && updated <= now && now - updated < options.updatedDays * 864e5
        ? "updated"
        : "",
    ]);
    const title = tidy(
      [
        g.title,
        ...(g.names ?? []),
        ...(g.aliases ?? []),
        g.id,
        aliases[g.id],
      ].join(" "),
    );
    const text = tidy(
      [
        title,
        ...g.genre,
        ...g.tags,
        ...[...facets].flatMap((k) => [
          k,
          ...(genres[k]?.slice(0, 2) ?? []),
          aliases[k],
        ]),
      ].join(" "),
    );
    const rank = picks.indexOf(g);
    return {
      g,
      saved,
      added,
      updated,
      facets,
      title,
      text,
      words: text.split(/[\s-]+/),
      rank,
      recency: recent.indexOf(g),
    };
  });
}
export type Row = ReturnType<typeof indexGames>[number];
export function has(r: Row, key: string, p: Profile) {
  if (key === "favorites") return isFavorite(r.g, p);
  if (["3", "4", "4.5"].includes(key))
    return (totals[r.g.id]?.avg ?? 0) >= +key;
  return r.facets.has(key);
}
export function select(
  rows: Row[],
  params: URLSearchParams,
  p: Profile,
  t: Copy,
) {
  const q = tidy(params.get("q") || ""),
    terms = q.split(/\s+/);
  const filter = Object.keys(groups(t))
    .flatMap((k) => {
      const values = params.getAll(k);
      return k === "other" || k === "network"
        ? values.map((v) => [v])
        : [values];
    })
    .filter((a) => a.length);
  const by = params.get("sort") || "recommended";
  const compare = new Intl.Collator(p.language, { numeric: true });
  const score = (r: Row) => {
    const g = r.g,
      v = totals[g.id],
      avg = v?.avg ?? 0,
      count = v?.count ?? 0;
    switch (by) {
      case "played":
        return -(v?.played ?? 0);
      case "trend":
        return -(v?.trend ?? 0);
      case "votes":
        return -count;
      case "best":
        return count ? -(avg * count + 3.5 * 8) / (count + 8) : 0;
      case "new":
        return g.releaseOrder ?? 9999;
      case "updated":
        return -r.updated;
      case "recent":
        return r.recency < 0 ? 9999 : r.recency;
      case "time":
        return ["short", "medium", "long", "extended", "open"].indexOf(
          duration(g),
        );
      default:
        return r.rank;
    }
  };
  return rows
    .filter(
      (r) =>
        filter.every((keys) => keys.some((k) => has(r, k, p))) &&
        (!q ||
          terms.every(
            (term) =>
              r.text.includes(term) || r.words.some((w) => fuzzy(term, w)),
          )),
    )
    .sort((a, b) => {
      if (q) {
        const relevance = (r: Row) =>
          tidy(r.g.title) === q
            ? 0
            : r.title.includes(q)
              ? 1
              : r.text.includes(q)
                ? 2
                : 3;
        const diff = relevance(a) - relevance(b);
        if (diff) return diff;
      }
      if (by === "az" || by === "za")
        return compare.compare(a.g.title, b.g.title) * (by === "az" ? 1 : -1);
      return score(a) - score(b) || a.rank - b.rank;
    });
}
let webgl: boolean | undefined;
export function surprise(rows: Row[], p: Profile, avoid: string[]) {
  const device = prefersTouch() ? "mobile" : "desktop";
  const pad = document.documentElement.dataset.input === "pad";
  const interests = new Set(
    rows.filter((r) => has(r, "favorites", p)).map((r) => r.g.category),
  );
  const pool = rows.filter(
    (r) =>
      r.facets.has(device) &&
      (!pad || r.facets.has("gamepad")) &&
      (navigator.onLine || r.facets.has("downloaded")) &&
      (r.g.engine !== "webgl2" ||
        (webgl ??= !!document.createElement("canvas").getContext("webgl2"))),
  );
  const fresh = pool.filter((r) => !avoid.includes(r.g.id) && r.recency < 0);
  return (
    fresh.length
      ? fresh
      : pool.length > 1
        ? pool.filter((r) => r.g.id !== avoid[0])
        : pool
  )
    .map((r) => ({
      r,
      n:
        Math.random() *
        (1 +
          Number(interests.has(r.g.category)) +
          0.5 * Number(r.facets.has("unplayed"))),
    }))
    .sort((a, b) => b.n - a.n)[0]?.r;
}
