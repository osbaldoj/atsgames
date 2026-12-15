// Each voyage loans its own hold. Only the first completion affects the town.
// Published itinerary IDs and the order of calls remain stable across upgrades.
type Cargo = [logs: number, boards: number, shells: number];
export type Voyage = {
  id: number;
  name: [string, string];
  cargo: Cargo;
  goal: number;
  prize: number;
  stops: Cargo[];
  gate: "port" | "land" | "beacon";
};
export const legs = 3;
export const voyages: Voyage[] = [
  {
    id: 1,
    name: ["Coral Cay", "Cayo Coral"],
    gate: "port",
    cargo: [6, 1, 0],
    goal: 14,
    prize: 6,
    stops: [
      [-2, 0, 3],
      [0, -1, 4],
      [-4, 0, 7],
      [-3, 0, 4],
      [-6, 0, 9],
    ],
  },
  {
    id: 2,
    name: ["Timber Bay", "Bahía Roble"],
    gate: "port",
    cargo: [6, 0, 0],
    goal: 15,
    prize: 8,
    stops: [
      [-4, 2, 0],
      [0, -2, 12],
      [-3, 0, 6],
      [-2, 0, 4],
      [-1, 0, 2],
    ],
  },
  {
    id: 3,
    name: ["Pearl Bank", "Banco Perla"],
    gate: "land",
    cargo: [2, 4, 0],
    goal: 21,
    prize: 12,
    stops: [
      [3, -1, 0],
      [-5, 0, 14],
      [0, -3, 9],
      [-2, -1, 7],
      [0, -2, 6],
    ],
  },
  {
    id: 4,
    name: ["Spice Quay", "Muelle Canela"],
    gate: "land",
    cargo: [4, 2, 3],
    goal: 24,
    prize: 16,
    stops: [
      [0, 2, -3],
      [-4, -3, 20],
      [-2, 0, 5],
      [0, -1, 6],
      [0, -2, 9],
    ],
  },
  {
    id: 5,
    name: ["Moon Lagoon", "Laguna Lunar"],
    gate: "beacon",
    cargo: [3, 1, 0],
    goal: 28,
    prize: 24,
    stops: [
      [0, -1, 9],
      [5, 0, -6],
      [-2, 0, 5],
      [-3, 0, 8],
      [-5, -1, 27],
    ],
  },
  {
    id: 6,
    name: ["Cape Aurora", "Cabo Aurora"],
    gate: "beacon",
    cargo: [1, 3, 2],
    goal: 34,
    prize: 40,
    stops: [
      [-6, -3, 36],
      [2, -1, 3],
      [-1, 0, 7],
      [-3, -2, 21],
      [6, 0, -9],
    ],
  },
];
export const logKey = (v: Voyage) => "itLog" + v.id;
export const bestKey = (v: Voyage) => "itHigh" + v.id;
export function unpack(v: Voyage, encoded = 0) {
  const path: number[] = [];
  let cargo = v.cargo;
  // Each digit represents a port, zero is reserved for an empty log.
  if (Number.isSafeInteger(encoded) && encoded > 0 && encoded < 10 ** legs) {
    for (const digit of String(encoded)) {
      const index = Number(digit) - 1;
      const next = trade(cargo, v.stops[index]);
      if (path.includes(index) || !next) break;
      path.push(index);
      cargo = next;
    }
  }
  const done =
    path.length === legs ||
    !v.stops.some((s, i) => !path.includes(i) && trade(cargo, s));
  return { cargo, path, done, won: done && cargo[2] >= v.goal };
}
export function trade(cargo: Cargo, stop: Cargo | undefined) {
  if (!stop) return;
  const next = cargo.map((n, i) => n + stop[i]) as Cargo;
  if (next.every((n) => n >= 0)) return next;
}
export function sail(v: Voyage, saved: Record<string, number>, index: number) {
  const current = unpack(v, saved[logKey(v)]);
  if (
    current.done ||
    current.path.includes(index) ||
    !trade(current.cargo, v.stops[index])
  )
    return;
  const code = [...current.path, index].reduce((n, i) => 10 * n + i + 1, 0);
  const { won, cargo } = unpack(v, code);
  const high = saved[bestKey(v)] || 0;
  return {
    code,
    high: won ? Math.max(high, cargo[2]) : high,
    prize: won && high < v.goal ? v.prize : 0,
    won,
  };
}
