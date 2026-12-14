import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import config from "../daily.json";
import proof from "./hole-shots.json";
import { extras, schedule, awardDaily, today } from "../kit/daily";
import { migrate } from "../kit/profile";
import { holes, advance, ball, hit, shotLimit } from "../golf/sim";
import { solve } from "./deals";
import { tracks } from "../drift/sim";
const entry = (id: string) => config.extras.find((e) => e.id === id)!;
const deals = entry("solitaire").seeds;
assert.equal(new Set(deals).size, deals.length);
for (const seed of deals) assert(solve(seed), "Unproven deal " + seed);
assert.deepEqual(
  entry("voxel-golf").seeds,
  proof.map((s) => s.hole),
);
for (const shot of proof) {
  const h = holes[shot.hole - 1],
    b = ball(h.start);
  hit(b, shot.angle, shot.power);
  let sunk = false;
  for (let n = 1; n <= shotLimit * 60; n++) {
    const result = advance(h, b, n / 60);
    if (result === "cup") {
      sunk = true;
      break;
    }
    if (result === "rest" || result === "water") break;
  }
  assert(sunk);
}
assert(entry("drift-king").seeds.every((n) => n > 0 && n <= tracks.length));
for (const day of [1, 2, 3, 99, today()]) {
  const main = schedule(day),
    more = extras(day);
  for (const order of [
    [...main, ...more],
    [...more, ...main],
    [main[1], more[1], main[0], more[0], more[2], main[2]],
  ]) {
    const p = migrate(null, "es");
    let done = 0;
    for (const task of order) {
      const bonus =
        main.some((m) => m.id === task.id) && ++done === main.length;
      assert.equal(
        awardDaily(p, task, 9999, true, day),
        task.xp + (bonus ? config.bonus : 0),
      );
      assert.equal(awardDaily(p, task, 9999, true, day), 0);
      assert.equal(awardDaily(p, task, 9999, true, day + 1), 0);
    }
    assert.equal(p.streak, 1);
  }
}
console.log(
  deals.length,
  "winning deals,",
  proof.length,
  "golf shots and bonus permutations verified",
);
async function review() {
  const base = process.env.BASE || "http://127.0.0.1:8891";
  for (const engine of [chromium, webkit]) {
    const b = await engine.launch(
      engine === chromium ? { channel: "chromium" } : {},
    );
    try {
      const p = await b.newPage({
        locale: "es-MX",
        viewport: { width: 375, height: 667 },
        hasTouch: true,
        isMobile: true,
        reducedMotion: "reduce",
      });
      const errors: string[] = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(12000);
      const daily = () => p.goto(base + "/games/daily/?lang=es");
      await daily();
      const task = extras(today()).find((e) => e.id === "solitaire")!;
      const log = solve(task.seed)!;
      const key = "ats.classic.1.solitaire";
      await p.evaluate(
        ({ seed, key, moves }) => {
          localStorage[key] = JSON.stringify({ seed: 95, log: [2000] });
          localStorage[key + ".daily"] = JSON.stringify({ seed, log: moves });
        },
        { seed: task.seed, key, moves: log.slice(0, -2) },
      );
      const launch = async (id: string) => {
        await p.tap('.extra-games a[href*="/' + id + '/"]');
        await p.tap("#play");
      };
      await launch("solitaire");
      for (const n of log.slice(-2)) await p.tap('[data-move="' + n + '"]');
      await p.waitForSelector("#challenge");
      assert.match(await p.innerText("#panel"), /100 XP/);
      assert.equal(
        await p.evaluate((k) => JSON.parse(localStorage[k]).seed, key),
        95,
      );
      await daily();
      assert.match(await p.innerText(".daily-main"), /0\/3/);
      assert(
        (await p.innerText(".extra-games")).includes(
          "1/" + extras(today()).length,
        ),
      );
      await launch("drift-king");
      await p.waitForSelector("#launch");
      assert(await p.isDisabled("#selectTrack"));
      assert(await p.isDisabled("#selectTune"));
      assert(
        (await p.innerText(".dkGoal")).includes(
          String(entry("drift-king").target),
        ),
      );
      await p.tap("#launch");
      await p.tap("#pause");
      await p.tap("#exit");
      await daily();
      await launch("voxel-golf");
      const hole = extras(today()).find((x) => x.id === "voxel-golf")!.seed;
      assert((await p.innerText("#stroke")).includes("Hoyo " + hole + "/"));
      assert(await p.isHidden("#players"));
      await p.tap("#pause");
      await p.tap('[data-golf="home"]');
      await p.waitForSelector("#launch");
      assert(!new URL(p.url()).searchParams.has("daily"));
      await p.tap('[data-go="exit"]');
      await daily();
      await launch("voxel-golf");
      await p.waitForSelector("#stroke");
      if (hole === 1) {
        for (let i = 0; i < 3 && !(await p.isVisible("#challenge")); i++) {
          await p.tap("#swing");
          await p.waitForTimeout(4200);
        }
        await p.waitForSelector("#challenge");
        assert.match(await p.innerText("#panel"), /70 XP/);
        assert.equal(
          await p.evaluate(
            () =>
              JSON.parse(localStorage["ats.arcade.v1"]).games["voxel-golf"]
                .best,
          ),
          undefined,
        );
      }
      assert.deepEqual(errors, []);
      console.log(
        engine.name(),
        "daily solitaire win, drift setup, golf hole",
        hole,
      );
    } finally {
      await b.close();
    }
  }
}
void review();
