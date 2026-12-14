import assert from "node:assert/strict";
import { Play as Airport } from "../tiny-airport/game";
import { Play as Railway } from "../railway-manager/game";
import { Play as City } from "../pocket-city-builder/game";
import { Play as Market } from "../mini-supermarket/game";
import { Play as Colony } from "../space-colony/game";
import { Play as Fishing } from "../fishing-adventure/game";
import { Play as Jigsaw } from "../jigsaw-puzzle/game";
import { type Campaign, cycle } from "./campaign";
const setup = [(a: string) => a, "#111111"] as const;
function start<T extends Campaign>(game: T) {
  game.init();
  return game;
}
function run(g: Campaign, ids: number[]) {
  for (const i of ids) if (!g.over) g.act(i);
}
function win(g: Campaign) {
  assert.ok(g.won, JSON.stringify(g.s));
  assert.ok(g.score > 0);
}
for (let seed = 1; seed <= 60; seed++) {
  const airport = start(new Airport(seed, ...setup));
  for (let h = 0; h < 18 && !airport.over; h++) {
    const s = airport.s;
    if (s.open < 3 && s.cash >= 105) airport.act(s.open + 3);
    if (!s.crew && s.cash >= 125) airport.act(6);
    for (let i = 0; i < s.open; i++)
      if (!s["busy" + i]) {
        const options = [s.q0, s.q1, s.q2];
        airport.act(options.indexOf(Math.max(...options)));
        airport.act(3 + i);
      }
    airport.act(7);
  }
  win(airport);
  const market = start(new Market(seed, ...setup));
  for (let day = 0; day < 12 && !market.over; day++) {
    if (market.s.staff === 1 && market.s.cash >= 65) market.act(6);
    for (const i of cycle(3)) {
      while (market.s["p" + i] !== 3) market.act(i + 3);
      while (market.demand(i) < 3 && market.s["p" + i] > 1) market.act(i + 3);
      if (market.s["s" + i] < market.demand(i)) market.act(i);
    }
    market.act(7);
  }
  win(market);
  const puzzle = start(new Jigsaw(seed, ...setup));
  run(puzzle, Array(seed % 3).fill(25));
  const n = puzzle.size() ** 2;
  for (const i of cycle(n)) {
    const j = cycle(n).find((j) => puzzle.s["p" + j] === i)!;
    if (j !== i) run(puzzle, [i, j]);
  }
  win(puzzle);
}
const rail = start(new Railway(19, ...setup));
rail.act(35);
assert.equal(rail.s.cash, 82);
for (const i of [
  1, 2, 3, 4, 5, 11, 17, 6, 12, 18, 19, 25, 31, 30, 32, 33, 34,
]) {
  for (let tries = 0; tries < 8 && !rail.built(i) && !rail.over; tries++) {
    rail.act(i);
    if (!rail.built(i)) rail.act(36);
  }
}
win(rail);
const city = start(new City(23, ...setup));
run(
  city,
  [
    8, 14, 27, 7, 9, 29, 25, 6, 29, 26, 11, 29, 25, 10, 16, 29, 27, 15, 17, 29,
    25, 18, 22, 29, 21, 20, 29, 27, 23, 29, 25, 24,
  ],
);
win(city);
const space = start(new Colony(2, ...setup));
run(space, [0, 1, 2, 4, 4, 3, 4, 4, 0, 4, 4, 1, 4, 2, 4, 3, 4, 4, 4, 3, 4]);
win(space);
const hungry = start(new Colony(2, ...setup));
run(hungry, [3, 3, 4, 4, 4, 4]);
assert(hungry.over && !hungry.won);
const fish = start(new Fishing(12, ...setup));
for (const i of cycle(9)) {
  if (i && i % 3 === 0) fish.act(1);
  for (
    let t = 0;
    t < 400 && Math.abs(fish.x() - fish.position(i % 3)) > 20;
    t++
  )
    fish.step(1 / 60);
  fish.act(0);
  fish.step(2.8);
  fish.act(0);
  for (let t = 0; t < 20 && fish.phase === 3; t++) {
    fish.act(0);
    fish.step(0.5);
  }
  assert.equal(fish.count(), i + 1);
}
win(fish);
for (const [Model, command] of [
  [Airport, 3],
  [Railway, 1],
  [City, 1],
  [Market, 0],
  [Colony, 1],
  [Fishing, 1],
  [Jigsaw, 25],
] as const) {
  const a = new Model(311, ...setup),
    b = new Model(171, ...setup);
  const saved = {};
  a.init({}, (data) => Object.assign(saved, data));
  a.act(command);
  b.init(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(a.s, b.s);
  assert.equal(a.status, b.status);
}
console.log(
  "Seven campaign wins and resumes, 60 market, airport and jigsaw seeds, survival loss verified",
);
