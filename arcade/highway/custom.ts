import { cars, closeCalls } from "./garage";
import type { Copy } from "../kit/core";
type Save = Record<string, number>;
type Label = [string, string];
export const goals = {
  closeCalls: [
    closeCalls.target,
    "Near misses in one run",
    "Esquivas en una carrera",
  ],
  escaped: [
    10,
    "Escape Artist · evade patrols",
    "Fugitivo · escapa de patrullas",
  ],
  crashes: [
    15,
    "Most Wanted · patrol crashes",
    "Más buscado · patrullas accidentadas",
  ],
  dodges: [10, "Last Second · late dodges", "Al límite · esquivas tardías"],
  clean: [1500, "Untouchable · m without damage", "Intocable · m sin daño"],
  nights: [5, "Night Rider · enter Midnight", "Nocturno · llega a Medianoche"],
  bursts: [50, "Speed Demon · use nitro", "Velocista · usa nitro"],
  lifetime: [5000, "Millionaire · collect coins", "Millonario · reúne monedas"],
  mastery: [5000, "Mastery · m with this car", "Dominio · m con este auto"],
} as const;
type Goal = keyof typeof goals;
type Option = { label: Label; color?: number; price?: number; goal?: Goal };
const item = (
  en: string,
  es: string,
  cost: number | Goal = 0,
  color?: number,
): Option => ({
  label: [en, es],
  color,
  ...(typeof cost === "string" ? { goal: cost } : { price: cost }),
});
const colors = (values: [number, string, string][], price: number) =>
  values.map(([c, en, es], i) => item(en, es, i ? price : 0, c));
const off = item("None", "Ninguno");
export const catalog = {
  paint: [
    ...colors(
      [
        [0xff480c, "Tangerine", "Mandarina"],
        [0x34ead4, "Mint", "Menta"],
        [0xffbf26, "Amber", "Ámbar"],
        [0x9765ff, "Iris", "Iris"],
        [0xf5ecff, "Ice", "Hielo"],
      ],
      0,
    ),
    item("Neon", "Neón", "closeCalls", closeCalls.paint),
    ...colors(
      [
        [0x242637, "Graphite", "Grafito"],
        [0xe71831, "Scarlet", "Escarlata"],
        [0x7f162f, "Cherry", "Cereza"],
        [0xf5906b, "Coral", "Coral"],
        [0xffe453, "Solar", "Sol"],
        [0xbcfa37, "Acid", "Ácido"],
        [0x24bc6c, "Jade", "Jade"],
        [0x046253, "Pine", "Pino"],
        [0x43cfff, "Glacier", "Glaciar"],
        [0x1477ff, "Cobalt", "Cobalto"],
        [0x233998, "Indigo", "Índigo"],
        [0xb125ea, "Plasma", "Plasma"],
        [0xff98d7, "Sakura", "Sakura"],
        [0x9daabc, "Steel", "Acero"],
        [0x795341, "Mocha", "Moca"],
        [0xffebbd, "Ivory", "Marfil"],
        [0x10131a, "Onyx", "Ónix"],
      ],
      10,
    ),
    item("Gold", "Oro", "lifetime", 0xffac24),
  ],
  finish: [
    item("Gloss", "Brillo"),
    item("Matte", "Mate", 12),
    item("Metallic", "Metal", 20),
    item("Pearl", "Nácar", 30),
  ],
  decal: [
    off,
    item("Twin stripes", "Franjas"),
    item("Flames", "Llamas", 25),
    item("Prism", "Prisma", 25),
    item("Retro", "Retro", 30),
    item("Most Wanted", "Más buscado", "crashes"),
    item("Works", "Equipo", "mastery"),
  ],
  wheel: [
    item("Five spoke", "5 radios"),
    item("Turbine", "Turbina", 35),
    item("Mesh", "Malla", 45),
    item("Rally", "Rally", 55),
  ],
  rim: [
    ...colors(
      [
        [0xe3ebf7, "Silver", "Plata"],
        [0x333748, "Carbon", "Carbono"],
        [0xde7739, "Copper", "Cobre"],
        [0xffffff, "Snow", "Nieve"],
      ],
      15,
    ),
    item("Gold", "Oro", "clean", 0xffbd35),
  ],
  tire: [item("Plain", "Liso"), item("Lettering", "Letras", 15)],
  wing: [
    off,
    item("Lip", "Bajo", 30),
    item("GT", "GT", 45),
    item("Carbon", "Carbono", "dodges"),
  ],
  kit: [
    item("Stock", "Serie"),
    item("Street", "Calle", 55),
    item("Track", "Circuito", 80),
  ],
  glow: [
    off,
    item("Aqua", "Agua", 40, 0x00fff5),
    item("Rose", "Rosa", 40, 0xff1b79),
    item("Lime", "Lima", 40, 0x9cff22),
    item("Violet", "Violeta", "nights", 0xb04bff),
  ],
  lamp: colors(
    [
      [0xffedba, "Warm", "Cálido"],
      [0x9aedff, "Xenon", "Xenón"],
      [0xffb728, "Amber", "Ámbar"],
    ],
    20,
  ),
  flame: [
    item("Ice", "Hielo", 0, 0x70ecff),
    item("Fire", "Fuego", 65, 0xff6412),
    item("Plasma", "Plasma", "escaped", 0x2b64ff),
    item("Solar", "Solar", "bursts", 0xff19a3),
  ],
  smoke: colors(
    [
      [0xdce0ec, "White", "Blanco"],
      [0xf773ae, "Pink", "Rosa"],
      [0x6fe5ff, "Sky", "Cielo"],
      [0xc7ff51, "Lime", "Lima"],
    ],
    60,
  ),
};
export type Part = keyof typeof catalog;
export type Design = Record<Part, number>;
export const categories: { label: Label; parts: Part[]; angle: number }[] = [
  { label: ["Paint", "Pintura"], parts: ["paint", "finish"], angle: 0.85 },
  { label: ["Livery", "Vinilos"], parts: ["decal"], angle: 1.12 },
  { label: ["Wheels", "Ruedas"], parts: ["wheel", "rim", "tire"], angle: 1.33 },
  { label: ["Body", "Carrocería"], parts: ["wing", "kit"], angle: 0.49 },
  { label: ["Lights", "Luces"], parts: ["glow", "lamp"], angle: 2.44 },
  { label: ["Effects", "Efectos"], parts: ["flame", "smoke"], angle: 0.37 },
];
export const labels: Record<Part, Label> = {
  paint: ["Color", "Color"],
  finish: ["Finish", "Acabado"],
  decal: ["Graphics", "Diseño"],
  wheel: ["Style", "Estilo"],
  rim: ["Rims", "Rines"],
  tire: ["Tires", "Llantas"],
  wing: ["Spoiler", "Alerón"],
  kit: ["Body kit", "Kit"],
  glow: ["Underglow", "Neón"],
  lamp: ["Headlights", "Faros"],
  flame: ["Nitro", "Nitro"],
  smoke: ["Smoke", "Humo"],
};
export const slots = 3;
const parts = Object.keys(catalog) as Part[];
export const stock = (car: number): Design => ({
  paint: [0, 2, 1, 3, 4, 0][car],
  finish: 0,
  decal: car === 0 ? 1 : 0,
  wheel: 0,
  rim: 0,
  tire: 0,
  wing: 0,
  kit: 0,
  glow: 0,
  lamp: 0,
  flame: 0,
  smoke: 0,
});
export const tint = (d: Design, p: Part) => catalog[p][d[p]].color ?? 0;
const owned = (p: Part, i: number) => "part_" + p + "_" + i;
const slotKey = (car: number, slot: number) =>
  "design_" + car + "_" + slot + "_";
