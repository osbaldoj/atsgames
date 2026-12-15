import assert from "node:assert/strict";
import { actions, Dispatch, shifts, type Order } from "./dispatch";

export function railwayTests() {
  const crossing = new Dispatch();
  assert.equal(crossing.risk("west"), 0);
  assert(!crossing.act("east"));
  assert(crossing.act("west"));
  assert.equal(crossing.risk("west"), 1);
  const late = Dispatch.restore(crossing.save());
  assert(late.act("west") && late.act("east"));
  assert.equal(late.punctual, 1);
  assert(crossing.act("east") && crossing.act("west"));
  assert.equal(crossing.punctual, 2);
  assert.equal(crossing.risk("cargo"), 1);
  assert.equal(crossing.tutorialStep, 3);
  const extra = Dispatch.restore(crossing.save());
  assert(extra.act("cargo"));
  assert(!extra.contract);
  assert.deepEqual(extra.undo(), crossing);
  assert(extra.act("east"));
  assert(extra.last[0].late);
  assert(crossing.act("east"));
  assert.equal(crossing.punctual, 3);
  assert(!crossing.contract);
  assert.equal(
    Dispatch.restore({ ...extra.save(), rmMoves: 0 }).history.length,
    0,
  );
  let campaign = new Dispatch(),
    count = 0;
  for (let i = 0; i < shifts.length; i++) {
    let best: Order[] | undefined;
    let failed = false,
      clean = false;
    function visit(d: Dispatch) {
      if (d.finished) {
        count++;
        if (!d.won) failed = true;
        if (d.stars === 3) best = d.history;
        if (d.won && !d.freight) clean = true;
        return;
      }
      let progress = false;
      for (const action of actions) {
        const next = Dispatch.restore(d.save());
        if (!next.act(action)) continue;
        progress = true;
        assert(next.slots > d.slots || !d.launched);
        assert.deepEqual(next.undo(), d);
        visit(next);
      }
      assert(progress, "Dead end in " + i);
    }
    visit(campaign);
    assert(best && clean && failed, "Balance for shift " + (i + 1));
    for (const action of best) {
      assert(campaign.act(action));
      campaign = Dispatch.restore(campaign.save());
    }
    assert.equal(campaign.stars, 3);
    campaign = campaign.next();
  }
  assert.equal(campaign.medals + campaign.stars, shifts.length * 3);
  console.log(
    "Railway Manager",
    count,
    "schedules, undo, congestion, loss, star targets and restored campaign OK",
  );
}
