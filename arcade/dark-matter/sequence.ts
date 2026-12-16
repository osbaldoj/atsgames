import { random } from "../quick/model";
export const edition = 2;
export const beats = 8;
export const hz = 60;
export const core = 46,
  outer = 160;
export const colors = ["#51eaff", "#ffa044"];
export type Note = {
  k: number;
  flip: boolean;
  gap: number;
  lead: number;
  angle: number;
  window: number;
};
type Pattern = {
  name: [string, string];
  tempo: number;
  bars: number;
  rhythm: number[];
  flip: number[];
  precision: number;
};
export const tracks: Pattern[] = [
  {
    name: ["First light", "Primera luz"],
    tempo: 69,
    bars: 2,
    rhythm: [1],
    flip: [],
    precision: 2,
  },
  {
    name: ["Two by two", "De dos en dos"],
    tempo: 61,
    bars: 2,
    rhythm: [1.2, 0.8],
    flip: [],
    precision: 3,
  },
  {
    name: ["Triplets", "Tres pulsos"],
    tempo: 56,
    bars: 3,
    rhythm: [1.34, 0.84, 0.82],
    flip: [],
    precision: 4,
  },
  {
    name: ["Mirror", "Espejo"],
    tempo: 62,
    bars: 3,
    rhythm: [1],
    flip: [3],
    precision: 4,
  },
  {
    name: ["Afterglow", "Resplandor"],
    tempo: 56,
    bars: 3,
    rhythm: [1.28, 0.78, 1.14, 0.8],
    flip: [1, 5],
    precision: 5,
  },
  {
    name: ["Twin arcs", "Doble arco"],
    tempo: 49,
    bars: 3,
    rhythm: [0.78, 0.77, 1.2, 1.25],
    flip: [3, 6],
    precision: 5,
  },
  {
    name: ["Eclipse", "Eclipse"],
    tempo: 48,
    bars: 4,
    rhythm: [1, 0.74, 0.78, 1.16],
    flip: [2, 3],
    precision: 6,
  },
  {
    name: ["Cascade", "Cascada"],
    tempo: 46,
    bars: 4,
    rhythm: [1.2, 0.68, 1.12, 0.85],
    flip: [1, 4, 6],
    precision: 7,
  },
  {
    name: ["Solar wind", "Viento solar"],
    tempo: 43,
    bars: 4,
    rhythm: [0.82, 0.78, 1.16],
    flip: [2, 5, 6],
    precision: 7,
  },
  {
    name: ["Tidal lock", "Marea"],
    tempo: 42,
    bars: 4,
    rhythm: [1.3, 0.7, 0.82, 1.18],
    flip: [1, 2, 4, 7],
    precision: 8,
  },
  {
    name: ["Pulsar", "Púlsar"],
    tempo: 39,
    bars: 5,
    rhythm: [0.76, 1.1, 0.74, 1.4],
    flip: [1, 3, 4, 6],
    precision: 9,
  },
  {
    name: ["Event horizon", "Horizonte"],
    tempo: 36,
    bars: 5,
    rhythm: [1.2, 0.8, 1, 0.75, 1.25],
    flip: [1, 2, 5, 6],
    precision: 10,
  },
];
export const trackSeed = (level: number) =>
  (0x51a7083d ^ Math.imul(level, 0x9e3779b9)) >>> 0;
// A bar is random-access. Restoring a run only needs its seed, bar and clock.
// Generate required player actions, then infer shapes after each mirror event.
export function phrase(seed: number, level: number, bar: number): Note[] {
  const stage = level ? level - 1 : Math.min(tracks.length - 1, bar);
  const spec = tracks[stage];
  const rnd = random(
    Math.imul(seed, 0x9e3779b9) ^ Math.imul(bar + 1, 0x85ebca6b) ^ edition,
  );
  let polarity = 0,
    holds = 0,
    switches = 0;
  const notes: Note[] = [];
  for (let i = 0; i < beats; i++) {
    // First beat always needs a change. Limit repeated colors and guarantee
    // four timing opportunities even when the generator favors holding.
    const change =
      i === 0 ||
      holds >= 2 ||
      switches + beats - i <= 5 ||
      (i !== 1 && rnd() < 0.58);
    const flip = spec.flip.includes(i);
    const k = i === beats - 1 ? Number(flip) : change ? 1 - polarity : polarity;
    holds = change ? 0 : holds + 1;
    if (change) switches++;
    polarity = flip ? 1 - k : k;
    const gap = Math.max(
      28,
      Math.round(spec.tempo * spec.rhythm[(i + bar) % spec.rhythm.length]),
    );
    const angle = (i * 2.4 + bar * 1.25 + rnd() * 0.72) % (Math.PI * 2);
    notes.push({
      k,
      flip,
      gap,
      angle,
      lead: Math.max(66, Math.round(spec.tempo * 1.48)),
      window: Math.max(10, 18 - Math.floor(stage * 0.75)),
    });
  }
  // End on blue when matched so phrases can be generated independently.

  return notes;
}
