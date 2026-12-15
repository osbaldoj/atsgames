import { W } from "../quick/model";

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
  score: { plasma: 50, twin: 110, shard: 35, ice: 60 },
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
export const size = { plasma: 9, twin: 13, shard: 7, ice: 12 };
export const tint = {
  plasma: "#ff733e",
  twin: "#ef83ff",
  shard: "#e69aff",
  ice: "#58edff",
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
type Pattern = "solo" | "pair" | "twin" | "scatter" | "ice" | "trio";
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
