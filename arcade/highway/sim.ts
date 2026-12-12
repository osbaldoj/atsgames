import { district, districts } from "./districts";
import { cars } from "./garage";
import R from "@dimforge/rapier2d-compat";
export const ready = R.init();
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
  shield: 1.35,
  patrolStart: 9,
  waveStart: 58,
};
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
  | "scrape"
  | "nitro"
  | "coin"
  | "near"
  | "siren"
  | "escape";
const v = (x: number, y: number) => ({ x, y });
export class Race {
  world = new R.World(v(0, 0));
  events = new R.EventQueue(true);
  player = this.world.createRigidBody(
    R.RigidBodyDesc.dynamic().setCcdEnabled(true),
  );
  actors: Actor[] = [];
  rng: () => number;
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
  lastHit = 0;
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
  get x() {
    return this.player.translation().x;
  }
  constructor(
    seed: number,
    public notify: (s: Signal) => void = () => {},
    public auto = true,
  ) {
    this.rng = random(seed);
    this.world.timestep = tune.dt;
    this.world.createCollider(
      R.ColliderDesc.cuboid(0.92, 2)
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
      color: Math.floor(this.rng() * 5),
    };
    this.actors.push(actor);
    return actor;
  }
  populate() {
    while (this.next < this.distance + 210) {
      const lanes = [-1, 0, 1].filter((l) => Math.abs(l - this.safe) <= 1);
      this.safe = lanes[Math.floor(this.rng() * lanes.length)];
      const blocked = [-1, 0, 1].filter((l) => l !== this.safe);
      if (this.rng() < 0.5) blocked.reverse();
      const sector = districts[district(this.next)];
      const works = this.rng() < sector.work;
      const count = this.rng() < 0.25 + this.heat * 0.08 + sector.pairs ? 2 : 1;
      const speed = works ? 0 : 12 + this.rng() * 4;
      // Keep a moving convoy from catching the next slower row.
      const last = this.actors
        .filter((a) => !a.hit && a.kind !== "coin" && a.kind !== "cop")
        .at(-1);
      if (last)
        this.next = Math.max(
          this.next,
          last.body.translation().y + 39 + Math.max(0, last.speed - speed) * 6,
        );
      for (const lane of blocked.slice(0, count))
        this.spawn(
          works
            ? this.rng() < 0.5
              ? "cone"
              : "barrier"
            : this.rng() < 0.25
              ? "van"
              : "car",
          lane,
          this.next,
          speed,
        );
      if (this.rng() < sector.coins)
        for (let j = 0; j < 3; j++)
          this.spawn("coin", this.safe, this.next - 17 + j * 5, speed);
      this.next += Math.max(48, 68 - this.heat * 4) + this.rng() * 18;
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
    const light = a.kind === "cone" || a.kind === "barrier";
    const side = b.translation().x >= this.x ? 1 : -1;
    this.lastHit =
      (Math.hypot(
        this.speed - b.linvel().y,
        this.player.linvel().x - b.linvel().x,
      ) *
        types[a.kind][2]) /
      1100;
    b.setLinvel(
      v(side * (light ? 13 : 8), Math.max(this.speed * 0.9, b.linvel().y) + 4),
      true,
    );
    b.setAngvel(side * (light ? 9 : 2.5), true);
    this.player.setAngvel(
      -side * (light ? 0.24 : Math.min(2.4, 0.7 + this.lastHit * 0.045)),
      true,
    );
    if (this.shield > 0) return;
    this.player.setLinvel(
      v(
        -side * (light ? 1 : 4),
        this.speed *
          (light ? 0.91 : clamp(0.86 - this.lastHit * 0.009, 0.42, 0.84)),
      ),
      true,
    );
    if (!light) {
      this.armor--;
      this.shield = tune.shield;
      this.chain = 1;
      this.boost = 0;
    }
    this.notify(light ? "scrape" : "hit");
  }
  step(input: Action) {
    const { dt, width } = tune,
      p = this.player;
    this.time += dt;
    this.shield = Math.max(0, this.shield - dt);
    this.combo -= dt;
    if (this.combo <= 0) this.chain = 1;
    this.boost = Math.max(0, this.boost - dt);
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
        : Math.min(tune.max, tune.base + this.distance * 0.005) +
          input.gas * 5 +
          (this.boost ? this.model.boost : 0);
    const vel = p.linvel();
    // Critical damping scales with sqrt(stiffness), including vehicle-specific grip.
    const ax = clamp(
      (this.lane * width - this.x) * 115 * this.model.grip -
        vel.x * 18 * Math.sqrt(this.model.grip),
      -140,
      140,
    );
    const ay = clamp(
      (target - vel.y) * 2,
      -26,
      this.boost ? 27 : this.model.push,
    );
    p.applyImpulse(v(ax * p.mass() * dt, ay * p.mass() * dt), true);
    const torque = -97 * p.rotation() - 17 * p.angvel();
    p.applyTorqueImpulse(torque * p.principalInertia() * dt, true);
    if (vel.y < 5 || Math.abs(p.rotation()) > 0.8) this.stuck += dt;
    else this.stuck = 0;
    if (this.stuck > 0.32) {
      p.setLinvel(v((width * this.lane - this.x) * 3, 16), true);
      p.setAngvel(-p.rotation() * 5, true);
      this.stuck = 0;
      this.recoveries++;
    }
    this.world.step(this.events);
    this.events.drainCollisionEvents((a, b, start) => {
      if (!start) return;
      const id = p.collider(0).handle;
      if (a !== id && b !== id) return;
      const obj = this.actors.find(
        (o) => o.body.collider(0).handle === (a === id ? b : a),
      );
      if (obj) this.contact(obj);
    });
    this.distance = p.translation().y;
    this.speed = Math.max(0, p.linvel().y);
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i],
        pos = a.body.translation(),
        gap = pos.y - this.distance;
      if (!a.passed && !a.hit && gap < -2 && a.kind !== "cop") {
        a.passed = true;
        if (a.speed > 0 && a.kind !== "coin") {
          this.overtakes++;
          this.bonus += Math.ceil(this.speed / 3);
        }
        const diff = Math.abs(pos.x - this.x);
        if (a.kind !== "coin" && a.speed > 0 && diff < 4.05 && diff > 1.82) {
          this.near++;
          this.chain = Math.min(5, this.chain + 1);
          this.combo = 5;
          this.bonus += 50 * this.chain;
          this.charge = Math.min(100, this.charge + 16);
          this.notify("near");
        }
      }
      if (!a.hit && a.kind === "cop" && gap > 6) {
        a.passed = true;
        this.bonus += 150;
        this.notify("escape");
        a.hit = true;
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
    for (const a of this.actors)
      if (
        a.kind === "cop" &&
        !a.hit &&
        a.body.translation().y < this.distance - 4
      ) {
        const dv = this.speed + 13 + this.heat - a.body.linvel().y;
        a.body.applyImpulse(v(0, clamp(dv, -1, 1) * a.body.mass()), true);
      }
    this.patrol -= dt;
    if (
      this.patrol <= 0 &&
      !this.warning &&
      !this.actors.some((a) => a.kind === "cop" && !a.hit)
    ) {
      this.warning = 2.45;
      this.copLane = this.lane;
      this.notify("siren");
    }
    if (this.warning) {
      this.warning = Math.max(0, this.warning - dt);
      if (!this.warning) {
        // Avoid squeezing a player between a full row and a charging patrol.
        const canEscape = [-1, 0, 1].some(
          (lane) =>
            lane !== this.copLane &&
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
        if (!canEscape) {
          this.warning = 0.32;
          return;
        }
        this.spawn(
          "cop",
          this.copLane,
          this.distance - 17,
          this.speed + 14 + this.heat,
        );
        this.patrol = 13 - this.heat * 1.4;
      }
    }
  }
}
