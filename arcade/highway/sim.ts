import { escalation, intensity, trafficSpeed, rowGap } from "./progression";
import { Interceptor } from "./interceptor";
import { district, districts } from "./districts";
import { cars } from "./garage";
import R from "@dimforge/rapier2d-compat";
export const ready = R.init();
export const halfHeart = 0.5;
export const tune = {
  dt: 1 / 60,
  width: 3.7,
  lanes: 3,
  base: 36,
  max: 58,
  nitro: 15,
  brake: 19,
  duration: 2.6,
  armor: 3,
  damage: { hit: 1, scrape: halfHeart },
  shield: 1.35,
  patrolStart: 9,
  waveStart: 64,
  saveInterval: 100,
  glancingOffset: 1.32,
  clearGap: 4.45,
  nearMin: 1.86,
  nearMax: 4.06,
  stagger: [8, 12, 16],
  steering: 129,
  damping: 19,
  maxSteer: 162,
};
// Speeds are in metres per second. Even the fastest patrol is below
// cruising speed plus the smallest nitro boost in the garage.
export const pursuit = {
  lead: 6,
  heatStep: 0.4,
  spawnGap: 17,
  clearSpawn: 6,
  boostEscape: 10.5,
  breakaway: 20,
  danger: 12,
  dodgeLead: 0.62,
  dodgeWindow: 1.3,
  wreckSpeed: 7,
  wreckDrag: 1.9,
  escapeBonus: 150,
  dodgeBonus: 300,
};
const playerGroup = 1,
  trafficGroup = 2;
const solverMask = (membership: number, filter: number) =>
  (membership << 16) | filter;
export const clamp = (n: number, a: number, b: number) =>
  Math.max(a, Math.min(n, b));
