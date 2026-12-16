import type { Actor, Race } from "./sim";

// Distances are between vehicle centres. A 6 m gap leaves about 1.85 m
// between bumpers. Reaction time and lateral travel are independent.
export const chase = {
  followingGap: 6,
  reaction: 0.58,
  response: 10,
  maxLateral: 10.8,
  closingGain: 3.5,
  hold: 2.15,
  pressWarning: 0.55,
  pressSpeed: 4.8,
  flankRange: 3.8,
  lookAhead: 1.35,
  abortGap: 9,
  mergeClearance: 5,
  cutTravel: 0.21,
  maxOverlap: 4.15,
  maxLead: 3.55,
  warning: 0.94,
  pairWarning: 1.24,
  commitAfter: 0.52,
  cutDuration: 0.65,
  noseAhead: 0.85,
  sideGain: 4,
  maxPassSpeed: 9,
  commitLead: 1.75,
  fallBack: 8,
};
const modes = ["follow", "flank", "signal", "cut", "press", "miss"] as const;
type Phase = (typeof modes)[number];
type Turn = { lane: number; at: number };
const validLane = (n: number) => Number.isInteger(n) && Math.abs(n) <= 1;
export class Interceptor {
  phase: Phase;
  clock = 0;
  // Cruise and pass speed are fixed on the cue. Tracking the player's
  // throttle during the wind-up makes a flank unavoidable on the outside.
  passSpeed = 0;
  warning = chase.warning;
  alreadyBraking = false;
  origin = 0;
  observed: number;
  target: number;
  turns: Turn[] = [];
  constructor(lane: number, playerLane: number) {
    this.observed = playerLane;
    this.target = lane;
    this.phase = lane === playerLane ? "follow" : "flank";
  }
  // Preserve the exact pending manoeuvre across a garage visit or reload.
  restore(value: Partial<Interceptor> | undefined, now: number) {
    if (
      !value ||
      !value.phase ||
      !modes.includes(value.phase) ||
      !Number.isFinite(value.clock) ||
      value.clock! < 0 ||
      value.clock! > now + 1 ||
      !validLane(value.observed!) ||
      !validLane(value.target!) ||
      !Array.isArray(value.turns) ||
      value.turns.length > 40 ||
      !value.turns.every(
        (t) =>
          t &&
          validLane(t.lane) &&
          Number.isFinite(t.at) &&
          t.at >= now &&
          t.at <= now + chase.reaction + 0.01,
      )
    )
      return;
    if (
      !validLane(value.origin!) ||
      !Number.isFinite(value.passSpeed) ||
      value.passSpeed! < 0 ||
      value.passSpeed! > 80
    )
      return;
    this.origin = value.origin!;
    this.passSpeed = value.passSpeed!;
    this.warning =
      value.warning === chase.pairWarning ? chase.pairWarning : chase.warning;
    this.alreadyBraking = !!value.alreadyBraking;
    this.phase = value.phase;
    this.clock = value.clock!;
    this.observed = value.observed!;
    this.target = value.target!;
    this.turns = value.turns.map(({ lane, at }) => ({ lane, at }));
  }
  get pressing() {
    return (
      this.phase === "press" ||
      (this.phase === "follow" && this.clock >= chase.hold - chase.pressWarning)
    );
  }
  get attacking() {
    return this.pressing || this.phase === "signal" || this.phase === "cut";
  }
  private switchTo(phase: Phase) {
    this.phase = phase;
    this.clock = 0;
    this.turns.length = 0;
  }
  // Abandon a blocked passing lane while there is still time to tuck
  // back behind the driver. An already committed turn keeps its delay.
  private blockedPass(r: Race, cop: Actor) {
    const pos = cop.body.translation();
    let blocked = false;
    for (const a of r.actors) {
      if (a.kind === "coin" || a.kind === "cop" || a.hit) continue;
      const distance = a.body.translation().y - pos.y;
      if (distance < -chase.mergeClearance) continue;
      if (
        a.lane === r.lane &&
        distance < chase.mergeClearance + r.distance - pos.y
      )
        return false;
      if (
        a.lane === cop.lane &&
        distance > 0 &&
        distance <
          chase.mergeClearance + (r.patrolSpeed - a.speed) * chase.lookAhead
      )
        blocked = true;
    }
    return blocked;
  }
  step(r: Race, cop: Actor, dt: number, width: number, partner?: Actor) {
    const pos = cop.body.translation(),
      gap = r.distance - pos.y;
    const separation = Math.abs(pos.x - r.x);
    const limit = r.patrolSpeed;
    let speed = limit;
    // Take turns attacking. If the driver crosses into the partner's
    // lane, exchange roles instead of stacking both cars behind them.
    const busy = partner?.interceptor?.attacking;
    const reserved = partner?.lane;
    if (partner && this.phase === "follow" && this.target === reserved) {
      this.target = cop.lane;
      this.switchTo("flank");
    }
    if (this.phase === "follow") {
      // Follow the player's actual sequence, even when they reverse twice
      // before the first turn has reached the patrol.
      if (this.observed !== r.lane) {
        this.turns.push({ lane: r.lane, at: r.time + chase.reaction });
        this.observed = r.lane;
      }
      if (this.turns.length && this.turns[0].at <= r.time) {
        const next = this.turns.shift()!.lane;
        if (next === reserved) {
          this.target = cop.lane;
          this.switchTo("flank");
        } else this.target = next;
      }
      speed = r.speed + (gap - chase.followingGap) * chase.closingGain;
      if (
        !busy &&
        gap <= chase.followingGap + 0.35 &&
        separation < 1 &&
        r.lane === this.target &&
        !this.turns.length
      ) {
        this.clock += dt;
        if (this.clock >= chase.hold) this.switchTo("press");
      } else this.clock = 0;
      // A player braking while moving off the patrol's line can invite a pass.
      if (
        (r.braking || gap < chase.flankRange) &&
        separation > width * 0.75 &&
        gap < chase.followingGap + 1
      ) {
        this.target = cop.lane;
        this.switchTo("flank");
      }
    }
    if (this.phase === "press") {
      speed = r.speed + chase.pressSpeed;
      if (separation > width * 0.66) this.switchTo("flank");
    }
    if (this.phase === "flank") {
      // Close from the adjacent lane. Do not race off down an empty lane.
      if (Math.abs(this.target - r.lane) > 1 && reserved !== 0) this.target = 0;
      if (
        reserved !== r.lane &&
        gap > chase.abortGap &&
        Math.abs(cop.lane - r.lane) === 1 &&
        this.blockedPass(r, cop)
      )
        this.target = r.lane;
      if (this.target === r.lane && gap > chase.flankRange) {
        this.observed = r.lane;
        this.switchTo("follow");
      } else if (
        !busy &&
        Math.abs(cop.lane - r.lane) === 1 &&
        gap <= chase.flankRange &&
        separation >= width * 0.66
      ) {
        this.origin = cop.lane;
        this.alreadyBraking = r.braking;
        this.warning = partner ? chase.pairWarning : chase.warning;
        this.passSpeed = Math.min(
          limit,
          r.speed + (gap + chase.noseAhead) / this.warning,
        );
        this.target = r.lane;
        this.switchTo("signal");
      }
    }
    if (
      this.phase === "flank" ||
      this.phase === "signal" ||
      this.phase === "cut"
    ) {
      speed =
        r.speed +
        Math.min(chase.maxPassSpeed, (gap + chase.noseAhead) * chase.sideGain);
    }
    if (
      partner &&
      this.phase === "flank" &&
      (busy || Math.abs(cop.lane - r.lane) > 1)
    ) {
      speed = r.speed + (gap - chase.followingGap) * chase.closingGain;
    }
    // Once alongside, commit to a line and speed. The driver can brake,
    // accelerate or change lanes after the cue to make the attack miss.
    if (this.phase === "signal" && !this.alreadyBraking) {
      speed = this.passSpeed;
    } else if (
      this.phase === "cut" ||
      (this.phase === "signal" && this.clock >= chase.commitAfter)
    ) {
      speed =
        this.phase === "cut" && this.clock > chase.cutTravel
          ? r.speed
          : cop.speed;
    } else if (
      this.phase === "signal" &&
      this.clock + dt >= chase.commitAfter
    ) {
      speed = Math.min(speed, r.speed + chase.commitLead);
    }
    if (this.phase === "signal") {
      this.clock += dt;
      if (this.clock >= this.warning) {
        if (gap < -chase.maxLead || gap > chase.maxOverlap) {
          this.target = this.origin;
          this.switchTo("miss");
        } else this.switchTo("cut");
      }
    } else if (this.phase === "cut") {
      this.clock += dt;
      if (gap < -chase.maxOverlap) {
        this.target = this.origin;
        this.switchTo("miss");
      } else if (this.clock >= chase.cutDuration) this.switchTo("miss");
    }
    if (this.phase === "miss") {
      // Clear the driver's lane first if braking sent the patrol past them.
      if (gap < -4 && separation < width * 0.62) {
        if (this.target === r.lane)
          this.target = r.lane === 0 ? (pos.x < r.x ? -1 : 1) : 0;
        speed = r.speed;
      } else speed = r.speed - chase.fallBack;
    }
    const lane = this.phase === "signal" ? cop.lane : this.target;
    const vx = Math.max(
      -chase.maxLateral,
      Math.min(chase.maxLateral, (lane * width - pos.x) * chase.response),
    );
    cop.speed = Math.max(0, Math.min(limit, speed));
    cop.body.setLinvel({ x: vx, y: cop.speed }, true);
  }
}
