// Intercept every write. This suite never submits a real vote.
import { qaAgent } from "./testing-agent.mjs";
import { chromium, webkit } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.BASE || "http://localhost:8935",
  live = base.startsWith("https:");
const engine = process.env.ENGINE === "webkit" ? webkit : chromium;
const output =
  "arcade-results/rate-access/" +
  (live ? "published" : "local") +
  "/" +
  engine.name();
await mkdir(output, { recursive: true });
const mobile = engine === webkit || !live;
const b = await engine.launch(
  engine === chromium ? { channel: "chromium" } : {},
);
// Games with a second, in-world menu in addition to the common pause.
const menus = {
  "highway-outlaws": "#garage",
  "tower-builder": "#towerMenu",
  "mahjong-solitaire": '[data-op="menu"]',
  "brick-breaker": "#bbMenu",
  "bubble-shooter": "#bsMenu",
  "falling-blocks": "#fbMenu",
  "space-invasion": "#siMenu",
  "block-puzzle": "#bpMenu",
  pinball: "#novaOpen",
  "maze-chaser": "#mc-menu",
  "missile-defense": "#lunaOpen",
  "traffic-cross": ".tx-main",
  "last-signal": '[data-signal="menu"]',
  fifteen: "#ftMenu",
  "card-run": "#g-menu",
  pyramid: "#pyMenu",
  "number-grid": "#sdk-menu",
  "magic-square": "#msMenu",
  pairs: "#pmMenu",
  "sum-lines": "#slMenu",
  hanoi: "#hn-home",
  "asteroid-rush": "#ar-home",
  singularity: "#sg-home",
  "dark-matter": "#dm-home",
  "neon-paddle": "#np-home",
};
const failures = [];
try {
  const ctx = await b.newContext({
    ...(live ? await qaAgent(b) : {}),
    isMobile: mobile,
    hasTouch: true,
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1366, height: 900 },
    serviceWorkers: "block",
    locale: "es-MX",
    reducedMotion: "reduce",
  });
  const votes = new Map();
  await ctx.route("**/*", async (route) => {
    const req = route.request();
    if (new URL(req.url()).pathname === "/games/ratings") {
      if (req.method() === "GET") return route.fulfill({ json: {} });
      const v = req.postDataJSON();
      votes.set(v.game, [...(votes.get(v.game) || []), v]);
      return route.fulfill({
        json: {
          avg: v.stars,
          count: 1,
          bins: [1, 2, 3, 4, 5].map((n) => Number(n === v.stars)),
        },
      });
    }
    if (req.method() !== "GET") return route.fulfill({ status: 204 });
    return route.continue();
  });
  const source = await ctx.newPage();
  await source.goto(base + "/es/", { waitUntil: "domcontentloaded" });
  const games = await source.evaluate(() =>
    JSON.parse(document.body.dataset.games),
  );
  await source.close();
  const only = process.env.ONLY?.split(",");
  const jobs = games.filter((x) => !only || only.includes(x.id));
  const total = jobs.length;
  assert(total > 0 && (!only || total === only.length), "Check game IDs");
  await Promise.all(
    Array.from({ length: live ? 1 : 3 }, async () => {
      const p = await ctx.newPage();
      p.setDefaultTimeout(live ? 22000 : 8000);
      let errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      while (jobs.length) {
        const g = jobs.shift(),
          id = g.id;
        const shot = async (name) =>
          p.screenshot({
            path: output + "/" + id + "-" + name + ".jpg",
            quality: 84,
          });
        const important = [
          "snake",
          "fruit-merge",
          "highway-outlaws",
          "chess",
          "number-grid",
          "solitaire",
          "burbujitas",
          "honey-dash",
          "voxel-golf",
          "drift-king",
          "maze-chaser",
        ].includes(id);
        const vote = async (sel, n) => {
          const root = p.locator(sel);
          assert.equal(await root.locator(".measure-rating button").count(), 5);
          await root
            .locator(".measure-rating button")
            .nth(n - 1)
            .tap();
          await root.locator(".measure-rating [aria-pressed=true]").waitFor();
          await root
            .locator("[role=status]")
            .filter({ hasText: "¡Gracias!" })
            .waitFor();
          const list = votes.get(id);
          assert.equal(list.at(-1).stars, n);
          assert.equal(list[0].actor, list.at(-1).actor);
        };
        const panel = async (selector, stars = 4) => {
          await p.locator(selector).first().tap();
          await p.waitForSelector("dialog[open] .rating-sheet");
          if (important && stars === 4) await shot("vote");
          await vote(".rating-sheet", stars);
          await p.click("dialog[open] #close");
          await p.locator(selector).first().waitFor();
        };
        errors = [];
        try {
          await p.goto(base + "/games/" + id + "/?lang=es", {
            waitUntil: "domcontentloaded",
          });
          await p.waitForSelector(".game-social .measure-rating button");
          assert(
            await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1,
            ),
          );
          if (important) await shot("detail");
          await vote(".game-social", 3);
          await p.locator(".game-social .community details summary").waitFor();
          if (id === "fruit-merge") await shot("saved");
          await p.click("#play");
          if (id === "number-grid") await p.tap("#sdk-level-1");
          let location;
          if (g.playPath) {
            // The lock is visible before the game module registers its hold handler.
            await p.waitForSelector("#options button", { state: "attached" });
            const pos = await p.locator("#lock").boundingBox();
            await p.mouse.move(pos.x + 20, pos.y + 20);
            await p.mouse.down();
            await p.waitForSelector("#rate");
            await p.mouse.up();
            await shot("adult");
            await p.tap("#rate");
            await p.waitForSelector(".game-social .measure-rating");
            await vote(".game-social", 4);
            location = "adult";
          } else {
            await p.waitForSelector(g.readySelector, { state: "attached" });
            const orchard = p.locator("#fruit-merge");
            if (await orchard.count()) {
              if (await orchard.locator("#skip").isVisible())
                await orchard.locator("#skip").tap();
              await orchard.locator("#pause").tap();
              await shot("menu");
              await panel('#fruit-merge #actions button:has-text("Valorar")');
              await orchard.locator("#actions > button.green").first().tap();
              location = "fruit";
            } else {
              const own = "#hud [data-rate-game]:visible";
              if (await p.locator(own).count()) {
                if (important) await shot("home");
                await panel(own);
                location = "main";
              }
              if (await p.locator("#pause").isVisible()) {
                await p.tap("#pause");
                await p.waitForTimeout(95);
                const paused = "#panel [data-rate-game]";
                if (await p.locator(paused).isVisible()) {
                  if (important) await shot("menu");
                  if (!location) await panel(paused);
                  await p.tap("#resume");
                  location = (location || "") + "+pause";
                }
              }
              assert(location, "No rating action");
              if (menus[id]) {
                const opener = menus[id];
                if (opener.endsWith("-home")) await p.tap("#pause");
                await p.tap(opener);
                const extra = '#hud button:visible:has-text("★ Valorar")';
                await p.locator(extra).first().waitFor();
                if (important) await shot("extra");
                await panel(extra, 5);
                location += "+custom";
              }
            }
          }
          assert.deepEqual(errors, []);
          console.log("OK", id, location);
        } catch (e) {
          const detail = [id, e.message.slice(0, 190), ...errors];
          console.log("FAIL", ...detail);
          failures.push(detail);
          await shot("issue").catch(() => {});
        }
      }
      await p.close();
    }),
  );
  console.log(
    "Passed",
    total - failures.length,
    "of",
    total,
    failures.map((f) => f[0]).join(","),
  );
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
