import {
  Race,
  types,
  tune,
  halfHeart,
  pursuit,
  type Actor,
  type Signal,
} from "./sim";
const slot = "ats.highway.drive.v1",
  menu = "ats.highway.menu";
const fields = [
  "time",
  "speed",
  "distance",
  "lane",
  "armor",
  "charge",
  "shield",
  "boost",
  "chain",
  "combo",
  "coins",
  "bonus",
  "overtakes",
  "rush",
  "near",
  "patrol",
  "warning",
  "copLane",
  "next",
  "safe",
  "randomState",
  "wave",
  "straight",
  "scrapes",
  "debris",
] as const;
type Body = Race["player"];
function pose(b: Body) {
  const p = b.translation(),
    v = b.linvel();
  return [p.x, p.y, v.x, v.y, b.rotation(), b.angvel()];
}
function restore(b: Body, p: number[]) {
  if (
    !Array.isArray(p) ||
    p.length !== 6 ||
    !p.every((n) => Number.isFinite(n) && Math.abs(n) < 1e8)
  )
    throw Error("pose");
  b.setTranslation({ x: p[0], y: p[1] }, true);
  b.setLinvel({ x: p[2], y: p[3] }, true);
  b.setRotation(p[4], true);
  b.setAngvel(p[5], true);
}
function actorState(a: Actor) {
  return {
    kind: a.kind,
    lane: a.lane,
    speed: a.speed,
    hit: a.hit,
    hitAt: a.hitAt,
    wreck: a.wreck,
    dodgeUntil: a.dodgeUntil,
    passed: a.passed,
    color: a.color,
    pose: pose(a.body),
    interceptor: a.interceptor,
  };
}
export function saveDrive(r: Race, upgraded: boolean) {
  try {
    if (r.armor <= 0) localStorage.removeItem(slot);
    else if (r.time > 0) {
      const values = Object.fromEntries(fields.map((k) => [k, r[k]]));
      localStorage.setItem(
        slot,
        JSON.stringify({
          seed: r.seed,
          backupLane: r.backupLane,
          waitingForGap: r.waitingForGap,
          values,
          player: pose(r.player),
          actors: r.actors.map(actorState),
          upgraded,
        }),
      );
    }
    return true;
  } catch {
    return false;
  }
}
export function clearDrive() {
  try {
    localStorage.removeItem(slot);
  } catch {}
}
export function openMenu() {
  try {
    sessionStorage.setItem(menu, "1");
  } catch {}
}
export function takeMenu() {
  try {
    const wanted = sessionStorage.getItem(menu);
    sessionStorage.removeItem(menu);
    return !!wanted;
  } catch {
    return false;
  }
}
// Restore only the explicit numeric state. Recreate Rapier resources and colliders.
export function loadDrive(notify: (signal: Signal) => void) {
  let r: Race | undefined;
  try {
    const raw = localStorage.getItem(slot);
    if (!raw) return;
    const {
      seed,
      values,
      player,
      actors,
      upgraded,
      backupLane,
      waitingForGap,
    } = JSON.parse(raw);
    if (
      !Number.isSafeInteger(seed) ||
      !Number.isInteger(values.armor / halfHeart) ||
      values.time <= 0 ||
      values.speed < 0 ||
      values.speed > 200 ||
      !Number.isInteger(values.wave) ||
      !Array.isArray(actors) ||
      actors.length > 80 ||
      !fields.every((k) => Number.isFinite(values[k])) ||
      ![-1, 0, 1].includes(values.lane) ||
      ![-1, 0, 1].includes(values.safe) ||
      values.armor <= 0 ||
      values.armor > tune.armor ||
      values.distance < 0 ||
      values.next < values.distance ||
      values.next > values.distance + 600 ||
      values.distance !== player[1]
    )
      return;
    r = new Race(seed, notify, false);
    restore(r.player, player);
    r.lane = values.lane;
    for (const a of actors) {
      if (
        !Object.hasOwn(types, a.kind) ||
        ![-1, 0, 1].includes(a.lane) ||
        !Number.isFinite(a.speed) ||
        Math.abs(a.speed) > 200 ||
        !Number.isInteger(a.color) ||
        a.color < 0 ||
        a.color >= 5
      )
        throw Error("actor");
      const actor = r.spawn(a.kind, a.lane, a.pose[1], a.speed);
      restore(actor.body, a.pose);
      actor.interceptor?.restore(a.interceptor, values.time);
      actor.hit = !!a.hit;
      actor.hitAt = Number.isFinite(a.hitAt) ? a.hitAt : -1;
      actor.passed = !!a.passed;
      actor.wreck = actor.hit && !!a.wreck;
      if (actor.wreck) {
        actor.body.setLinearDamping(pursuit.wreckDrag);
        actor.body.setAngularDamping(pursuit.wreckDrag);
      }
      actor.dodgeUntil =
        Number.isFinite(a.dodgeUntil) &&
        a.dodgeUntil <= values.time + pursuit.dodgeWindow
          ? a.dodgeUntil
          : 0;
      // Remove inherited convoy velocity from 3.0 saves without resetting
      // the player's pose, score, timing or traffic positions.
      if (
        !actor.hit &&
        (a.kind === "car" || a.kind === "van") &&
        actor.body.linvel().y > a.speed + 0.01
      )
        actor.body.setLinvel({ x: 0, y: a.speed }, true);
      if (actor.hit && actor.passed && a.kind === "cop" && actor.hitAt < 0)
        actor.body.setLinvel({ x: 0, y: tune.brake }, true);
      actor.color = a.color;
      if (actor.hit) actor.body.collider(0).setSensor(true);
    }
    for (const k of fields) r[k] = values[k];
    if (
      r.warning > 0 &&
      [-1, 0, 1].includes(backupLane) &&
      Math.abs(backupLane - r.copLane) === 1
    )
      r.backupLane = backupLane;
    r.waitingForGap = r.warning > 0 && waitingForGap === true;
    r.auto = true;
    return { race: r, upgraded: !!upgraded };
  } catch {
    r?.destroy();
    return;
  }
}
