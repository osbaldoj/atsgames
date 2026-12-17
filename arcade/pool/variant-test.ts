import { strict as assert } from "node:assert";
import { Match, plan } from "./match";
import { emptyShot } from "./physics";
import { variants } from "./variants";
for (const v of variants) {
  let games = 0,
    shots = 0,
    max = 0;
  const failures = [];
  for (let seed = 0; seed < 120; seed++) {
    const m = new Match(seed, "cpu", seed % 3, undefined, v);
    if (v !== "eight") assert.equal(m.legal()[0].id, 1);
    if (v === "nine") {
      assert.equal(m.balls[5].id, 9);
      assert.equal(m.balls.length, 10);
    }
    for (let i = 0; !m.ended && i < 150; i++) {
      const p = plan(m);
      if (m.hand) assert(m.place(p.place));
      assert(m.shoot(p.angle, p.power));
      for (let f = 0; m.table.rolling && f < 720; f++) m.step(1 / 60);
      assert(!m.table.rolling);
      if (!m.ended) {
        const c = new Match(seed, m.mode, m.skill, undefined, v);
        assert(c.restore(m.pack()), v + " " + seed + " " + i);
        assert.deepEqual(c.pack(), m.pack());
      }
    }
    if (!m.ended) failures.push(seed);
    else games++;
    if (v === "rotation" && m.ended) assert(m.scores[m.winner] >= 61);
    max = Math.max(max, m.shots);
    shots += m.shots;
  }
  console.log({ v, games, shots, max, failures });
  assert.equal(games, 120);
}
for (const v of ["nine", "rotation"] as const) {
  const m = new Match(9, "local", 1, undefined, v);
  function hit(first: number, sunk: number[]) {
    m.shoot(0, 0.8);
    m.table.shot = { ...emptyShot(), first, sunk };
    for (const b of m.balls) {
      b.vx = b.vy = 0;
      if (sunk.includes(b.id)) b.down = true;
    }
    m.table.rolling = false;
    m.complete();
  }
  hit(3, [9]);
  assert.equal(m.turn, 1);
  assert(m.hand);
  assert(!m.ended);
  assert(!m.balls.find((b) => b.id === 9)?.down);
  hit(1, [0, 9]);
  assert(!m.ended);
  assert.equal(m.turn, 0);
  hit(1, [9]);
  if (v === "nine") {
    assert(m.ended);
    assert.equal(m.winner, 0);
  } else {
    assert.equal(m.scores[0], 9);
    hit(1, [15, 14, 13, 12]);
    assert.equal(m.scores[0], 63);
    assert.equal(m.winner, 0);
  }
}

// All 120 points are accounted for. The house tie-break puts the 15 back.
const tie = new Match(8, "local", 1, undefined, "rotation");
tie.scores = [60, 45];
tie.shots = 18;
for (const b of tie.balls) b.down = b.id !== 0 && b.id !== 15;
tie.turn = 1;
for (const shot of [1, 2]) {
  tie.shoot(0, 0.72);
  tie.balls[0].vx = 0;
  tie.balls.find((b) => b.id === 15)!.down = true;
  tie.table.shot = { ...emptyShot(), first: 15, sunk: [15] };
  tie.table.rolling = false;
  tie.complete();
  if (shot === 1) {
    assert(!tie.ended);
    assert.equal(tie.legal()[0].id, 15);
    assert(new Match(8, "local", 1, undefined, "rotation").restore(tie.pack()));
  }
}
assert(tie.ended && tie.winner === 1);
