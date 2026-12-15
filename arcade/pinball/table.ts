import { pos } from "../quick/series";

// World units and seconds. Collision and art share the same anchors.
export const table = {
  width: 360,
  height: 536,
  center: 160,
  launchX: 332,
  launchY: 445,
  gate: 100,
  divider: 313,
  radius: 9,
  rail: 4,
  gravity: 610,
  maxSpeed: 735,
  substeps: 5,
  bat: {
    pivot: 66,
    y: 445,
    length: 74,
    radius: 7,
    rest: 0.36,
    lift: 0.86,
    rise: 14,
    fall: 7,
    tap: 0.105,
  },
  post: { radius: 22, kick: 355, restitution: 1.1 },
  target: { radius: 14, kick: 310 },
  sling: { kick: 340, cooldown: 0.24, limit: 2 },
  launch: {
    cycle: 1.15,
    variation: 24,
    tap: 0.14,
    min: 817,
    span: 146,
    quick: 0.78,
    sweet: [0.66, 0.82],
    pull: 37,
  },
};
export const rules = {
  lives: 3,
  save: 5,
  nudgeDelay: 2.8,
  nudgeLift: 155,
  nudgeAcross: 95,
  maxMultiplier: 9,
  comboWindow: 1.65,
  maxCombo: 5,
  eventTime: 1.5,
  points: {
    post: 40,
    sling: 10,
    side: 75,
    combo: 15,
    skill: 250,
    bank: 200,
    multi: 300,
    jackpot: 1000,
  },
};
export const posts = [pos(97, 139), pos(223, 139), pos(160, 224)];
export const targets = [pos(27, 249), pos(293, 249)];
export const sides = ["left", "right"] as const;
export const rails = [
  [10, 96, 10, 382],
  [10, 96, 38, 48],
  [38, 48, 93, 13],
  [93, 13, 270, 13],
  [270, 13, 318, 34],
  [318, 34, 350, 83],
  [350, 83, 350, 530],
  [table.divider, table.gate, table.divider, 530],
  [10, 382, table.bat.pivot, table.bat.y],
  [table.divider, 382, 2 * table.center - table.bat.pivot, table.bat.y],
].map(([x, y, X, Y]) => [pos(x, y), pos(X, Y)]);
export const slings = sides.map((_, i) => {
  const mirror = (x: number) => (i ? 2 * table.center - x : x);
  return [pos(mirror(51), 322), pos(mirror(102), 397), pos(mirror(51), 374)];
});
export const letters = "ABC";
export const colors = {
  mint: "#51ffda",
  pink: "#ff5485",
  gold: "#ffcf55",
  blue: "#63cfff",
  violet: "#af85ff",
};

export const eclipse = {
  seconds: 90,
  penalty: 5,
  bonus: 250,
  route: [0, 2, 1],
  warning: 10,
};
export const checkpoints = { interval: 3, grace: 0.85, confirmMs: 3500 };
