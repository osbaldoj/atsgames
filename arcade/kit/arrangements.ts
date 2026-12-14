// Each step indexes the scale of the game. Negative steps leave breathing room.
type Phrase = {
  notes: number[];
  wave: OscillatorType;
  sustain: number;
  kicks: number[];
  hats: number[];
};
const chase: Phrase = {
  notes: [0, -1, 3, 4, -1, 2, 5, 4, 1, 1, -1, 3, 4, -1, 2, -1],
  wave: "triangle",
  sustain: 1.35,
  kicks: [0, 4, 6],
  hats: [2, 5, 7],
};
const coast: Phrase = {
  notes: [2, -1, 3, -1, -1, 5, 3, -1, 0, -1, -1, 2, -1, -1, 1, -1],
  wave: "sine",
  sustain: 3.6,
  kicks: [],
  hats: [3, 7],
};
const bounce: Phrase = {
  notes: [0, 2, 4, -1, 3, -1, 1, -1, 3, 5, -1, 2, -1, 4, 2, -1],
  wave: "triangle",
  sustain: 0.95,
  kicks: [0, 3, 5],
  hats: [2, 6],
};
const stars: Phrase = {
  notes: [0, -1, -1, 3, -1, -1, 5, -1, -1, 4, -1, -1, 2, -1, -1, -1],
  wave: "sine",
  sustain: 6,
  kicks: [],
  hats: [],
};
const quest: Phrase = {
  notes: [0, -1, 0, -1, 4, 3, 2, -1, 1, -1, 1, -1, 2, -1, 0, -1],
  wave: "triangle",
  sustain: 2.8,
  kicks: [0, 3, 4],
  hats: [6],
};
const parts: Record<string, Phrase> = {
  "highway-outlaws": chase,
  "drift-king": { ...chase, kicks: [0, 2, 4, 6], hats: [1, 3, 5, 7] },
  "kart-racing": { ...bounce, kicks: [0, 2, 4, 7] },
  "skate-rush": { ...chase, kicks: [0, 3, 6], hats: [2, 6] },
  "voxel-golf": coast,
  "island-tycoon": { ...coast, sustain: 1.9 },
  "island-survivor": { ...stars, hats: [3, 7] },
  "last-signal": {
    ...stars,
    notes: [0, -1, 2, -1, -1, 4, -1, -1, 5, -1, -1, 3, -1, 2, -1, -1],
  },
  "space-miner": stars,
  "last-stand": quest,
  "tiny-kingdom": { ...quest, kicks: [0, 4], sustain: 1.7 },
  "factory-idle": {
    ...chase,
    notes: [0, -1, 0, 2, 3, -1, 2, 1],
    sustain: 0.66,
  },
  "tower-builder": { ...bounce, wave: "sine" },
  "honey-dash": bounce,
};
export const phraseFor = (id: string) => parts[id] ?? coast;
