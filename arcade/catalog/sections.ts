import type { Copy } from "../kit/core";
import type { Profile } from "../kit/profile";
import { isFavorite } from "../kit/discovery";
import { type Row, options } from "./model";
import { totals, read, write } from "./ratings";

// Round the blend as a whole so smaller shelves never gain or lose a slot.
function quotas(size: number) {
  const { preferences, popular, discovery } = options.mix;
  const weights = [preferences, popular, discovery];
  const sum = weights.reduce((a, b) => a + b);
  const raw = weights.map((w) => (w * size) / sum);
  const counts = raw.map(Math.floor);
  const order = raw
    .map((v, i) => ({ i, remainder: v - counts[i] }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { i } of order.slice(0, size - counts.reduce((a, b) => a + b)))
    counts[i]++;
  return counts;
}

function forYou(rows: Row[], available: Set<Row>, p: Profile) {
  const known = rows.filter(
    (r) => r.saved || r.recency >= 0 || isFavorite(r.g, p),
  );
  const genres = new Set(known.map((r) => r.g.category));
  const pool = [...available].filter(
    (r) => r.recency < 0 && !isFavorite(r.g, p),
  );
  const [personal, popular, discovery] = quotas(options.shelfSize);
  const counts = new Map<string, number>();
  const picks = new Set<Row>();
  function take(
    source: Row[],
    limit: number,
    newGenre = false,
    cap = options.mix.perGenre,
  ) {
    for (const row of source) {
      if (limit <= 0 || picks.size >= options.shelfSize) break;
      const genre = row.g.category;
      const count = counts.get(genre) ?? 0;
      if (
        picks.has(row) ||
        count >= cap ||
        (newGenre && (count || genres.has(genre)))
      )
        continue;
      picks.add(row);
      counts.set(genre, count + 1);
      limit--;
    }
  }
  const priority = (r: Row) => {
    const i = options.order.indexOf(r.g.id);
    return i < 0 ? Infinity : i;
  };
  const hot = pool
    .slice()
    .sort(
      (a, b) =>
        (totals[b.g.id]?.trend || 0) - (totals[a.g.id]?.trend || 0) ||
        (totals[b.g.id]?.played || 0) - (totals[a.g.id]?.played || 0) ||
        priority(a) - priority(b),
    );
  // Reserve trending slots first, then use the existing personalized ranking.
  take(hot, popular);
  const leaders = [...picks];
  const related = pool
    .slice()
    .sort(
      (a, b) =>
        Number(genres.has(b.g.category)) - Number(genres.has(a.g.category)),
    );
  take(related, personal);
  take(pool, discovery, true);
  take(pool, options.shelfSize);
  take(pool, options.shelfSize, false, Infinity);
  const results = [...picks].slice(leaders.length);
  results.splice(Math.ceil(personal / 2), 0, ...leaders);
  return results;
}

export function discover(matches: Row[], p: Profile, t: Copy) {
  const available = new Set(matches);
  const sections: { key: string; title: string; items: Row[] }[] = [];
  function group(
    key: string,
    title: string,
    source: Row[],
    limit = options.shelfSize,
  ) {
    const items = source.filter((row) => available.has(row)).slice(0, limit);
    if (!items.length) return;
    items.forEach((row) => available.delete(row));
    sections.push({ key, title, items });
  }
  const featured = options.featured.flatMap((id) =>
    matches.filter((row) => row.g.id === id),
  );
  const recents = matches
    .filter((r) => r.saved)
    .sort(
      (a, b) =>
        (a.recency < 0 ? Infinity : a.recency) -
        (b.recency < 0 ? Infinity : b.recency),
    );
  group("saved", t("Continue playing", "Seguir jugando"), recents, Infinity);
  group("featured", t("Featured games", "Destacados"), featured);
  if (recents.length || p.recent.length || p.favorites.length)
    group("personal", t("For you", "Para ti"), forYou(matches, available, p));
  group(
    "updated",
    t("Recently updated", "Actualizados"),
    matches
      .filter((row) => row.facets.has("updated"))
      .sort((a, b) => b.updated - a.updated),
  );
  group(
    "short",
    t("Quick games", "Partidas rápidas"),
    matches.filter((row) => row.facets.has("short")),
  );
  group("library", t("Explore all games", "Explorar todos"), matches, Infinity);
  return sections;
}

export function favoriteUpdates(rows: Row[], p: Profile) {
  return rows.filter(
    (r) =>
      isFavorite(r.g, p) &&
      r.facets.has("updated") &&
      r.updated > Number(read("seen." + r.g.id)),
  );
}
export function acknowledge(rows: Row[]) {
  for (const row of rows) write("seen." + row.g.id, String(row.updated));
}

export function searchResults(matches: Row[], global: Row[], t: Copy) {
  const inside = new Set(matches);
  const outside = global.filter((r) => !inside.has(r));
  return [
    { key: "matches", title: "", items: matches },
    {
      key: "outside",
      title: t("Outside your filters", "Fuera de tus filtros"),
      items: outside,
    },
  ].filter((group) => group.items.length);
}
