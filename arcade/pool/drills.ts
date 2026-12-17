import { Match } from "./match";
import {
  D,
  H,
  W,
  R,
  distance,
  pockets,
  type Point,
  type Table,
} from "./physics";

export const lessons = [
  ["Straight shots", "Tiros rectos"],
  ["Cut shots", "Cortes"],
  ["Bank shots", "Bandas"],
  ["Draw shots", "Retroceso"],
] as const;
export const chapterSize = 6,
  total = chapterSize * lessons.length;
export const utcDay = () => Math.floor(Date.now() / 86400000);
export type Drill = {
  index: number;
  day?: number;
  chapter: number;
  cue: Point;
  object: Point;
  pocket: number;
  contact: Point;
  bank?: Point;
  zone?: Point;
  radius: number;
  power: number;
  angle: number;
  top: number;
};
// Build backwards from a named pocket. Mirror on both axes without changing the cut.
export function layout(index: number, day?: number): Drill {
  let seed = ((day ?? index) + 1) >>> 0;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const chapter = Math.floor(index / chapterSize),
    level = index % chapterSize;
  const flipX = index % 2,
    flipY = Math.floor(index / 2) % 2;
  const mirror = ({ x, y }: Point) => ({
    x: flipX ? W - x : x,
    y: flipY ? H - y : y,
  });
  const pocket = pockets.findIndex(
    (p) => distance(p, mirror({ x: W, y: H })) < 1,
  );
  const power = [0.38, 0.46, 0.62, 0.59][chapter] + 0.02 * level;
  const top = chapter === 3 ? -1 : 0;
  const reach = 125 + level * 22 + random() * 34;
  const pitch = 0.38 + random() * 0.1;
  const drift =
    chapter === 1 ? (0.14 + level * 0.05) * (level % 2 ? -1 : 1) : 0;
  let bank: Point | undefined;
  let object = { x: W - (174 + level * 40 + random() * 32), y: 0 };
  object.y = H - (W - object.x) * Math.tan(pitch);
  if (chapter === 2) {
    object = { x: 655 - level * 34 + random() * 28, y: 102 + random() * 54 };
    const fraction = (object.y - R) / (object.y - R + (H - R) / 0.83);
    bank = { x: object.x + (W - object.x) * fraction, y: R };
  }
  const aim = bank ?? { x: W, y: H };
  const a = Math.atan2(aim.y - object.y, aim.x - object.x);
  const back = (from: Point, d: number, angle: number) => ({
    x: from.x - d * Math.cos(angle),
    y: from.y - d * Math.sin(angle),
  });
  const contact = back(object, D, a);
  const cue = back(contact, reach, a + drift);
  const c = mirror(contact),
    q = mirror(cue);
  return {
    index,
    day,
    chapter,
    cue: q,
    object: mirror(object),
    contact: c,
    pocket,
    bank: bank && mirror(bank),
    zone: top ? mirror(back(contact, 115 + level, a)) : undefined,
    radius: 41 - level * 2,
    angle: Math.atan2(c.y - q.y, c.x - q.x),
    power,
    top,
  };
}
export function setup(
  d: Drill,
  signal?: ConstructorParameters<typeof Match>[3],
) {
  const m = new Match(d.index, "practice", 0, signal);
  m.table.balls = m.balls.slice(0, 2);
  Object.assign(m.balls[0], d.cue);
  Object.assign(m.balls[1], d.object, { id: d.chapter + 1 });
  return m;
}
export function result(d: Drill, table: Table) {
  const {
    shot,
    balls: [q, b],
  } = table;
  if (shot.sunk.includes(0)) return "scratch";
  if (!b.down) return shot.first ? "miss" : "contact";
  if (distance(b, pockets[d.pocket]) > 45) return "pocket";
  if (d.bank && !shot.rails.has(b.id)) return "bank";
  if (d.zone && distance(q, d.zone) > d.radius) return "zone";
  return "win";
}
// The preview is geometric. Check the teaching line against the discrete contact solver.
export function drill(index: number, day?: number): Drill {
  const d = layout(index, day);
  for (const power of [
    d.power,
    d.power + 0.02,
    d.power - 0.02,
    d.power + 0.04,
    d.power - 0.04,
  ])
    for (const offset of [
      0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8, 10, -10, 12,
      -12,
    ]) {
      const test = setup(d),
        angle = d.angle + offset * 0.0005;
      test.shoot(angle, power, 0, d.top);
      for (let i = 0; test.table.rolling && i < 480; i++)
        test.table.step(1 / 60);
      if (!test.table.rolling && result(d, test.table) === "win")
        return { ...d, angle, power };
    }
  return { ...layout(d.chapter * chapterSize), index, day };
}
