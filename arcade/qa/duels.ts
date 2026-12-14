import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { mkdirSync } from "node:fs";
import { invitation, challenge } from "../kit/daily";
import type { Listing } from "../kit/library";
import { tracks as roads, rides, setups } from "../drift/sim";
import { tracks, pilots, levels } from "../kart/content";
const root = process.env.BASE || "http://127.0.0.1:8891";
const out = "arcade-results/duels";
mkdirSync(out, { recursive: true });
async function review() {
  for (const engine of [chromium, webkit]) {
    const b = await engine.launch(
      engine === chromium ? { channel: "chromium" } : {},
    );
    try {
      const p = await b.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        locale: "es-MX",
      });
      p.setDefaultTimeout(12000);
      const errors: string[] = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(root + "/games/?lang=es");
      const games: Listing[] = await p.evaluate(() =>
        JSON.parse(document.body.dataset.games!),
      );
      for (const [id, tracksList, drivers, modes] of [
        ["drift-king", roads, rides, setups],
        [
          "kart-racing",
          tracks,
          pilots.filter((p) => Number.isFinite(p.need)),
          levels,
        ],
      ] as const) {
        const g = games.find((g) => g.id === id)!;
        assert.deepEqual(g.raceOptions, {
          tracks: tracksList.length,
          vehicles: drivers.length,
          levels: modes.length,
        });
        for (let track = 0; track < tracksList.length; track++)
          for (let vehicle = 0; vehicle < drivers.length; vehicle++)
            for (let level = 0; level < modes.length; level++) {
              const url = new URL(
                invitation(g, 4294967295, 900, level, "Ana", {
                  track,
                  vehicle,
                }),
                root,
              );
              const task = challenge(g, url);
              assert(task?.kind === "friend");
              assert.deepEqual(task.race, { track, vehicle });
              assert.equal(task.level, level);
              assert.equal(task.seed, 4294967295);
            }
        for (const hash of [
          "1.1.2.1",
          "2.1.2.1.99.0",
          "2.1.2.1.0.99",
          "2.1.2.9.0.0",
          "2.1.2.1.0.-1",
        ])
          assert(!challenge(g, new URL(root + "/#duel=" + hash)));
        const track = tracksList.length - 1,
          vehicle = drivers.length - 1,
          level = modes.length - 1;
        const prefs = {
          inCup: 1,
          cup: 1,
          track: 0,
          level: 0,
          pilot: 0,
          setup: 0,
          ride: 0,
        };
        await p.evaluate(
          ({ id, prefs }) => {
            const key = "ats.arcade.v1",
              s = JSON.parse(localStorage[key]);
            s.games[id] = prefs;
            localStorage[key] = JSON.stringify(s);
          },
          { id, prefs },
        );
        await p.goto(
          root + invitation(g, 19, 715, level, "Ana", { track, vehicle }),
        );
        assert.match(await p.innerText(".mission"), /Ana.*715/);
        await p.tap("#play");
        await p.waitForSelector("#launch");
        assert(
          (await p.innerText("#selectTrack")).includes(tracksList[track].name),
        );
        assert(
          (await p.innerText("#selectCar")).includes(drivers[vehicle].name),
        );
        assert.equal(await p.locator("button[id^=select]:enabled").count(), 0);
        await p.keyboard.press("ArrowLeft");
        await p.waitForTimeout(210);
        assert(
          (await p.innerText("#selectTrack")).includes(tracksList[track].name),
        );
        await p.screenshot({
          path: out + "/" + id + "-" + engine.name() + ".jpg",
        });
        await p.tap("#launch");
        await p.waitForTimeout(350);
        const after = await p.evaluate(
          (id) => JSON.parse(localStorage["ats.arcade.v1"]).games[id],
          id,
        );
        for (const [k, v] of Object.entries(prefs)) assert.equal(after[k], v);
        await p.tap("#pause");
        await p.tap("#exit");
        await p.waitForSelector("#search");
      }
      const golf = games.find((g) => g.id === "voxel-golf")!;
      await p.evaluate(() => {
        const key = "ats.arcade.v1",
          s = JSON.parse(localStorage[key]);
        s.games["voxel-golf"] = { resume: 7, stars: 8, strokes: 20 };
        localStorage[key] = JSON.stringify(s);
      });
      await p.goto(root + invitation(golf, 19, 26, 1, "Ana"));
      await p.tap("#play");
      await p.waitForSelector("#stroke");
      assert.match(await p.innerText("#stroke"), /Hoyo 1\//);
      for (const name of ["#players", "#checkpoint"])
        assert(await p.isHidden(name));
      await p.tap("#swing");
      await p.waitForTimeout(4400);
      const data = await p.evaluate(
        () => JSON.parse(localStorage["ats.arcade.v1"]).games["voxel-golf"],
      );
      assert.equal(data.resume, 7);
      assert.equal(data.stars, 8);
      assert.equal(data.strokes, 20);
      await p.tap("#pause");
      await p.tap('[data-golf="home"]');
      await p.waitForSelector("#launch");
      assert.equal(new URL(p.url()).hash, "");
      await p.tap("#launch");
      await p.waitForSelector("#swing");
      assert.match(await p.innerText("#stroke"), /8\/18[\s\S]*★ 8/);
      assert.deepEqual(errors, []);
      console.log(
        engine.name(),
        "checked race setup combinations and fixed controls, protected cup and golf progress",
      );
    } finally {
      await b.close();
    }
  }
}
void review();
