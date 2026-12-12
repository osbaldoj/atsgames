import { Circuit, clamp, type Profile } from "./circuit";
export const tracks: Profile[] = [
  {
    name: "Alpine run",
    theme: "mountain",
    points: [
      [0, 86],
      [60, 71],
      [94, 18],
      [61, -50],
      [9, -16],
      [-47, -88],
      [-93, -32],
      [-78, 52],
    ],
    width: 9.5,
    sky: 0xffbf98,
    surface: 0x403e58,
    verge: 0x446874,
    speed: 28,
  },
  {
    name: "Furnace",
    theme: "industrial",
    points: [
      [0, 67],
      [66, 64],
      [77, 0],
      [21, -16],
      [54, -66],
      [-23, -78],
      [-84, 0],
      [-59, 74],
    ],
    width: 10,
    sky: 0xef9f55,
    surface: 0x4c4346,
    verge: 0x916451,
    speed: 29,
  },
  {
    name: "Downtown",
    theme: "city",
    points: [
      [0, 29],
      [78, 53],
      [87, -43],
      [32, -64],
      [-20, -64],
      [-89, -15],
      [-50, 59],
      [4, 84],
    ],
    width: 9,
    sky: 0x6b4689,
    surface: 0x2b2444,
    verge: 0x302a56,
    speed: 29,
  },
  {
    name: "Dry dock",
    theme: "port",
    points: [
      [0, 89],
      [75, 74],
      [83, -12],
      [1, 4],
      [27, -75],
      [-59, -75],
      [-71, 17],
      [-51, 81],
    ],
    width: 8.5,
    sky: 0x88cbe4,
    surface: 0x364756,
    verge: 0x248c9a,
    speed: 30,
  },
  {
    name: "Grand Prix",
    theme: "gp",
    points: [
      [0, 82],
      [68, 79],
      [94, 8],
      [50, -69],
      [-17, -80],
      [-19, -24],
      [-90, 1],
      [-57, 80],
    ],
    width: 8,
    sky: 0xc2e2ff,
    surface: 0x414656,
    verge: 0x70a142,
    speed: 32,
  },
];
export const goals = [600, 1300, 1000, 1000, 1200];
export const rides = [
  { name: "Vela", threshold: 0, grip: 1, paint: 1, model: 0 },
  { name: "Kite", threshold: 1250, grip: 1.13, paint: 3, model: 1 },
  { name: "Tempest", threshold: 4200, grip: 0.9, paint: 2, model: 2 },
];
export const setups = [
  { name: "Touring", grip: 1 },
  { name: "Slide", grip: 0.81 },
  { name: "Grip", grip: 1.21 },
];
export type Control = {
  steer: number;
  gas: number;
  brake: number;
  hand: boolean;
};
export class Drift {
  speed = 8;
  pos = 0;
  offset = 0;
  slip = 0;
  course = 0;
  steering = 0;
  chain = 0;
  combo = 1;
  bank = 0;
  time = 75;
  elapsed = 0;
  drifting = false;
  safe = 0;
  hit = 0;
  clean = 0;
  zone = false;
  cash = 0;
  near = false;
  carving = false;
  crashes = 0;
  get score() {
    return Math.floor(this.bank + this.chain);
  }
  constructor(
    public road: Circuit,
    public grip = 1,
    public assist = 0.7,
  ) {}
  step({ steer, gas, brake, hand }: Control, dt: number) {
    const { road } = this;
    this.time = Math.max(0, this.time - dt);
    this.elapsed += dt;
    this.hit = Math.max(0, this.hit - dt);
    this.cash = Math.max(0, this.cash - dt);
    const target =
      road.profile.speed * (0.82 + gas * 0.24) * (1 - 0.73 * brake);
    this.speed +=
      clamp((target - this.speed) * 1.94 - (hand ? 6 : 0), -22, 13) * dt;
    this.steering += (steer - this.steering) * (1 - Math.exp(-10 * dt));
    const bend = road.turn(this.pos, Math.max(10, this.speed * 0.54));
    this.zone = Math.abs(road.turn(this.pos, 13)) > 0.235;
    // Yaw and momentum respond separately. Countersteer catches a slide without instant reversal.
    const slide = hand ? 0.84 : 0.25;
    const rotation =
      this.steering * slide -
      (hand && Math.abs(steer) > 0.12 ? clamp(bend, -0.67, 0.67) * 0.66 : 0);
    this.slip +=
      clamp(rotation / this.grip - this.slip, -1, 1) *
      (1 - Math.exp(-dt * this.grip * (hand ? 3.25 : 5.4)));
    const aim =
      this.steering * 0.39 +
      this.slip * 0.08 +
      clamp(bend, -1, 1) * (1 - this.assist);
    this.course +=
      (aim - this.course) * (1 - Math.exp(-dt * (hand ? 2.65 : 5.1)));
    const travel = this.speed * dt;
    this.offset += Math.sin(this.course) * travel;
    this.pos += Math.cos(this.course) * travel;
    const edge = road.profile.width - 1.14;
    if (Math.abs(this.offset) > edge) {
      this.offset = Math.sign(this.offset) * (edge - 0.1);
      this.course *= -0.52;
      this.slip *= 0.55;
      if (!this.hit) {
        this.speed *= 0.68;
        this.chain = 0;
        this.combo = 1;
        this.hit = 0.52;
        this.crashes++;
      }
    }
    this.near = Math.abs(this.offset) > edge * 0.76;
    this.drifting = Math.abs(this.slip) > 0.19 && this.speed > 11 && !this.hit;
    this.carving =
      this.drifting &&
      this.zone &&
      this.slip * bend < 0 &&
      this.offset * bend < 0.25;
    if (this.drifting) {
      const carving = this.carving;
      this.combo = clamp(this.combo + dt * (carving ? 1.35 : -0.94), 1, 5);
      this.clean += dt;
      this.chain +=
        this.speed *
        Math.abs(this.slip) *
        dt *
        5 *
        this.combo *
        (carving ? 2.35 : this.zone ? 0.62 : 0.17) *
        (this.near ? 2 : 1);
      this.safe = 0.68;
    } else if (this.chain) {
      this.safe -= dt;
      if (this.safe <= 0 || this.time === 0) {
        this.bank += this.chain;
        this.cash = 1;
        this.chain = 0;
        this.combo = 1;
      }
    }
  }
}
