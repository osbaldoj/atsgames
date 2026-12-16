import type { Copy } from "../kit/core";
import type { Profile } from "../kit/profile";
import { isFavorite } from "../kit/discovery";
import { type Row, options } from "./model";
import { totals, read, write } from "./ratings";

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
  group("saved", t("Continue playing", "Seguir jugando"), recents);
  group("featured", t("Featured games", "Destacados"), featured);
  const trending = matches
    .filter((r) => totals[r.g.id]?.trend > 0)
    .sort((a, b) => totals[b.g.id].trend - totals[a.g.id].trend);
  group("trend", t("Trending", "Tendencias"), trending);
  if (p.recent.length || p.favorites.length)
    group(
      "personal",
      t("For you", "Para ti"),
      matches.filter((row) => row.recency < 0),
    );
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
