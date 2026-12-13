// Only switch early on a request from the sole active Arcade tab in browse mode.
const prefix = "ats-arcade-",
  core = prefix + version,
  local = (g) => core + "-" + g.id;
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await (
        await caches.open(core)
      ).addAll(shell.map((path) => new Request(path, { cache: "reload" })));
      // Upgrade only explicitly downloaded games. Keep the previous worker if the network drops.
      for (const game of games)
        if (
          [game.id, ...(game.legacy ?? [])].some((id) =>
            keys.some((k) => k.startsWith(prefix) && k.endsWith("-" + id)),
          )
        ) {
          await (
            await caches.open(local(game))
          ).addAll(
            game.assets.map((path) => new Request(path, { cache: "reload" })),
          );
        }
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && !key.startsWith(core))
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const req = e.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== location.origin ||
    !url.pathname.startsWith("/games/")
  )
    return;
  e.respondWith(
    (async () => {
      const path = url.pathname;
      // The shell includes the catalog. JS selects the correct route and updates its metadata.
      if (
        req.mode === "navigate" &&
        games.some(
          (g) =>
            g.assets[0] === path ||
            g.legacy?.some((id) => path === "/games/" + id + "/"),
        )
      ) {
        const shell = await caches.match("/games/", { cacheName: core });
        if (shell) return shell;
      }
      const cached = await caches.match(path, { cacheName: core });
      if (cached) return cached;
      for (const game of games.filter((g) => g.assets.includes(path))) {
        const match = await caches.match(path, { cacheName: local(game) });
        if (match) return match;
      }
      try {
        return await fetch(req);
      } catch (err) {
        const game = games.find((g) => path === "/games/art/" + g.cover);
        if (game)
          return caches.match("/games/art/" + game.thumbnail, {
            cacheName: core,
          });
        if (req.mode === "navigate")
          return caches.match("/games/", { cacheName: core });
        return Response.error();
      }
    })(),
  );
});
async function installed(g) {
  const name = local(g);
  if (!(await caches.has(name))) return false;
  const cache = await caches.open(name);
  const paths = new Set(
    (await cache.keys()).map((req) => new URL(req.url).pathname),
  );
  return g.assets.every((path) => paths.has(path));
}
self.addEventListener("message", (event) => {
  if (event.data?.action === "inventory" && event.ports[0]) {
    event.waitUntil(
      (async () => {
        try {
          const keys = new Set(await caches.keys());
          const candidates = games.filter((g) => keys.has(local(g)));
          const valid = await Promise.all(candidates.map(installed));
          event.ports[0].postMessage({
            ids: candidates.filter((_, i) => valid[i]).map((g) => g.id),
          });
        } catch {
          event.ports[0].postMessage({ error: true });
        }
      })(),
    );
    return;
  }
  if (event.data?.action === "apply") {
    event.waitUntil(
      (async () => {
        const pages = (
          await self.clients.matchAll({
            type: "window",
            includeUncontrolled: true,
          })
        ).filter((c) => new URL(c.url).pathname.startsWith("/games/"));
        if (pages.some((p) => p.id !== event.source?.id)) {
          event.ports[0]?.postMessage({ busy: true });
          return;
        }
        await self.skipWaiting();
      })(),
    );
    return;
  }
  const g = games.find((g) => g.id === event.data?.id),
    port = event.ports[0];
  if (!g || !port) return;
  event.waitUntil(
    (async () => {
      const name = local(g);
      try {
        if (event.data.action === "remove") await caches.delete(name);
        if (event.data.action === "get") {
          const cache = await caches.open(name);
          for (const [i, file] of g.assets.entries()) {
            await cache.add(file);
            port.postMessage({ progress: (i + 1) / g.assets.length });
          }
        }
        const have = await installed(g);
        port.postMessage({ have });
      } catch {
        if (event.data.action === "get") await caches.delete(name);
        port.postMessage({ error: true });
      }
    })(),
  );
});
