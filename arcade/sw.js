// No skipWaiting. Active tabs keep their compatible modules until all close.
const prefix = "ats-arcade-",
  core = prefix + version,
  local = (g) => core + "-" + g.id;
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await (await caches.open(core)).addAll(shell);
      // Upgrade only explicitly downloaded games. Keep the previous worker if the network drops.
      for (const game of games)
        if (
          keys.some((k) => k.startsWith(prefix) && k.endsWith("-" + game.id))
        ) {
          await (await caches.open(local(game))).addAll(game.assets);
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
      const cached = await caches.match(path, { cacheName: core });
      if (cached) return cached;
      for (const game of games.filter((g) => g.assets.includes(path))) {
        const match = await caches.match(path, { cacheName: local(game) });
        if (match) return match;
      }
      try {
        return await fetch(req);
      } catch (err) {
        if (req.mode === "navigate")
          return caches.match("/games/", { cacheName: core });
        return Response.error();
      }
    })(),
  );
});
self.addEventListener("message", (event) => {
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
        const have =
          (await caches.has(name)) &&
          (await Promise.all(
            g.assets.map((path) => caches.match(path, { cacheName: name })),
          ).then((all) => all.every(Boolean)));
        port.postMessage({ have });
      } catch {
        await caches.delete(name);
        port.postMessage({ error: true });
      }
    })(),
  );
});
