import { random } from "../quick/model";

// The rows are flight plans. A dot leaves a lane open, 2 is armoured,
// 3 drifts across the line and 4 sends a pair of diverging sparks.
export const sectors = [
  {
    name: "Vesper",
    boss: "Vega",
    sky: ["#0b1030", "#352573", "#da5678"],
    planet: ["#ffdc96", "#fe805a", "#b34b86", "#512775"],
    plans: [
      ["..444..", ".11111.", "1111111", "11...11"],
      ["1..4..1", "11.1.11", ".11111.", "..333.."],
      ["4.1.1.4", ".11111.", "1111111", ".2...2."],
    ],
  },
  {
    name: "Glacis",
    boss: "Boreal",
    sky: ["#06172f", "#134172", "#2dbcb6"],
    planet: ["#ccffec", "#6deadc", "#3499e4", "#263987"],
    plans: [
      [".43334.", "11...11", "111.111", "..222.."],
      ["...4...", "..141..", ".13331.", "1112111", "2.....2"],
      ["341.143", ".11.11.", "2133312", "..1.1.."],
    ],
  },
  {
    name: "Cinder",
    boss: "Sol",
    sky: ["#1c0c30", "#60204c", "#fd8a47"],
    planet: ["#fff6bd", "#ffbc53", "#e15232", "#72214a"],
    plans: [
      ["..444..", "333.333", "1211121", "11...11"],
      ["4.343.4", "11...11", ".22222.", "33...33", "...2..."],
      [".43134.", "1111111", "21.3.12", ".21112."],
    ],
  },
  {
    name: "Umbra",
    boss: "Eclipse",
    sky: ["#170e3f", "#3e216e", "#925cff"],
    planet: ["#ffeaff", "#ea8eff", "#8551fc", "#48208b"],
    plans: [
      ["3434343", ".11111.", "22...22", "..333.."],
      ["4.444.4", "13.2.31", ".21112.", "31...13", "...2..."],
      ["1443441", "2111112", ".22322.", "33.4.33", "1.....1"],
    ],
  },
];
export const stages = sectors[0].plans.length + 1;
export const cycle = sectors.length * stages;
export const sectorIndex = (wave: number, rush: boolean) =>
  (rush ? wave - 1 : Math.floor((wave - 1) / stages)) % sectors.length;
export const isBoss = (wave: number, rush: boolean) =>
  rush || wave % stages === 0;
export const tuning = {
  life: 3,
  charge: 5,
  burst: 1.35,
  rapid: 0.083,
  fire: 0.205,
  invulnerable: 1.55,
  breach: 334,
  playerY: 369,
  travel: 316,
  combo: 1.8,
  maxChain: 5,
  intermission: 1.25,
};
export type Enemy = {
  kind: number;
  x: number;
  y: number;
  hp: number;
  flash: number;
};
export function formation(seed: number, wave: number, rush: boolean): Enemy[] {
  const zone = sectorIndex(wave, rush),
    lap = Math.floor((wave - 1) / cycle);
  if (isBoss(wave, rush))
    return [
      {
        kind: 5,
        x: 180,
        y: 81,
        hp: 42 + zone * 10 + Math.min(30, lap * 6),
        flash: 0,
      },
    ];
  const rnd = random(seed ^ Math.imul(wave, 0x9e3779b1));
  const plans = sectors[zone].plans;
  const plan = plans[(((wave - 1) % stages) + lap) % plans.length];
  const flipped = rnd() < 0.5;
  const foes: Enemy[] = [];
  plan.forEach((row, i) =>
    [...row].forEach((digit, j) => {
      if (digit === ".") return;
      const x =
        180 + ((flipped ? row.length - 1 - j : j) - (row.length - 1) / 2) * 42;
      let kind = Number(digit);
      if (kind === 1 && lap && rnd() < Math.min(0.45, lap * 0.11))
        kind = 2 + Math.floor(rnd() * 3);
      foes.push({ kind, x, y: 43 + i * 35, hp: kind === 2 ? 2 : 1, flash: 0 });
    }),
  );
  return foes;
}
