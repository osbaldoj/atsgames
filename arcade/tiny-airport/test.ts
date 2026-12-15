import assert from "node:assert/strict";
import { Airport } from "./sim";
import { lesson } from "./tutorial";
import { pricing, week } from "./data";

function roundTrip(a: Airport) {
  const b = Airport.restore(JSON.parse(JSON.stringify(a.save())), 32);
  assert.deepEqual(b.s, a.s);
  assert.deepEqual(b.jobs, a.jobs);
  assert.equal(b.challenge, a.challenge);
  return b;
}
function grow(g: Airport) {
  for (const index of [0, 1, 3, 4, 5, 2]) {
    if (!g.available(index)) continue;
    if (!g.act({ kind: "build", index })) break;
  }
}
export function journey(seed: number, classic: boolean) {
  let g = new Airport(seed, classic);
  for (let d = 0; d < (classic ? 1 : week.length); d++) {
    if (g.planning) assert(g.act({ kind: "sign", index: 0 }));
    while (!g.done) {
      grow(g);
      for (const index of [2, 1, 0]) g.act({ kind: "accept", index });
      if (!g.s.hour) g = roundTrip(g);
      assert(g.act({ kind: "next" }));
      assert.equal(g.s.startCash + g.s.income - g.s.expenses, g.s.cash);
    }
    assert(g.won, JSON.stringify(g.s));
    assert(!g.working);
    if (!g.last) assert(g.act({ kind: "continue" }));
  }
  assert(g.complete);
  return g.score;
}
function openingLesson(seed: number) {
  const es = (_en: string, text: string) => text;
  const shift = new Airport(seed);
  const target = (shop = false) => lesson(roundTrip(shift), es, shop)?.target;
  assert.equal(lesson(new Airport(seed, true), es, false), undefined);
  assert.equal(target(), "flight:0");
  assert(shift.act({ kind: "accept", index: 0 }));
  assert.equal(target(), "next");
  assert(shift.act({ kind: "next" }));
  assert.equal(target(), "gate:1");
  assert.equal(target(true), "build:0");
  assert(shift.act({ kind: "build", index: 0 }));
  assert.equal(target(), "flight:0");
  assert(shift.act({ kind: "accept", index: 0 }));
  assert.equal(target(), "flight:1");
  assert(shift.act({ kind: "accept", index: 1 }));
  assert(shift.act({ kind: "cancel", index: 0 }));
  assert.equal(target(), "flight:0");
  assert(shift.act({ kind: "accept", index: 0 }));
  assert.equal(target(), "next");
  assert(shift.act({ kind: "next" }));
  assert.equal(target(), "dismiss");
  assert(shift.contract && shift.working);
  assert(shift.act({ kind: "next" }));
  assert(shift.won);
  assert.equal(target(), undefined);
}
export function airportTests() {
  const a = new Airport(123);
  assert(!a.act({ kind: "next" }));
  assert(!a.act({ kind: "build", index: 0 }));
  assert(a.act({ kind: "accept", index: 0 }));
  assert(!a.act({ kind: "accept", index: 0 }));
  assert.equal(a.s.passengers, 0);
  assert(a.act({ kind: "next" }));
  assert.equal(a.s.passengers, 30);
  assert.equal(a.s.cash, 103);
  assert(a.act({ kind: "build", index: 0 }));
  assert(!a.act({ kind: "build", index: 0 }));
  assert(a.act({ kind: "accept", index: 0 }));
  assert(!a.act({ kind: "accept", index: 0 }));
  assert(a.act({ kind: "accept", index: 2 }));
  assert(!a.act({ kind: "rush", index: 1 }));
  assert(a.act({ kind: "next" }));
  assert(a.contract);
  assert(!a.act({ kind: "cancel", index: 1 }));
  const cash = a.s.cash;
  assert(a.act({ kind: "rush", index: 1 }));
  assert.equal(a.s.cash, cash - pricing.rush);
  assert(!a.act({ kind: "rush", index: 1 }));
  roundTrip(a);
  const old = {
    campaign: 1,
    hour: 12,
    passengers: 700,
    cash: 111,
    open: 2,
    crew: 1,
    q0: 0,
    q1: 1,
    q2: 2,
    busy1: 1,
    dock1: 2,
  };
  const c = Airport.restore(old, 2);
  assert(c.challenge && c.has("b") && c.has("crew"));
  assert.equal(c.jobs[1]?.seats, 85);
  assert(c.act({ kind: "next" }));
  assert.equal(c.score, 785);
  const both = { ...a.save(), ...c.save() };
  assert.deepEqual(Airport.restore(both, 4, false).s, a.s);
  assert.deepEqual(Airport.restore(both, 4, true).s, c.s);
  const late = Airport.restore({ ...old, hour: 17, busy1: 0, q0: 2 }, 2);
  assert(late.canAccept(0));
  const b = new Airport(44);
  for (let day = 0; day < 2; day++) {
    if (b.planning) b.act({ kind: "sign", index: 1 });
    while (!b.done) {
      assert(b.act({ kind: "accept", index: 0 }));
      assert(b.act({ kind: "next" }));
    }
    if (day === 0) assert(b.act({ kind: "continue" }));
  }
  assert(!b.won);
  assert(!b.act({ kind: "continue" }));
  const start = b.s.startCash;
  assert(b.act({ kind: "retry" }));
  assert.equal(b.s.cash, start);
  assert.equal(b.s.day, 1);
  assert(b.planning);
  roundTrip(b);
  const normal = b.offer(1);
  assert(b.act({ kind: "sign", index: 1 }));
  assert.equal(b.offer(1).seats, normal.seats + pricing.groups);
  assert(!b.act({ kind: "sign", index: 0 }));
  assert(b.act({ kind: "accept", index: 1 }));
  assert(b.act({ kind: "rush", index: 0 }));
  assert(b.act({ kind: "cancel", index: 0 }));
  assert.equal(b.s.cash, start);
  const rain = new Airport(31);
  rain.s.day = 2;
  rain.s.hour = 2;
  rain.s.cash = 1000;
  assert.equal(rain.offer(1).hours, 3);
  assert(rain.act({ kind: "accept", index: 1 }));
  assert(rain.act({ kind: "build", index: 5 }));
  assert.equal(rain.offer(1).hours, 2);
  assert.equal(rain.jobs[0]?.hours, 3);
  for (let i = 1; i <= 60; i++) {
    openingLesson(i);
    journey(i, false);
    journey(i, true);
  }
  console.log(
    "Tiny Airport: 60 tutorials, 60 weekly careers, 60 classic shifts, contracts, refunds, retry, migration and rain OK",
  );
}
