import { W, random } from "../quick/model";

export const rules = {
  cities: 3,
  health: 3,
  floor: 337,
  ceiling: 45,
  capacity: 3,
  recharge: 0.75,
  rechargeBoost: 0.16,
  shield: { radius: 48, duration: 0.96, growth: 6 },
  echo: { radius: 42, duration: 0.64 },
  splitY: 164,
  chill: 3,
  slowRate: 0.48,
  score: { plasma: 50, twin: 110, shard: 35, ice: 60, star: 150 },
  chainCap: 5,
  chainBonus: 1,
  cityBonus: 100,
  repair: 2,
  moveSpeed: 250,
  moveStep: 14,
  choiceDelay: 0.45,
};
export const cityX = (i: number) => (W * (i + 0.5)) / rules.cities;
export type Kind = keyof typeof rules.score;
export const size = { plasma: 9, twin: 13, shard: 7, ice: 12, star: 13 };
export const tint = {
  plasma: "#ff733e",
  twin: "#ef83ff",
  shard: "#e69aff",
  ice: "#58edff",
  star: "#ffda63",
};
export const opening = { x: 138, y: 143 };
export const prompt = {
  x: opening.x - 65,
  y: opening.y + 67,
  width: 130,
  height: 35,
};
export const choices = { x: 22, width: 316, top: 99, height: 69, stride: 77 };
// One entry per beat. Groups share a spawn region but fan out across the sky.
type Pattern = "solo" | "pair" | "twin" | "scatter" | "ice" | "trio" | "star";
type Wave = {
  speed: number;
  beat: number;
  groups: Pattern[];
  tip: [string, string];
};
export const waves: Wave[] = [
  {
    speed: 72,
    beat: 1.38,
    groups: ["solo", "pair", "solo", "solo", "pair", "scatter", "pair"],
    tip: [
      "Catch a group with one shield for a chain.",
      "Atrapa un grupo con un escudo para encadenar puntos.",
    ],
  },
  {
    speed: 85,
    beat: 1.13,
    groups: [
      "twin",
      "solo",
      "pair",
      "twin",
      "scatter",
      "pair",
      "twin",
      "trio",
      "solo",
    ],
    tip: [
      "Catch the purple pairs before they split.",
      "Atrapa las parejas moradas antes de que se separen.",
    ],
  },
  {
    speed: 101,
    beat: 0.93,
    groups: [
      "scatter",
      "ice",
      "twin",
      "trio",
      "scatter",
      "pair",
      "solo",
      "ice",
      "twin",
      "scatter",
      "pair",
      "twin",
    ],
    tip: [
      "Touch a blue crystal to slow the rain.",
      "Toca el cristal azul para frenar la lluvia.",
    ],
  },
  {
    speed: 116,
    beat: 0.84,
    groups: [
      "pair",
      "twin",
      "scatter",
      "trio",
      "ice",
      "scatter",
      "twin",
      "twin",
      "pair",
      "scatter",
      "ice",
      "trio",
      "twin",
      "scatter",
    ],
    tip: [
      "Each catch sends out another pulse.",
      "Cada acierto crea otra onda. ¡Busca grupos!",
    ],
  },
  {
    speed: 132,
    beat: 0.68,
    groups: [
      "twin",
      "pair",
      "scatter",
      "ice",
      "trio",
      "twin",
      "scatter",
      "pair",
      "twin",
      "scatter",
      "ice",
      "trio",
      "twin",
      "scatter",
      "pair",
      "twin",
      "trio",
    ],
    tip: [
      "Last wave! Keep at least one city alive.",
      "¡Última oleada! Salva al menos una ciudad.",
    ],
  },
];

export const checkpoints = { interval: 3, grace: 0.8, confirmMs: 3500 };
export const survival = {
  chapter: 3,
  intermission: 1.5,
  feedback: 1.25,
  maxGroups: 21,
  firstGroups: 9,
  startSpeed: 85,
  speedStep: 6,
  maxSpeed: 164,
  firstBeat: 1.15,
  beatStep: 0.055,
  minBeat: 0.57,
  pool: ["pair", "twin", "solo", "scatter", "pair", "trio"] as Pattern[],
};
// Generate once per wave. A separate stream keeps the layout independent of player inputs.
export function makeWave(seed: number, round: number): Wave {
  const s = survival,
    rnd = random(seed ^ Math.imul(round, 0x9e3779b1));
  const count = Math.min(s.maxGroups, s.firstGroups + round - 1);
  const groups: Pattern[] = ["pair"];
  for (let i = 1; i < count; i++) {
    let group = s.pool[Math.floor(rnd() * s.pool.length)];
    if (i === Math.floor(count / 3)) group = "star";
    else if (i === Math.floor((count * 2) / 3)) group = "ice";
    else if (
      group === groups[i - 1] &&
      (group === "scatter" || group === "trio")
    )
      group = "twin";
    groups.push(group);
  }
  return {
    groups,
    speed: Math.min(s.maxSpeed, s.startSpeed + s.speedStep * (round - 1)),
    beat: Math.max(s.minBeat, s.firstBeat - s.beatStep * (round - 1)),
    tip:
      round % 3 === 1
        ? [
            "Stars repair a city or refill your shields.",
            "Las estrellas reparan una ciudad o recargan los escudos.",
          ]
        : waves[round % 3 === 2 ? 1 : 2].tip,
  };
}