export function random(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export const types = {
  car: [0.92, 2, 920],
  van: [1, 2.35, 1700],
  cop: [0.95, 2.15, 1250],
  cone: [0.29, 0.29, 8],
  barrier: [1.3, 0.35, 95],
  coin: [0.5, 0.5, 0],
} as const;
export type Kind = keyof typeof types;
export type Actor = {
  body: R.RigidBody;
  kind: Kind;
  lane: number;
  speed: number;
  hit: boolean;
  passed: boolean;
  color: number;
  hitAt: number;
  wreck: boolean;
  dodgeUntil: number;
  interceptor?: Interceptor;
};
export type Action = {
  move: number;
  brake: number;
  boost: boolean;
  gas: number;
};
export const neutral = { move: 0, brake: 0, boost: false, gas: 0 };
export type Signal =
  | "hit"
  | "debris"
  | "scrape"
  | "nitro"
  | "coin"
  | "near"
  | "siren"
  | "escape"
  | "pileup"
  | "outfoxed"
  | "patrolCrash";
const v = (x: number, y: number) => ({ x, y });
export class Race {
  private trafficContacts: Actor[] = [];
  world = new R.World(v(0, 0));
  events = new R.EventQueue(true);
  player = this.world.createRigidBody(
    R.RigidBodyDesc.dynamic().setCcdEnabled(true),
  );
  actors: Actor[] = [];
  randomState: number;
  rng = () =>
    (this.randomState =
      (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0) / 4294967296;
  time = 0;
  distance = 0;
  speed = 24;
  lane = 0;
  armor = tune.armor;
  charge = 55;
  shield = 0;
  boost = 0;
  boostBuffer = 0;
  chain = 1;
  combo = 0;
  coins = 0;
  bonus = 0;
  overtakes = 0;
  rush = 0;
  model = cars[0];
  braking = false;
  near = 0;
  patrol = tune.patrolStart;
  warning = 0;
  copLane = 0;
  backupLane?: number;
  waitingForGap = false;
  lastHit = 0;
  lastSide = 0;
  wave = 0;
  straight = 0;
  scrapes = 0;
  debris = 0;
  stuck = 0;
  recoveries = 0;
  next = tune.waveStart;
  safe = 0;
  get score() {
    return Math.floor(this.distance + this.rush) + this.bonus;
  }
  get heat() {
    return Math.min(5, 1 + Math.floor(this.distance / 800));
  }
  get cruise() {
    return Math.min(tune.max, tune.base + this.distance * 0.005);
  }
  get patrolSpeed() {
    return this.cruise + pursuit.lead + this.heat * pursuit.heatStep;
  }
  get chaser() {
    return this.actors.find((a) => a.kind === "cop" && !a.hit && !a.passed);
  }
  partner(cop: Actor) {
    return this.actors.find(
      (a) => a !== cop && a.kind === "cop" && !a.hit && !a.passed,
    );
  }
  get threat() {
    const first = this.chaser;
    if (!first) return;
    const other = this.partner(first);
    if (!other) return first;
    const ai = other.interceptor!;
    if (ai.attacking) return other;
    return !first.interceptor!.attacking && other.lane === this.lane
      ? other
      : first;
  }
  get x() {
    return this.player.translation().x;
  }
  constructor(
    public seed: number,
    public notify: (s: Signal) => void = () => {},
    public auto = true,
  ) {
    this.randomState = seed;
    this.world.timestep = tune.dt;
    this.world.createCollider(
      R.ColliderDesc.cuboid(0.92, 2)
        .setSolverGroups(solverMask(playerGroup, trafficGroup))
        .setMass(1100)
        .setFriction(0.1)
        .setRestitution(0.12)
        .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),
      this.player,
    );
    this.player.setLinvel(v(0, this.speed), true);
    if (auto) this.populate();
  }
  destroy() {
    this.events.free();
    this.world.free();
  }
  spawn(kind: Kind, lane: number, y: number, speed: number) {
    const [w, h, mass] = types[kind];
    const body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(lane * tune.width, y)
        .setLinvel(0, speed)
        .setCcdEnabled(true),
    );
    this.world.createCollider(
      R.ColliderDesc.cuboid(w, h)
        // Report traffic contacts but let only player collisions exchange
        // momentum. A pileup must never become a motor for the car ahead.
        .setSolverGroups(solverMask(trafficGroup, playerGroup))
        .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
        .setMass(mass || 1)
        .setSensor(!mass)
        .setRestitution(0.25)
        .setFriction(0.12),
      body,
    );
    const actor = {
      body,
      kind,
      lane,
      speed,
      hit: false,
      passed: false,
      hitAt: -1,
      wreck: false,
      dodgeUntil: 0,
      color: Math.floor(this.rng() * 5),
      interceptor:
        kind === "cop" ? new Interceptor(lane, this.lane) : undefined,
    };
    this.actors.push(actor);
    return actor;
  }
  populate() {
    while (this.next < this.distance + 210) {
      const level = intensity(this.time);
      const lanes = [-1, 0, 1].filter((l) => Math.abs(l - this.safe) <= 1);
      // Reserve a reachable lane through each group. Vary the second car's
      // depth rather than closing every available gap at the same time.
      if (this.straight >= 2) lanes.splice(lanes.indexOf(this.safe), 1);
      const through = lanes[Math.floor(this.rng() * lanes.length)];
      this.straight = through === this.safe ? this.straight + 1 : 0;
      this.safe = through;
      this.wave++;
      const blocked = [-1, 0, 1].filter((l) => l !== this.safe);
      if (this.rng() < 0.5) blocked.reverse();
      const sector = districts[district(this.next)];
      const works = this.wave > 2 && this.rng() < sector.work;
      const paired =
        this.wave === 2 ||
        (this.wave > 2 &&
          this.rng() <
            Math.min(
              0.9,
              0.27 +
                this.heat * 0.075 +
                sector.pairs +
                level * escalation.extraPairs,
            ));
      const stagger = paired
        ? tune.stagger[Math.floor(this.rng() * tune.stagger.length)]
        : 0;
      const speed = works ? 0 : trafficSpeed(level, this.rng());
      // Give the opening stretch a readable decision and a reachable reward.
      if (this.wave === 1 && blocked.includes(0) && blocked[0] !== 0)
        blocked.reverse();
      // Keep a moving convoy from catching the next slower row.
      const last = this.actors
        .filter((a) => !a.hit && a.kind !== "coin" && a.kind !== "cop")
        .at(-1);
      if (last)
        this.next = Math.max(
          this.next,
          last.body.translation().y +
            rowGap(
              level,
              speed,
              last.speed,
              last.body.translation().y - this.distance,
              this.cruise,
            ),
        );
      for (let i = 0; i < (paired ? 2 : 1); i++)
        this.spawn(
          works
            ? this.rng() < 0.5
              ? "cone"
              : "barrier"
            : this.rng() < 0.25
              ? "van"
              : "car",
          blocked[i],
          this.next + i * stagger,
          speed,
        );
      if (this.wave === 1 || this.rng() < sector.coins)
        for (let j = 0; j < 3; j++)
          this.spawn("coin", this.safe, this.next - 17 + j * 5, speed);
      this.next +=
        stagger +
        Math.max(48, 62 - this.heat * 3) -
        level * escalation.spacingReduction +
        this.rng() * 14;
    }
  }
  private markDodge(move: number) {
    const cop = this.actors.find(
      (a) => a.kind === "cop" && !a.hit && !a.passed && a.lane === this.lane,
    );
    if (!cop || Math.abs(this.lane + move) > 1) return;
    const behind = this.distance - cop.body.translation().y;
    if (
      behind <= 0 ||
      behind > pursuit.danger ||
      Math.abs(this.x - this.lane * tune.width) > 1
    )
      return;
    for (const a of this.actors) {
      if (
        a.hit ||
        a.lane !== cop.lane ||
        (a.kind !== "car" && a.kind !== "van")
      )
        continue;
      const gap = a.body.translation().y - this.distance;
      const closing = this.speed - a.speed;
      if (
        closing > 0 &&
        gap > 0 &&
        gap <= types[a.kind][1] + 2 + closing * pursuit.dodgeLead
      )
        a.dodgeUntil = this.time + pursuit.dodgeWindow;
    }
  }
  private wreck(a: Actor, side: number, limit: number) {
    a.hit = a.wreck = true;
    a.hitAt = this.time;
    const b = a.body;
    b.collider(0).setSensor(true);
    b.setLinvel(v(side * 0.85, clamp(b.linvel().y * 0.4, 0, limit)), true);
    b.setAngvel(side * 1.55, true);
    b.setLinearDamping(pursuit.wreckDrag);
    b.setAngularDamping(pursuit.wreckDrag);
  }
  private trafficCrash(a: Actor, b: Actor) {
    // A third vehicle can run into a wreck. Brake only the newcomer.
    // Objects deflected by the player are already leaving the road.
    if (
      (a.hit && b.hit) ||
      (a.hit && !a.wreck) ||
      (b.hit && !b.wreck) ||
      a.kind === "coin" ||
      b.kind === "coin"
    )
      return;
    const cop =
      a.kind === "cop" && !a.hit
        ? a
        : b.kind === "cop" && !b.hit
          ? b
          : undefined;
    const other = cop === a ? b : a;
    const front = a.body.translation().y > b.body.translation().y ? a : b;
    const rear = front === a ? b : a;
    if (!front.wreck) this.wreck(front, 1, pursuit.wreckSpeed);
    if (!rear.wreck) this.wreck(rear, -1, front.body.linvel().y * 0.6);
    if (cop && !cop.passed) {
      const dodged =
        rear === cop &&
        other.dodgeUntil > 0 &&
        other.dodgeUntil >= this.time &&
        Math.abs(this.x - other.body.translation().x) >
          types[other.kind][0] + 0.92;
      cop.passed = true;
      this.bonus += dodged ? pursuit.dodgeBonus : pursuit.escapeBonus;
      this.notify(dodged ? "outfoxed" : "patrolCrash");
    } else if (Math.abs(a.body.translation().y - this.distance) < 40)
      this.notify("pileup");
  }
  private actorFor = (id: number) =>
    this.actors.find((a) => a.body.collider(0).handle === id);
  // Don't send a second car straight into a vehicle the player just passed.
  // Leave room on the approach and check the third lane at the projected merge.
  private clearApproach(lane: number) {
    for (const a of this.actors) {
      if (a.hit || a.kind === "coin" || a.lane !== lane) continue;
      const gap = a.body.translation().y - this.distance + pursuit.spawnGap;
      if (
        gap > -pursuit.clearSpawn &&
        gap <
          escalation.clearBehind +
            Math.max(0, this.patrolSpeed - a.speed) * escalation.reserveAhead
      )
        return false;
    }
    return true;
  }
  private drivePatrol() {
    for (const a of this.actors) {
      if (a.kind !== "cop" || a.hit) continue;
      if (a.passed) {
        a.speed = tune.brake;
        a.body.setLinvel(v(0, a.speed), true);
      } else a.interceptor!.step(this, a, tune.dt, tune.width, this.partner(a));
    }
  }
  contact(a: Actor) {
    if (a.hit) return;
    a.hit = true;
    const b = a.body;
    if (a.kind === "coin") {
      this.coins++;
      this.bonus += 25 * this.chain;
      this.charge = Math.min(100, this.charge + 9);
      this.notify("coin");
      return;
    }
    a.hitAt = this.time;
    // After the first impulse the object is scenery. Prevent chain contacts
    // from repeatedly knocking the car across its selected lane.
    b.collider(0).setSensor(true);
    const light = a.kind === "cone" || a.kind === "barrier";
    const offset = b.translation().x - this.x;
    const side = (this.lastSide = offset >= 0 ? 1 : -1);
    const graze = !light && Math.abs(offset) > tune.glancingOffset;
    const closing = Math.hypot(
      this.speed - a.speed,
      this.player.linvel().x - b.linvel().x,
    );
    this.lastHit = (closing * types[a.kind][2]) / 1100;
    b.setLinvel(
      v(
        side * (light ? 12 : graze ? 5 : 8),
        light
          ? this.speed * 0.58
          : Math.max(this.speed * 0.9, b.linvel().y) + 4,
      ),
      true,
    );
    b.setAngvel(side * (light ? 9 : graze ? 1.4 : 2.5), true);
    if (this.shield > 0) return;
    const impulse = light
      ? 0.19
      : graze
        ? 0.58
        : clamp(0.7 + this.lastHit * 0.04, 0.85, 2.1);
    this.player.setAngvel(-side * impulse, true);
    this.player.setLinvel(
      v(
        -side * (light ? 1 : graze ? 2 : 3.6),
        this.speed *
          (light
            ? 0.94
            : graze
              ? 0.84
              : clamp(0.85 - this.lastHit * 0.009, 0.46, 0.78)),
      ),
      true,
    );
    if (light) {
      this.debris++;
      this.notify("debris");
      return;
    }
    const impact = graze ? "scrape" : "hit";
    this.armor = Math.max(0, this.armor - tune.damage[impact]);
    this.shield = tune.shield;
    this.chain = 1;
    this.combo = 0;
    if (graze) this.scrapes++;
    else this.boost = 0;
    this.notify(impact);
  }
  step(input: Action) {
    const { dt, width } = tune,
      p = this.player;
    this.time += dt;
    this.shield = Math.max(0, this.shield - dt);
    this.combo -= dt;
    if (this.combo <= 0) this.chain = 1;
    this.boost = Math.max(0, this.boost - dt);
    if (input.move) this.markDodge(input.move);
    this.lane = clamp(this.lane + input.move, -1, 1);
    if (input.boost && this.charge >= 48) this.boostBuffer = 0.2;
    this.boostBuffer = Math.max(0, this.boostBuffer - dt);
    if (this.boostBuffer > 0 && this.charge >= 50 && this.boost === 0) {
      this.boostBuffer = 0;
      this.charge -= 50;
      this.boost = tune.duration;
      this.notify("nitro");
    }
    this.braking = input.brake > 0.2;
    this.rush += Math.max(0, this.speed - tune.base) * dt * 1.32;
    const target =
      input.brake > 0
        ? tune.brake + (1 - input.brake) * (tune.base - tune.brake)
        : this.cruise + input.gas * 5 + (this.boost ? this.model.boost : 0);
    const vel = p.linvel();
    // Critical damping scales with sqrt(stiffness), including vehicle-specific grip.
    const ax = clamp(
      (this.lane * width - this.x) * tune.steering * this.model.grip -
        vel.x * tune.damping * Math.sqrt(this.model.grip),
      -tune.maxSteer,
      tune.maxSteer,
    );
    const ay = clamp(
      (target - vel.y) * 2,
      -26,
      this.boost ? 27 : this.model.push,
    );
    p.applyImpulse(v(ax * p.mass() * dt, ay * p.mass() * dt), true);
    const torque = -128 * p.rotation() - 20 * p.angvel();
    p.applyTorqueImpulse(torque * p.principalInertia() * dt, true);
    if (vel.y < 5 || Math.abs(p.rotation()) > 0.8) this.stuck += dt;
    else this.stuck = 0;
    if (this.stuck > 0.32) {
      p.setLinvel(v((width * this.lane - this.x) * 3, 16), true);
      p.setAngvel(-p.rotation() * 5, true);
      this.stuck = 0;
      this.recoveries++;
    }
    if (this.auto) this.drivePatrol();
    this.world.step(this.events);
    const playerId = p.collider(0).handle;
    const actorFor = this.actorFor;
    this.events.drainCollisionEvents((a, b, start) => {
      if (!start) return;
      if (a === playerId || b === playerId) {
        const actor = actorFor(a === playerId ? b : a);
        if (actor) this.contact(actor);
      } else {
        const first = actorFor(a),
          second = actorFor(b);
        if (first && second) this.trafficContacts.push(first, second);
      }
    });
    // Player impacts take priority when all three bodies touch in one step.
    for (let i = 0; i < this.trafficContacts.length; i += 2)
      this.trafficCrash(this.trafficContacts[i], this.trafficContacts[i + 1]);
    this.trafficContacts.length = 0;
    this.distance = p.translation().y;
    this.speed = Math.max(0, p.linvel().y);
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i],
        pos = a.body.translation(),
        gap = pos.y - this.distance;
      if (a.kind === "cop" && !a.hit && !a.passed) {
        a.lane = clamp(Math.round(pos.x / width), -1, 1) || 0;
        this.copLane = a.lane;
      }
      if (!a.passed && !a.hit && gap < -tune.clearGap && a.kind !== "cop") {
        a.passed = true;
        if (a.speed > 0 && a.kind !== "coin") {
          this.overtakes++;
          this.bonus += Math.ceil(this.speed / 3);
        }
        const diff = Math.abs(pos.x - this.x);
        if (
          a.kind !== "coin" &&
          a.speed > 0 &&
          diff < tune.nearMax &&
          diff > tune.nearMin
        ) {
          this.lastSide = pos.x >= this.x ? 1 : -1;
          this.near++;
          this.chain = Math.min(5, this.chain + 1);
          this.combo = 5;
          this.bonus += 50 * this.chain;
          this.charge = Math.min(100, this.charge + 16);
          this.notify("near");
        }
      }
      if (
        !a.hit &&
        !a.passed &&
        a.kind === "cop" &&
        (gap < -pursuit.breakaway ||
          (this.boost > 0 &&
            gap < -pursuit.boostEscape &&
            this.speed > this.patrolSpeed))
      ) {
        a.passed = true;
        this.bonus += pursuit.escapeBonus;
        this.notify("escape");
      }
      if (
        gap < -55 ||
        gap > 340 ||
        (a.hit && a.kind === "coin") ||
        Math.abs(pos.x) > 11
      ) {
        this.world.removeRigidBody(a.body);
        this.actors.splice(i, 1);
      }
    }
    if (!this.auto) return;
    this.populate();
    this.patrol -= dt;
    if (this.patrol <= 0 && !this.warning && !this.chaser) {
      // When possible, time the approach so a late dodge can put the
      // vehicle ahead between the player and the patrol.
      let catchTime = Infinity;
      for (const a of this.actors) {
        if (
          a.lane !== this.lane ||
          a.hit ||
          (a.kind !== "car" && a.kind !== "van") ||
          this.speed <= a.speed
        )
          continue;
        const eta =
          (a.body.translation().y - this.distance) / (this.speed - a.speed);
        if (eta > 0) catchTime = Math.min(catchTime, eta);
      }
      this.warning = clamp(catchTime - 1.65, 1.4, 2.45);
      this.copLane = this.lane;
      if (this.time >= escalation.backup) {
        this.backupLane = this.lane === 0 ? (this.wave % 2 ? 1 : -1) : 0;
      }
      this.notify("siren");
    }
    if (this.warning) {
      this.warning = Math.max(0, this.warning - dt);
      if (!this.warning) {
        // Avoid squeezing a player between a full row and a charging patrol.
        const canEscape = [-1, 0, 1].some(
          (lane) =>
            lane !== this.copLane &&
            lane !== this.backupLane &&
            !this.actors.some(
              (a) =>
                !a.hit &&
                a.kind !== "coin" &&
                a.lane === lane &&
                Math.abs(
                  a.body.translation().y -
                    this.distance -
                    (this.speed - a.speed) * 0.88,
                ) < 19,
            ),
        );
        const spawnAt = this.distance - pursuit.spawnGap;
        const occupied = this.actors.some(
          (a) =>
            !a.hit &&
            a.kind !== "coin" &&
            a.lane === this.copLane &&
            Math.abs(a.body.translation().y - spawnAt) < pursuit.clearSpawn,
        );
        const second = this.backupLane;
        const blocked =
          second !== undefined &&
          (!this.clearApproach(second) || !this.clearApproach(this.copLane));
        if (!canEscape || occupied || blocked) {
          this.waitingForGap = true;
          this.warning = second === undefined ? 0.32 : 0.16;
          return;
        }
        this.waitingForGap = false;
        this.spawn("cop", this.copLane, spawnAt, this.patrolSpeed);
        if (second !== undefined) {
          this.spawn("cop", second, spawnAt, this.patrolSpeed);
          this.backupLane = undefined;
        }
        this.patrol = 13 - this.heat * 1.4 - intensity(this.time);
      }
    }
  }
}
