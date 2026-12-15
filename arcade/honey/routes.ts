// Heights are relative to the centre of the meadow. Each segment defines one
// obstacle, its honey line and, optionally, an alternate objective.
type Text = [string, string];
export type Goal = "honey" | "petals" | "blooms" | "guards" | "perfect";
export type Segment = {
  height: number;
  sway?: number;
  pulse?: number;
  fork?: boolean;
  petal?: number;
};
export type Route = {
  id: number;
  name: Text;
  zone: number;
  pace: number;
  half: number;
  goal: Goal;
  target: number;
  path: Segment[];
};
const fork: Segment = { height: 0, fork: true };
const sway = (height: number, amount = 45): Segment => ({
  height,
  sway: amount,
});
const pulse = (height: number, amount = 34): Segment => ({
  height,
  pulse: amount,
});
const petal = (height: number, side: 1 | -1): Segment => ({
  height,
  petal: side,
});
function route(
  id: number,
  name: Text,
  zone: number,
  pace: number,
  half: number,
  goal: Goal,
  target: number,
  ...path: (Segment | number)[]
): Route {
  return {
    id,
    name,
    zone,
    pace,
    half,
    goal,
    target,
    path: path.map((p) => (typeof p === "number" ? { height: p } : p)),
  };
}
export const routes = [
  route(
    1,
    ["First flight", "Primer vuelo"],
    0,
    138,
    162,
    "honey",
    9,
    0,
    -55,
    0,
    70,
    35,
    -50,
    0,
  ),
  route(
    2,
    ["Split path", "Dos caminos"],
    0,
    146,
    149,
    "guards",
    1,
    0,
    -75,
    25,
    fork,
    0,
    85,
    0,
    fork,
    0,
  ),
  route(
    3,
    ["Lilac banks", "Orilla lila"],
    1,
    151,
    146,
    "petals",
    2,
    0,
    petal(25, -1),
    -90,
    0,
    petal(0, 1),
    90,
    0,
    petal(15, -1),
    -60,
    0,
  ),
  route(
    4,
    ["Wild roses", "Rosas silvestres"],
    1,
    158,
    140,
    "blooms",
    2,
    0,
    60,
    fork,
    0,
    -110,
    0,
    fork,
    70,
    0,
    fork,
    0,
  ),
  route(
    5,
    ["Dancing reeds", "Juncos al viento"],
    2,
    162,
    135,
    "perfect",
    4,
    0,
    sway(-40),
    sway(40),
    60,
    0,
    fork,
    0,
    sway(-85),
    sway(0),
    sway(55),
    0,
  ),
  route(
    6,
    ["Drifting pollen", "Polen al viento"],
    2,
    166,
    130,
    "petals",
    3,
    0,
    sway(-40),
    petal(0, 1),
    85,
    sway(0),
    petal(0, -1),
    -85,
    fork,
    0,
    petal(45, 1),
    sway(60),
    petal(0, -1),
    -65,
  ),
  route(
    7,
    ["Snapdragons", "Bocas de dragón"],
    3,
    171,
    141,
    "guards",
    2,
    0,
    pulse(30),
    fork,
    0,
    pulse(-80),
    pulse(20),
    80,
    fork,
    0,
    pulse(85),
    pulse(-25),
    fork,
    0,
  ),
  route(
    8,
    ["Amber falls", "Cascada ámbar"],
    3,
    175,
    134,
    "honey",
    29,
    0,
    -90,
    pulse(-50),
    sway(40),
    95,
    0,
    fork,
    0,
    pulse(-100),
    sway(0),
    110,
    pulse(30),
    -75,
    fork,
    0,
  ),
  route(
    9,
    ["Moon garden", "Jardín lunar"],
    4,
    182,
    128,
    "perfect",
    6,
    0,
    -90,
    pulse(0),
    sway(75),
    0,
    fork,
    0,
    -100,
    sway(-25),
    pulse(85),
    0,
    fork,
    0,
    sway(-75),
    pulse(20),
    85,
  ),
  route(
    10,
    ["Queen’s flight", "Vuelo real"],
    4,
    192,
    125,
    "blooms",
    3,
    0,
    pulse(-55),
    fork,
    0,
    sway(75),
    pulse(0),
    -105,
    0,
    fork,
    0,
    sway(-80),
    pulse(30),
    90,
    fork,
    0,
    pulse(85),
    sway(0),
    fork,
    0,
  ),
];
export const flightRules = {
  charge: 12,
  comet: 4,
  bloom: 3,
  bloomPoints: 300,
  lives: 3,
  first: 320,
  spacing: 264,
  approach: 248,
  forkOffset: 132,
  forkHalf: 91,
  beeRadius: 18,
  petalInset: 63,
  perfectBonus: 45,
};
export const objectives: Record<Goal, Text> = {
  honey: ["Honey", "Miel"],
  petals: ["Violet flowers", "Flores violetas"],
  blooms: ["Pink flowers", "Flores rosas"],
  guards: ["Blue shields", "Escudos azules"],
  perfect: ["Full trios", "Tríos completos"],
};
export const advice: Record<Goal, Text> = {
  honey: [
    `${flightRules.charge} drops grant comet power`,
    `${flightRules.charge} gotas activan el cometa`,
  ],
  petals: [
    "Follow the dots to violet flowers",
    "Sigue los puntos hasta las violetas",
  ],
  guards: ["A blue shield blocks one hit", "El escudo azul bloquea un golpe"],
  blooms: [
    "Pink flowers grant comet power",
    "Las flores rosas activan el cometa",
  ],
  perfect: [
    "Collect all 3 drops per opening",
    "Recoge las 3 gotas de cada paso",
  ],
};
export type Save = Record<string, number>;
export const starKey = (r: Route) => "flightStars" + r.id;
export const stars = (s: Save, r: Route) =>
  Math.min(3, Math.max(0, Math.floor(s[starKey(r)] || 0)));
export const unlocked = (s: Save, i: number) =>
  i === 0 || (i > 0 && i < routes.length && stars(s, routes[i - 1]) > 0);
export const totalStars = (s: Save) =>
  routes.reduce((n, r) => n + stars(s, r), 0);
export function selection(s: Save) {
  if (s.flightRoute === 0) return undefined;
  const i = routes.findIndex((r) => r.id === s.flightRoute);
  return routes[unlocked(s, i) ? i : 0];
}
export const outfits: {
  name: Text;
  color: string;
  key: string;
  cost: number;
}[] = [
  { name: ["Amber", "Ámbar"], color: "#ffbc14", key: "honey", cost: 0 },
  { name: ["Blossom", "Flor"], color: "#ff8da2", key: "honey", cost: 12 },
  { name: ["Mint", "Menta"], color: "#75eece", key: "honey", cost: 42 },
  { name: ["Violet", "Violeta"], color: "#ad85ff", key: "petals", cost: 3 },
  { name: ["Frost", "Escarcha"], color: "#83dfff", key: "stars", cost: 9 },
  { name: ["Queen", "Reina"], color: "#ff9228", key: "stars", cost: 24 },
];
export const looks = (s: Save) =>
  outfits
    .map((_, i) => i)
    .filter((i) => {
      const { key, cost } = outfits[i];
      return (key === "stars" ? totalStars(s) : s[key] || 0) >= cost;
    });
