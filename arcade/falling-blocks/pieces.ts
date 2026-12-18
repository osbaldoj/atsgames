import { rotate, shapes, span, type Piece } from "../quick/shapes";

// Stable bits for saved mixes. Keep the original eight IDs and their order
// for 2.0 saves, the district generator and seeded challenges.
const original = shapes.slice(0, 8);
const definitions: { name: [string, string]; shape: Piece; color?: number }[] =
  [
    { name: ["Pair", "Par"], shape: original[0] },
    { name: ["Trio", "Trío"], shape: original[1] },
    { name: ["Corner", "Esquina"], shape: original[2] },
    { name: ["Square", "Cuadro"], shape: original[3] },
    { name: ["Arch", "Arco"], shape: original[4] },
    { name: ["Cross", "Cruz"], shape: original[5] },
    { name: ["Angle", "Ángulo"], shape: original[6] },
    { name: ["Steps", "Escalera"], shape: original[7] },
    {
      name: ["Line", "Barra"],
      shape: [
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
      ],
    },
    {
      name: ["Tee", "T"],
      shape: [
        [0, 0],
        [1, 0],
        [2, 0],
        [1, 1],
      ],
    },
    {
      name: ["Hook", "Gancho"],
      color: 1,
      shape: [
        [0, 0],
        [0, 1],
        [1, 1],
        [2, 1],
      ],
    },
    {
      name: ["Zigzag", "Zigzag"],
      shape: [
        [1, 0],
        [2, 0],
        [0, 1],
        [1, 1],
      ],
    },
  ];
function rotations(piece: Piece) {
  const list = [piece];
  for (let i = 1; i < 4; i++) list.push(rotate(list[i - 1]));
  return list;
}
export const turns = definitions.map((d) => rotations(d.shape));
const footprint = (piece: Piece) =>
  piece
    .map((p) => p.join(","))
    .sort()
    .join("/");
export const families = definitions.map(({ name, shape }, id) => {
  const right = span(shape) - 1;
  const reflection = shape.map(([x, y]) => [right - x, y]);
  const key = footprint(reflection);
  const ids = [id];
  // A rotation of a symmetric piece must not give it an extra draw.
  if (!turns[id].some((p) => footprint(p) === key))
    ids.push(turns.push(rotations(reflection)) - 1);
  return { name, ids, bit: 1 << id, size: shape.length };
});
export const minimumShapes = 5;
export const originalMask = (1 << original.length) - 1;
export const fullMask = (1 << families.length) - 1;
export const fourMask = families.reduce(
  (mask, f) => (f.size === 4 ? mask | f.bit : mask),
  0,
);
export const selected = (mask: number) => families.filter((f) => mask & f.bit);
export const pool = (mask: number) => selected(mask).flatMap((f) => f.ids);
export const validMix = (mask: number) =>
  Number.isInteger(mask) &&
  mask > 0 &&
  mask <= fullMask &&
  selected(mask).length >= minimumShapes;
export const pieceColor = (id: number) =>
  definitions[id]?.color ?? 1 + (id % 7);

// Only custom games use balanced bags. Replaying draws restores the exact
// remaining order from the saved seed without persisting a second queue.
export function createDraw(mask: number, pick: (length: number) => number) {
  if (mask === originalMask) return () => pick(original.length);
  const ids = pool(mask);
  let remaining = 0;
  return () => {
    if (!remaining) remaining = ids.length;
    const index = pick(remaining--);
    const id = ids[index];
    ids[index] = ids[remaining];
    ids[remaining] = id;
    return id;
  };
}
