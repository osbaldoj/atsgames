import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { build } from "../classics/rules/number-grid.ts";
import {
  schedule,
  today,
  challenge,
  awardDaily,
  invitation,
  streak,
  rank,
} from "../kit/daily.ts";
import { migrate } from "../kit/profile.ts";
const root = (process.env.BASE || "http://127.0.0.1:8848") + "/games/";
const profile = migrate(null, "es");
for (const n of [100, 101, 104]) {
  const tasks = schedule(n);
  for (const task of tasks) {
    assert.equal(awardDaily(profile, task, 0, false, n), 0);
    assert(awardDaily(profile, task, 99999, true, n) > 0);
    assert.equal(awardDaily(profile, task, 99999, true, n), 0);
  }
  assert.equal(streak(profile, n), n === 101 ? 2 : 1);
}
assert.equal(rank(100), "Singularity");
assert.equal(
  challenge({ seeded: true }, new URL(root + "#duel=1.-9.1.1")),
  undefined,
);
const sampleGame = { seeded: true, id: "number-grid" };
for (const bad of [
  "#duel=1.12.0.0",
  "#duel=1.4294967296.7.0",
  "#duel=2.1.1.1",
  "#duel=1.1.1.1~%FF",
]) {
  assert.equal(challenge(sampleGame, new URL(root + bad)), undefined);
}
const named = invitation(sampleGame, 12, 99, 2, "Jörg <b> & 玲");
const parsed = challenge(sampleGame, new URL(named, root));
assert.equal(parsed.name, "Jörg b  玲");
assert(!named.includes("<"));
assert.equal(challenge(sampleGame, new URL(root + "#duel=1.2.3.1")).score, 3);
const daily = schedule(today())[0];
const id = "number-grid",
  key = "ats.classic.1." + id;
const seed = daily.seed;
const { board, solution } = build(seed, 1);
const taps = solution.flatMap((d, i) =>
  board[i] ? [] : [i, board.length + d],
);
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === webkit ? {} : { channel: "chromium" },
  );
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: "es-MX",
    });
    p.setDefaultTimeout(10000);
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async ({ url }) => {
          window.invitation = url;
        },
      }),
    );
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(root + "daily/?lang=es");
    await p.waitForSelector(".daily");
    const original = JSON.stringify({ seed: 4455, log: [111, 102] });
    await p.evaluate(
      ({ key, original }) => localStorage.setItem(key, original),
      { key, original },
    );
    await p.locator(".daily a").first().click();
    const dailyUrl = p.url();
    const play = async () => {
      await p.tap("#play");
      await p.waitForSelector(".digits");
    };
    const move = async (n) => p.tap(`[data-move="${n}"]`);
    const read = async (k) => p.evaluate((k) => localStorage.getItem(k), k);
    await play();
    assert.equal(await p.textContent(".level-meter"), "Medio");
    assert.equal(await p.locator(".tier button").count(), 0);
    assert.equal(JSON.parse(await read(key + ".daily")).seed, seed);
    await move(taps[0]);
    await move(taps[1]);
    await p.reload();
    await play();
    assert.equal(await p.textContent(".level-meter"), "Medio");
    await p.evaluate((seq) => {
      for (const m of seq)
        document.querySelector('[data-move="' + m + '"]').click();
    }, taps.slice(2));
    await p.waitForSelector("#challenge");
    assert.match(await p.textContent("#panel"), /100 XP/);
    assert.equal(await read(key), original);
    await p.tap("#challenge");
    const shared = await p.evaluate(() => window.invitation);
    assert.equal(
      shared,
      new URL(
        invitation(
          { id, modes: [{ id, key: "9x9" }] },
          seed,
          1000 - taps.length / 2,
          1,
        ),
        root,
      ).href,
    );
    await p.goto(shared);
    await p.waitForSelector(".mission");
    await play();
    assert.equal(await p.textContent(".level-meter"), "Medio");
    assert.equal(await p.locator(".tier button").count(), 0);
    await move(taps[0]);
    await move(taps[1]);
    assert.equal(JSON.parse(await read(key + ".friend")).seed, seed);
    assert.equal(await read(key), original);
    await p.goto(dailyUrl);
    await play();
    assert.equal(await p.textContent(".level-meter"), "Medio");
    assert.equal(await p.locator(".tier button").count(), 0);
    await p.evaluate((seq) => {
      for (const m of seq)
        document.querySelector('[data-move="' + m + '"]').click();
    }, taps);
    await p.waitForSelector("#challenge");
    assert(!/100 XP/.test(await p.textContent("#panel")));
    await p.click("#exit");
    await p.waitForSelector("#search,.daily-main");
    await p.goto(root + "daily/");
    await p.waitForSelector(".daily");
    assert.match(await p.textContent(".daily"), /1\/3/);

    assert.equal(await p.locator(".calendar .active").count(), 1);
    console.log(
      engine.name(),
      "Daily win, reload, original save, same puzzle via share, locked difficulty, duplicate reward protection, streak",
      errors,
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
