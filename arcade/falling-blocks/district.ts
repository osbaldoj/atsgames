import { random } from "../quick/model";
import { rotate, shapes, span } from "../quick/shapes";
export const width = 9,
  height = 15,
  perRoom = 10;
// The top cell of each occupied column must be open to the sky.
// Each pattern spans every row of its band, so no row clears early.
const pair = [0, 0],
  bar = [1, 0],
  shaft = [0, 1],
  deep = [1, 1],
  corner = [2, 0],
  elbow = [2, 3],
  square = [3, 0],
  bridge = [4, 0],
  tower = [6, 1],
  mirror = [6, 2];
const quay = [pair, bar],
  yard = [corner, elbow, square, shaft],
  arch = [...yard, bridge],
  spire = [tower, mirror, deep];
export const districts = [
  { name: ["Docks", "Muelles"], sets: [quay], waves: 1, interval: 1 },
  { name: ["Works", "Fábrica"], sets: [yard], waves: 1, interval: 0.94 },
  {
    name: ["Bridges", "Puentes"],
    sets: [arch, quay],
    waves: 2,
    interval: 0.84,
  },
  { name: ["Towers", "Torres"], sets: [spire, arch], waves: 2, interval: 0.72 },
  {
    name: ["Orbit", "Órbita"],
    sets: [yard, spire, arch],
    waves: 3,
    interval: 0.6,
  },
  {
    name: ["Nova", "Nova"],
    sets: [spire, arch, spire, yard],
    waves: 4,
    interval: 0.5,
  },
];
export const daily = 1 + perRoom * districts.length;
export const day = () => Math.floor(Date.now() / 86400000);
export const stageSeed = (n: number) =>
  n === daily ? day() : Math.imul(n + 47, 0x85ebca6b) >>> 0;
export const room = (n: number) =>
  n === daily
    ? districts.length - 1
    : Math.max(0, Math.floor((n - 1) / perRoom));
export const turns = shapes.map((s) => {
  const list = [s];
  for (let j = 1; j < 4; j++) list.push(rotate(list[j - 1]));
  return list;
});
export type Fit = { id: number; x: number; angle: number; depth?: number };
function band(path: Fit[], rnd: () => number) {
  const rows = Math.max(
    ...path.map((m) => (m.depth ?? 0) + span(turns[m.id][m.angle], 1)),
  );
  const cells = Array<number>(width * height).fill(0);
  for (let i = (height - rows) * width; i < cells.length; i++)
    cells[i] = 1 + Math.floor(rnd() * 7);
  for (const { id, x, angle, depth = 0 } of path)
    for (const [a, b] of turns[id][angle])
      cells[(height - rows + depth + b) * width + x + a] = 0;
  return { rows, cells, path };
}
export function district(level: number, seed: number) {
  const rnd = random(seed),
    zone = room(level),
    config = districts[zone];
  const index = (level - 1) % perRoom;
  const waves =
    level === 1
      ? [
          band(
            [
              { id: 0, x: 3, angle: 0 },
              { id: 1, x: 6, angle: 0 },
            ],
            rnd,
          ),
          band(
            [
              { id: 0, x: 3, angle: 1 },
              { id: 3, x: 6, angle: 0 },
            ],
            rnd,
          ),
        ]
      : Array.from({ length: config.waves }, (_, wave) => {
          const choices = config.sets[wave],
            path: Fit[] = [];
          const total = Math.min(
            4,
            2 + Math.floor(index / 4) + Number(wave > 0),
          );
          let free = width - 1;
          for (let j = 0; j < total; j++) {
            const options = choices.filter(
              ([id, a]) => span(turns[id][a]) <= free,
            );
            if (!options.length) break;
            const [id, angle] = options[Math.floor(rnd() * options.length)];
            path.push({ id, angle, x: 0 });
            free -= span(turns[id][angle]);
          }
          const spaces = Array<number>(path.length + 1).fill(0);
          for (let i = 0; i <= free; i++)
            spaces[Math.floor(rnd() * spaces.length)]++;
          let x = 0;
          path.forEach((p, j) => {
            x += spaces[j];
            p.x = x;
            x += span(turns[p.id][p.angle]);
          });
          for (let j = path.length - 1; j > 0; j--) {
            const k = Math.floor(rnd() * (j + 1));
            [path[j], path[k]] = [path[k], path[j]];
          }
          // Replace a single pocket with a two- or three-storey shaft.
          // The lower piece goes first, while another open pocket spans all rows.
          if (
            zone >= 2 &&
            choices !== quay &&
            path.length > 1 &&
            (index + wave) % 2 === 0
          ) {
            const count = choices === spire ? 3 : 2;
            const at = path.findIndex((m) => span(turns[m.id][m.angle]) >= 2);
            if (at >= 0) {
              const [{ x }] = path.splice(at, 1);
              const fill = Array.from({ length: count }, (_, j) => ({
                x,
                id: 0,
                angle: 0,
                depth: count - 1 - j,
              }));
              path.unshift(...fill);
            }
          }
          return band(path, rnd);
        });
  return {
    zone,
    interval: config.interval - index * 0.012,
    waves,
    target: waves.reduce((sum, w) => sum + w.rows, 0),
  };
}
