// Only public game entry points have a stable identity across builds.
// Shared chunks contain version-specific exports and must never be substituted.
const hashed =
  /^\/games\/bin\/([a-z0-9-]+)-(?:[A-Z0-9]{8}(\.js)|[a-f0-9]{10}(\.css))$/;
export const indexPath = "/games/bin/entries.json";

function key(path) {
  const match = hashed.exec(path);
  return match && match[1] + (match[2] || match[3]);
}

export function indexEntries(games) {
  const entries = {};
  for (const game of games) {
    for (const path of [game.url, game.css, game.brain]) {
      if (!path) continue;
      const id = key(path);
      if (!id || (entries[id] && entries[id] !== path))
        throw Error("Ambiguous Arcade entry " + path);
      entries[id] = path;
    }
  }
  return entries;
}

// Old tabs may still have a valid cached catalog after the referenced files
// retire. Only consult this deployment's index on a static asset miss.
export async function retiredEntry(url, assets) {
  const id = key(url.pathname);
  if (!id) return;
  const index = await assets.fetch(new Request(new URL(indexPath, url)));
  if (!index.ok) return;
  const target = (await index.json())[id];
  if (
    typeof target !== "string" ||
    target === url.pathname ||
    key(target) !== id
  )
    return;
  return new Response(null, {
    status: 307,
    headers: { Location: target, "Cache-Control": "no-store" },
  });
}
