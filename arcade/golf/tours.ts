import { holes, type Hole } from "./sim";

// Keep the original IDs stable for ATS Daily, rooms, old saves and shared links.
export const masters: Hole[] = [
  // Coral Key. Learn to carry the sand, then play around it.
  { start: [0, 5], goal: [0, -5], par: 2, sand: [0, 0, 8, 2.4], barriers: [] },
  {
    start: [-2.6, 5],
    goal: [2.2, -5],
    par: 3,
    sand: [-1, 1, 6, 2],
    barriers: [[2.9, -2, 2.2, 0.65]],
  },
  {
    start: [2.6, 5],
    goal: [-2.6, -5],
    par: 3,
    sand: [2.5, -1, 3, 4],
    barriers: [
      [-2, 1.6, 4, 0.8],
      [0, -2.4, 2, 0.7],
    ],
  },
  {
    start: [0, 5],
    goal: [-2.6, -5],
    par: 3,
    sand: [-3, 0, 2, 2],
    barriers: [
      [0, 0, 4, 2, "water"],
      [2, -3, 4, 0.7],
    ],
  },
  {
    start: [-2.7, 5],
    goal: [2.6, -5],
    par: 4,
    sand: [1.5, -2.9, 5, 1.4],
    barriers: [
      [-1.5, 2.4, 5, 0.7],
      [0, 0, 3, 0.6, "slide"],
    ],
  },
  {
    start: [2.2, 5],
    goal: [2.3, -5],
    par: 4,
    sand: [-2.6, 2, 2.8, 2],
    barriers: [
      [1.4, 1, 5.2, 0.7],
      [-2, -2, 4, 1.5, "water"],
    ],
    fan: [0, -0.5, 8, 1.5, 8],
  },
  // Blue Glacier. Let the ice do the work, then brake on the far bank.
  { start: [0, 5], goal: [0, -5], par: 2, ice: [0, 0.5, 8, 6], barriers: [] },
  {
    start: [-2.7, 5],
    goal: [-2.5, -5],
    par: 3,
    ice: [2, 0, 4, 5],
    barriers: [[-2, 0, 4, 2, "water"]],
  },
  {
    start: [2.6, 5],
    goal: [-2.4, -5],
    par: 3,
    ice: [0, 2, 8, 2.5],
    barriers: [[0, -1.2, 3.8, 0.7, "spin"]],
  },
  {
    start: [-2.4, 5],
    goal: [1.8, -5],
    par: 4,
    ice: [0, -2, 8, 2],
    barriers: [
      [-1, 1, 6, 0.75],
      [3, -3.4, 2, 0.5],
    ],
    fan: [0, 2.8, 8, 1.4, 10],
  },
  {
    start: [1.9, 5],
    goal: [-2.6, -5],
    par: 4,
    ice: [0, 2.7, 8, 2.2],
    barriers: [
      [0, 0, 8, 2, "water"],
      [0, -2.7, 3.4, 0.6],
    ],
    ferry: [0, 2, 3.4],
  },
  {
    start: [-2.7, 5],
    goal: [2.5, -5],
    par: 4,
    ice: [0, -2.8, 8, 2.2],
    barriers: [
      [-1.5, 2.6, 5, 0.55],
      [0, 0, 8, 1],
    ],
    portal: [
      [2, 1.8],
      [-2.8, -1.5],
    ],
  },
  // Lantern Garden. Combine contrasting surfaces and time the crossing.
  {
    lantern: [-2.8, 3.6],
    start: [2.6, 5],
    goal: [-2.2, -5],
    par: 3,
    ice: [2, 0, 4, 5],
    sand: [-2, 0, 4, 5],
    barriers: [[0, 0, 0.55, 4]],
  },
  {
    lantern: [2.9, 3.4],
    start: [-2.4, 5],
    goal: [2.3, -5],
    par: 4,
    ice: [0, 2.9, 8, 1.7],
    sand: [0, -3, 8, 1.5],
    barriers: [[0, 0, 4.7, 0.64, "spin"]],
  },
  {
    lantern: [-3, 2.6],
    start: [0, 5],
    goal: [0, -5],
    par: 4,
    sand: [0, 2.5, 3, 1.7],
    barriers: [
      [-2.5, 0, 3, 1, "water"],
      [2.5, 0, 3, 1, "water"],
      [0, -2, 2.7, 0.55, "slide"],
    ],
  },
  {
    lantern: [-3, 4.5],
    start: [2.7, 5],
    goal: [2.6, -5],
    par: 4,
    ice: [-2, 2, 4, 3],
    barriers: [
      [2, 2, 4, 0.8],
      [0, 0, 8, 1.4, "water"],
      [-2, -2.6, 4, 0.65],
    ],
    portal: [
      [-2.7, 1.4],
      [0.3, -1.5],
    ],
  },
  {
    lantern: [2.7, 4.6],
    start: [-2.7, 5],
    goal: [-2.3, -5],
    par: 5,
    sand: [-2.3, -2.8, 3.4, 1.8],
    ice: [0, 3.3, 8, 1.6],
    barriers: [
      [-1.5, 1.7, 5, 0.6],
      [0, 0, 8, 1.6, "water"],
    ],
    ferry: [0, 1.6, 3.2],
    fan: [0, -1.5, 8, 1.1, -9],
  },
  {
    lantern: [-3, 3.8],
    start: [0, 5],
    goal: [0, -5],
    par: 5,
    ice: [0, 3.6, 8, 1.6],
    sand: [0, -3, 3, 1.5],
    barriers: [
      [0, 2, 8, 1, "water"],
      [0, 0.52, 2.6, 0.5, "slide"],
      [0, -1.4, 8, 0.5],
    ],
    ferry: [2, 1, 3.3],
    portal: [
      [3, -0.47],
      [-3, -2.4],
    ],
  },
];
export const courses = [...holes, ...masters];
export type Mode = "classic" | "masters" | "practice" | "trio";
export const dayUTC = () => Math.floor(Date.now() / 86400000);
const ids = courses.map((_, i) => i);
export const classic = ids.slice(0, holes.length),
  expert = ids.slice(holes.length);
const bands = [0, 1, 2].map((world) =>
  ids.filter((i) => Math.floor(i / 6) % 3 === world),
);
// Trio v1: mixed radix with a daily offset so all three positions rotate.
// One entry per difficulty band. No generation retries or date-dependent physics.
export function trioV1(day: number) {
  return bands.map(
    (band, i) =>
      band[
        (day * 5 + (i ? Math.floor(day / band.length ** i) : 0) + i * 7) %
          band.length
      ],
  );
}
export function route(mode: Mode, id = 0, day = dayUTC()) {
  switch (mode) {
    case "classic":
      return classic;
    case "masters":
      return expert;
    case "practice":
      return [id];
    case "trio":
      return trioV1(day);
  }
}
export const personalKey = (id: number) =>
  id < holes.length ? "hole" + id : "expertHole" + (id - holes.length);
export const totalPar = (list: number[]) =>
  list.reduce((sum, i) => sum + courses[i].par, 0);

export const holeNumber = (id: number, list: number[]) =>
  list.length === 1 ? (id % classic.length) + 1 : list.indexOf(id) + 1;
export const isPar = (s: Record<string, number>, i: number) =>
  s[personalKey(i)] > 0 && s[personalKey(i)] <= courses[i].par;