export const goalKey = (goal: Goal, car: number) =>
  goal === "mastery" ? "mastery_" + car : goal;
export function requirement(data: Save, car: number, goal: Goal, t: Copy) {
  const [target, en, es] = goals[goal];
  return (
    t(en, es) +
    " · " +
    Math.min(target, Math.floor(data[goalKey(goal, car)] || 0)) +
    "/" +
    target
  );
}
export function cost(data: Save, car: number, p: Part, i: number) {
  const opt = catalog[p][i];
  if (!Number.isInteger(i) || !opt) return Infinity;
  if (opt.goal)
    return (data[goalKey(opt.goal, car)] || 0) >= goals[opt.goal][0]
      ? 0
      : Infinity;
  return data[owned(p, i)] ? 0 : opt.price || 0;
}
export function active(data: Save, car: number) {
  const i = data["slot_" + car];
  return Number.isInteger(i) && i >= 0 && i < slots ? i : 0;
}
export function design(data: Save, car: number, slot = active(data, car)) {
  const d = stock(car);
  if (!slot && car === (data.legacyCar ?? data.car ?? 0)) {
    const old = data.legacyPaint ?? data.paint;
    if (old >= 0 && old <= 5 && !cost(data, car, "paint", old)) d.paint = old;
  }
  for (const p of parts) {
    const i = data[slotKey(car, slot) + p];
    if (cost(data, car, p, i) === 0) d[p] = i;
  }
  return d;
}
// One profile update commits all parts, ownership, slot and balance together.
export function quote(
  data: Save,
  car: number,
  slot: number,
  d: Design,
  challenge = false,
) {
  const update: Save = { ["slot_" + car]: slot };
  let total = 0;
  for (const p of parts) {
    const price = cost(data, car, p, d[p]);
    total += price;
    if (price > 0) update[owned(p, d[p])] = 1;
    update[slotKey(car, slot) + p] = d[p];
  }
  const balance = data.coins || 0;
  if (
    !cars[car] ||
    cars[car].record > (data.distance || 0) ||
    (challenge && car !== 0) ||
    !Number.isInteger(slot) ||
    slot < 0 ||
    slot >= slots
  )
    total = Infinity;
  if (!challenge) Object.assign(update, { car, paint: d.paint });
  return {
    total,
    update:
      total <= balance && Number.isFinite(total)
        ? { ...update, coins: balance - total }
        : null,
  };
}
