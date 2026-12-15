import type { Play } from "./rules";
import { random } from "../quick/model";
import { marble } from "./physics";
import { rules, table, posts, eclipse } from "./table";

export const slot = (rush: boolean) =>
  rush ? "ats.nova.rush.v2" : "ats.nova.run.v2";

const fields = [
  "seed",
  "launchState",
  "rush",
  "remaining",
  "stars",
  "time",
  "score",
  "balls",
  "mult",
  "lit",
  "shield",
  "cooldown",
  "combo",
  "comboTime",
  "lastHit",
  "jackpot",
  "jackpots",
  "armed",
  "extra",
  "postFlash",
  "sideFlash",
  "slingFlash",
] as const;
function pick(g: Play) {
  return Object.fromEntries(fields.map((k) => [k, g[k]]));
}
// Only simulation state. Contacts in cooldown matter, held inputs and visual trails do not.
export function serialize(g: Play) {
  return JSON.stringify({
    ...pick(g),
    bats: g.bats.map(({ height, power, speed }) => ({ height, power, speed })),
    live: g.live.map(({ trail, ...state }) => state),
  });
}
const range = (x: number, max: number, min = 0) =>
  Number.isFinite(x) && x >= min && x <= max;
const count = (x: number, max = Number.MAX_SAFE_INTEGER, min = 0) =>
  Number.isInteger(x) && range(x, max, min);
const timers = (values: number[], length: number) =>
  Array.isArray(values) &&
  values.length === length &&
  values.every((v) => range(v, 1));
export function restore(g: Play, raw: string | null) {
  if (!raw) return false;
  try {
    const s = JSON.parse(raw);
    if (
      s.rush !== g.rush ||
      !Number.isSafeInteger(s.seed) ||
      !count(s.launchState, 0xffffffff) ||
      !count(s.stars) ||
      !range(s.remaining, eclipse.seconds) ||
      s.remaining === 0 ||
      !range(s.time, Number.MAX_SAFE_INTEGER) ||
      !count(s.score) ||
      !count(s.balls, rules.lives + Number(s.extra), 1) ||
      !count(s.mult, rules.maxMultiplier, 1) ||
      !count(s.lit, (1 << posts.length) - 1) ||
      !range(s.shield, rules.save) ||
      !range(s.cooldown, rules.nudgeDelay) ||
      !count(s.combo, rules.maxCombo) ||
      !range(s.comboTime, rules.comboWindow) ||
      typeof s.lastHit !== "string" ||
      !count(s.jackpot, 1) ||
      !count(s.jackpots) ||
      typeof s.armed !== "boolean" ||
      typeof s.extra !== "boolean" ||
      !timers(s.postFlash, posts.length) ||
      !timers(s.sideFlash, 2) ||
      !timers(s.slingFlash, 2) ||
      !Array.isArray(s.bats) ||
      s.bats.length !== g.bats.length ||
      !Array.isArray(s.live) ||
      s.live.length > 2 ||
      (s.armed && s.live.length !== 2) ||
      (s.rush && (!s.live.length || s.extra))
    )
      return false;
    for (const b of s.bats)
      if (
        !range(b.height, 1) ||
        !range(b.power, 1) ||
        !range(b.speed, table.bat.rise)
      )
        return false;
    for (const p of s.live)
      if (
        !range(p.x, table.width + table.radius, -table.radius) ||
        !range(p.y, table.height + table.radius + 1) ||
        !range(Math.abs(p.vx), 2 * table.maxSpeed) ||
        !range(Math.abs(p.vy), 2 * table.maxSpeed) ||
        !range(p.slingDelay, table.sling.cooldown) ||
        !count(p.slingCount) ||
        !range(p.stalled, 2) ||
        typeof p.inLane !== "boolean"
      )
        return false;
    Object.assign(g, pick(s));
    g.random = random(g.launchState);
    g.bats.forEach((b, i) => {
      b.height = s.bats[i].height;
      b.step(0);
      b.power = s.bats[i].power;
      b.speed = s.bats[i].speed;
    });
    for (const {
      x,
      y,
      vx,
      vy,
      slingDelay,
      slingCount,
      stalled,
      inLane,
    } of s.live)
      g.live.push({
        ...marble(0),
        x,
        y,
        vx,
        vy,
        slingDelay,
        slingCount,
        stalled,
        inLane,
      });
    g.active = g.live.length > 0;
    return true;
  } catch {
    return false;
  }
}

export function checkpoint(g: Play) {
  try {
    if (g.over) localStorage.removeItem(slot(g.rush));
    else if (g.started) localStorage.setItem(slot(g.rush), serialize(g));
    return true;
  } catch {
    return false;
  }
}
export function load(g: Play, restart: boolean) {
  try {
    if (restart) localStorage.removeItem(slot(g.rush));
    else restore(g, localStorage.getItem(slot(g.rush)));
  } catch {
    /* Private storage may be unavailable. */
  }
}
