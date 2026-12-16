import assert from "node:assert/strict";
import {
  classic,
  course,
  daily,
  deal,
  legal,
  remaining,
  rules,
  setup,
  stars,
} from "./model";
import deals from "./deals.json";
import { session } from "./session";
const en = (s: string) => s;
const legacy = { seed: 1, log: [6] };
const game = session(deal(classic, 2), en, false, legacy);
assert.deepEqual(game.replay(), legacy);
assert(game.undo());
assert(game.redo());
assert.deepEqual(game.replay(), legacy);
assert(!game.play(22));
assert.equal(
  session(deal(classic, 2), en, false, { seed: 1, log: [6, 8] }).table.steps,
  0,
);
assert.equal(session(deal(classic, 2), en, true, legacy).table.steps, 0);
const today = deal(daily, 0, 100);
const dayGame = session(today, en, false, null, 100);
assert(dayGame.play(7));
assert.equal(session(today, en, false, dayGame.replay(), 100).table.steps, 1);
assert.equal(session(today, en, false, dayGame.replay(), 1100).table.steps, 0);
assert.equal(deal(daily, 0, 1100).seed, today.seed);
assert.equal(new Set(deals.daily).size, deals.daily.length);
for (const d of [...course, ...deals.daily.map((_, i) => deal(daily, 0, i))]) {
  const s = setup(d);
  assert.equal(
    new Set([...s.piles.flat(), s.top, ...s.stock]).size,
    remaining(s) + 1 + d.limit,
  );
  assert(legal(s).length > 0);
}
// Regression: exercise every star target through normal commands, including undo.
const solutions = [
  "32675170704153734476675072172",
  "13256317050572637477617747024",
  "00151427526663727153773044",
  "3056072137025464727371771546",
  "12457247313174677577005366072",
  "63726570735736770215477044112",
  "41771212356517673420057237674745630770",
  "41306477625060761374747731712537705522",
  "50367407013237475701244665723572717671",
  "2541011133770570572367372707744762754766",
  "5677571203146071147220205677343467735",
  "300317054103715376752767572644162742",
  "014365743700536772701127354654642101256723",
  "2633470123357104257202154700466347156175776",
  "5321051643576234672772500010467725734771773146",
  "223347226773051123657136477104670774004555761",
  "5472257131772077667675210364171757350046344320",
  "0002733716474542105056527473357426713771661772",
];
assert.equal(course.length, solutions.length);
for (const [n, h] of course.entries()) {
  const r = session(h, en);
  for (const c of solutions[n]) assert(r.play(+c));
  assert.equal(stars(r.table, h), 3);
  assert.equal(remaining(r.table), 0);
  assert(r.undo());
  assert(!r.table.end);
  assert(r.redo());
  assert.equal(stars(r.table, h), 3);
}
const classicGame = rules.init(1);
assert.equal(remaining(classicGame), 35);
assert.equal(classicGame.stock.length, 16);
console.log(
  course.length,
  "holes, three-star routes, daily seeds",
  deals.daily.length,
  "UTC, classic saves and replay OK",
);
