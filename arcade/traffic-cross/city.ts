import { random } from "../quick/model";

export const tuning = {
  columns: 9,
  cell: 40,
  start: 4,
  hop: 9,
  landingMargin: 0.2,
  expressWindow: 0.65,
  expressPoints: 10,
  respawn: 46,
  lives: 3,
  body: 9,
  rowPoints: 20,
  stampPoints: 75,
  deliveryPoints: 150,
  trainWarning: 1.35,
  maxAcceleration: 0.42,
  acceleration: 0.045,
};
export const xAt = (column: number) => (column + 0.5) * tuning.cell;
export const yAt = (row: number) => 384 - row * tuning.cell;
export const districts = [
  {
    name: ["Parkside", "Las Acacias"],
    grass: "#68bf78",
    edge: "#308365",
    street: "#44526b",
    water: "#258ed1",
    mark: "#fff5cb",
    leaves: "#2a9063",
  },
  {
    name: ["Harbor", "Puerto Azul"],
    grass: "#54bfaa",
    edge: "#247c80",
    street: "#3d5774",
    water: "#1777c8",
    mark: "#ffe7a2",
    leaves: "#207d73",
  },
  {
    name: ["Sunset", "Puesta de Sol"],
    grass: "#d7a25e",
    edge: "#a36350",
    street: "#554b69",
    water: "#4a72b4",
    mark: "#ffdeb2",
    leaves: "#c55844",
  },
  {
    name: ["Midnight", "Distrito Luna"],
    grass: "#427980",
    edge: "#25435e",
    street: "#2e3353",
    water: "#244f94",
    mark: "#b6f6ff",
    leaves: "#237278",
  },
] as const;
export type Kind = "park" | "car" | "truck" | "raft" | "train";
type Pattern = { kind: Kind; speed: number; length: number; spacing: number };
const park: Pattern = { kind: "park", speed: 0, length: 0, spacing: 0 };
const car = (speed: number, spacing = 230): Pattern => ({
  kind: "car",
  speed,
  length: 54,
  spacing,
});
const truck = (speed: number, spacing = 307): Pattern => ({
  kind: "truck",
  speed,
  length: 92,
  spacing,
});
const raft = (speed: number, length = 136): Pattern => ({
  kind: "raft",
  speed,
  length,
  spacing: length + 85,
});
const train = (speed: number): Pattern => ({
  kind: "train",
  speed,
  length: 292,
  spacing: Math.abs(speed) * 5.4,
});
type Pair = [number, number];
export type Route = {
  id: number;
  zone: number;
  goal: number;
  lanes: Pattern[];
  stamps: Pair[];
  blocks: Pair[];
};
function route(
  id: number,
  zone: number,
  goal: number,
  stamps: Pair[],
  lanes: Pattern[],
  blocks: Pair[] = [],
): Route {
  return { id, zone, goal, stamps, lanes: [park, ...lanes, park], blocks };
}
// Ordered from the start curb to the mailbox. Coordinates are [row,column].
export const routes = [
  route(
    1,
    0,
    4,
    [
      [3, 3],
      [6, 5],
    ],
    [
      car(53, 276),
      car(-64, 268),
      park,
      car(66),
      truck(-52),
      park,
      car(-65, 265),
      car(60),
    ],
  ),
  route(
    2,
    0,
    6,
    [
      [3, 6],
      [6, 2],
    ],
    [car(-77), truck(66), park, car(-84), car(66), park, truck(65), car(-82)],
    [
      [3, 1],
      [6, 7],
    ],
  ),
  route(
    3,
    0,
    2,
    [
      [4, 1],
      [7, 6],
    ],
    [truck(72), car(-95), car(74), park, car(-110), truck(70), park, car(-90)],
    [
      [4, 7],
      [7, 2],
    ],
  ),
  route(
    4,
    1,
    4,
    [
      [3, 2],
      [6, 6],
    ],
    [
      car(84),
      car(-77),
      park,
      raft(43, 158),
      raft(-47, 158),
      park,
      car(90),
      truck(-62),
    ],
  ),
  route(
    5,
    1,
    7,
    [
      [2, 6],
      [6, 3],
    ],
    [
      car(-82),
      park,
      raft(-58),
      raft(58),
      park,
      truck(68),
      raft(-55, 155),
      car(76),
    ],
    [
      [2, 2],
      [5, 7],
    ],
  ),
  route(
    6,
    1,
    1,
    [
      [4, 6],
      [7, 2],
    ],
    [raft(62), raft(-56), park, car(93), truck(-68), car(78), park, raft(61)],
    [
      [3, 1],
      [7, 7],
    ],
  ),
  route(
    7,
    2,
    3,
    [
      [2, 2],
      [7, 5],
    ],
    [car(96), park, train(410), car(-88), park, truck(80), car(-86), car(98)],
  ),
  route(
    8,
    2,
    6,
    [
      [2, 5],
      [6, 1],
    ],
    [
      truck(-79),
      car(107),
      park,
      train(-485),
      train(430),
      park,
      raft(62),
      raft(-60),
    ],
    [
      [3, 2],
      [6, 6],
    ],
  ),
  route(
    9,
    2,
    2,
    [
      [3, 6],
      [7, 3],
    ],
    [
      car(115),
      truck(-86),
      car(97, 195),
      park,
      raft(-70),
      raft(65),
      park,
      train(-510),
    ],
    [
      [4, 2],
      [7, 7],
    ],
  ),
  route(
    10,
    3,
    7,
    [
      [1, 2],
      [7, 6],
    ],
    [
      car(-111, 195),
      truck(84),
      park,
      train(510),
      car(-123),
      park,
      car(110, 193),
      truck(-91),
    ],
    [
      [3, 6],
      [6, 3],
    ],
  ),
  route(
    11,
    3,
    1,
    [
      [3, 6],
      [8, 2],
    ],
    [
      raft(-65, 113),
      raft(73, 119),
      park,
      car(125),
      train(-480),
      truck(97),
      park,
      car(-122, 190),
    ],
    [
      [3, 1],
      [7, 6],
    ],
  ),
  route(
    12,
    3,
    5,
    [
      [1, 2],
      [8, 7],
    ],
    [
      truck(99),
      train(-535),
      park,
      raft(73, 116),
      raft(-80, 123),
      park,
      train(545),
      car(-130, 187),
    ],
    [
      [3, 7],
      [6, 1],
    ],
  ),
];
export type Lane = Pattern & { phase: number };
export function build(route: Route, seed: number, section: number) {
  const rng = random(seed);
  const factor =
    1 + Math.min(tuning.maxAcceleration, section * tuning.acceleration);
  return route.lanes.map((spec, row): Lane => {
    const phase = route.id === 1 && row === 1 ? 48 : spec.spacing * rng();
    return {
      ...spec,
      phase,
      speed: spec.kind === "train" ? spec.speed : spec.speed * factor,
    };
  });
}
export function endless(seed: number, section: number) {
  const available = Math.min(routes.length, 4 + section * 2);
  const rng = random((seed + section * 104729) >>> 0);
  rng();
  return routes[Math.floor(rng() * available)];
}
export function offset(lane: Lane, time: number) {
  return (lane.phase + lane.speed * time) % lane.spacing;
}
export function distance(lane: Lane, time: number, x: number) {
  const d = x - offset(lane, time);
  return Math.abs(d - Math.round(d / lane.spacing) * lane.spacing);
}
export function warning(lane: Lane, time: number) {
  if (lane.kind !== "train") return false;
  const d =
    lane.speed > 0
      ? -lane.length / 2 - offset(lane, time)
      : offset(lane, time) - 360 - lane.length / 2;
  const ahead = ((d % lane.spacing) + lane.spacing) % lane.spacing;
  return (
    ahead / Math.abs(lane.speed) < tuning.trainWarning ||
    distance(lane, time, 180) < 180 + lane.length / 2
  );
}
export const scoreKey = (id: number) => (id ? "deliveryBest" + id : "best");
export const starKey = (id: number) => "deliveryStars" + id;
export const stars = (saved: Record<string, number>, id: number) =>
  Math.max(0, Math.min(3, Math.floor(saved[starKey(id)] || 0)));
export function available(saved: Record<string, number>, i: number) {
  return (
    i === 0 ||
    (i > 0 && i < routes.length && stars(saved, routes[i - 1].id) > 0)
  );
}
