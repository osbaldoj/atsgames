// Shared by the static generator, the client router and the language worker.
export const siteName = "ATS Games";
export const homeCover = "ats-games.jpg";

export function homeMetadata(count, index) {
  const heading = index
    ? count + " juegos gratis en tu navegador"
    : count + " Free Browser Games";
  const description = index
    ? "Juega al ajedrez, al solitario o a Fruit Merge gratis desde tu celular o computadora. Descubre puzles, juegos de mesa y retos diarios sin instalar nada."
    : "Play chess, solitaire and Fruit Merge in your browser. Explore free puzzles, board games and daily challenges on mobile or desktop without a download.";
  return { title: siteName + " | " + heading, description };
}

export function gameTitle(name, index, headline) {
  if (headline) return headline[index] + " | " + siteName;
  return (
    (index
      ? "Juega a " + name + " gratis"
      : "Play " + name + " Online for Free") +
    " | " +
    siteName
  );
}

export function collectionTitle(collection, index) {
  return (collection.searchNames ?? collection.names)[index] + " | " + siteName;
}
export function arcadePath(id, code) {
  return "/games/" + id + "/" + (code === "es" ? "es/" : "");
}
// URL-based so navigation is stable across history changes and offline reloads.
export function browsingPath(
  id,
  pathname = typeof location === "undefined" ? "" : location.pathname,
) {
  return arcadePath(id, pathname.endsWith("/es/") ? "es" : "en");
}
export function pageData(
  origin,
  path,
  home,
  language,
  type,
  name,
  description,
  cover,
) {
  const url = origin + path;
  const entity = {
    "@type": type,
    name,
    url,
    inLanguage: language,
    description,
    image: origin + "/games/art/" + cover,
    ...(type === "VideoGame"
      ? { gamePlatform: "Web browser", isAccessibleForFree: true }
      : {}),
  };
  const graph = [entity];
  if (type !== "WebSite")
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: siteName,
          item: origin + home,
        },
        { "@type": "ListItem", position: 2, name, item: url },
      ],
    });
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  }).replaceAll("<", "\\u003c");
}
