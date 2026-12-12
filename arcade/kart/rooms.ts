import assert from "node:assert/strict";
import { RaceLink } from "./link";
import { Race, neutral } from "./sim";
import type { GameRoom } from "../kit/core";
type Frame = Record<string, unknown>;
const handlers: Array<(d: Frame) => void> = [];
const sent = [0, 0];
let max = 0;
const room = (seat: 0 | 1): GameRoom => ({
  seat,
  seed: 1701,
  on(handle) {
    handlers[seat] = handle;
    return () => {
      handlers[seat] = () => {};
    };
  },
  send(d) {
    const message = JSON.stringify({ ...d, seat });
    max = Math.max(max, message.length);
    sent[seat]++;
    handlers[1 - seat](JSON.parse(message));
  },
});
for (let track = 0; track < 6; track++) {
  const r = new Race(track, 1, 1701, 0, true),
    peer = new Race(track, 1, 1701, 0, true);
  const host = new RaceLink(room(0), r),
    guest = new RaceLink(room(1), peer);
  const a = { ...neutral(), gas: 1 },
    b = { ...neutral(), gas: 0.8 };
  let ticks = 0;
  handlers[0]({ type: "input", steer: "x", seat: 1 });
  handlers[1]({
    type: "state",
    seat: 0,
    state: { rows: [], elapsed: 100, frame: 19 },
  });
  for (; !r.ended; ticks++) {
    assert(ticks < 16000);
    b.use = ticks % 30 === 0;
    b.steer = Math.sin(ticks * 0.063);
    guest.step(b, 1 / 60);
    host.step(a, 1 / 60);
  }
  assert.equal(peer.ended, true);
  assert(r.drivers[1].used > 0);
  assert.equal(peer.drivers[1].used, r.drivers[1].used);
  assert.equal(peer.drivers[0].rank, r.drivers[0].rank);
  assert.equal(peer.drivers[1].rank, r.drivers[1].rank);
  assert(Math.abs(peer.elapsed - r.elapsed) < 0.0001);
  console.log(
    track,
    "rank",
    r.drivers.slice(0, 2).map((k) => k.rank),
    "seconds",
    r.elapsed.toFixed(1),
    "max bytes",
    max,
  );
  host.destroy();
  guest.destroy();
}
assert(max < 16384);
console.log("sent", sent);
