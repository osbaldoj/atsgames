export const cap = 4 * 3600;
export const initial = {
  wood: 0,
  boards: 0,
  shells: 0,
  crew: 0,
  mill: 0,
  port: 0,
  land: 0,
  garden: 0,
  beacon: 0,
  fleet: 0,
  shipments: 0,
  last: 0,
};
export type Town = typeof initial;
type Stock = "wood" | "boards" | "shells";
type Building =
  | "crew"
  | "mill"
  | "port"
  | "land"
  | "garden"
  | "beacon"
  | "fleet";
export type Plan = {
  id: Building;
  label: [string, string];
  limit: number;
  unlock: (s: Town) => boolean;
  cost: (s: Town) => Partial<Record<Stock, number>>;
  effect: [string, string];
};
export const routes = [
  { shells: 96, banner: 0x17dac3 },
  { shells: 240, banner: 0xff8b34 },
  { shells: 540, banner: 0xf9db31 },
];
export const exportValue = (s: Town) =>
  (4 + s.garden) * (1 + s.beacon) + 2 * s.fleet;
export const plans: Plan[] = [
  {
    id: "crew",
    label: ["Hire", "Contratar"],
    limit: 6,
    unlock: () => true,
    cost: (s) =>
      s.crew < 2 ? { wood: 8 + s.crew * 10 } : { shells: s.crew * 6 },
    effect: ["+1 log/s", "+1 tronco/s"],
  },
  {
    id: "mill",
    label: ["Sawmill", "Aserradero"],
    limit: 3,
    unlock: (s) => !!s.crew,
    cost: (s) => (s.mill ? { shells: s.mill * 16 } : { wood: 14 }),
    effect: ["2 logs → 1 board / 3s", "2 troncos → 1 tabla / 3s"],
  },
  {
    id: "port",
    label: ["Harbor", "Puerto"],
    limit: 3,
    unlock: (s) => !!s.mill,
    cost: (s) => ({ boards: 4 + 6 * s.port }),
    effect: ["Export 2 boards for 4 shells / 8s", "2 tablas → 4 conchas / 8s"],
  },
  {
    id: "land",
    label: ["Expand", "Expandir"],
    limit: 2,
    unlock: (s) => !!s.port,
    cost: (s) => ({ shells: 8 + 24 * s.land }),
    effect: ["New land and stronger taps", "Más terreno y mejor recolección"],
  },
  {
    id: "garden",
    label: ["Garden", "Jardín"],
    limit: 3,
    unlock: (s) => !!s.land,
    cost: (s) => ({ shells: 6 + 10 * s.garden }),
    effect: [
      "Flowers and +1 shell per export",
      "Flores y +1 concha por entrega",
    ],
  },
  {
    id: "beacon",
    label: ["Lighthouse", "Faro"],
    limit: 1,
    unlock: (s) => s.land === 2,
    cost: () => ({ shells: 64, boards: 16 }),
    effect: [
      "Light up the bay · double exports",
      "Ilumina la bahía y duplica ingresos",
    ],
  },
  {
    id: "fleet",
    label: ["Trade route", "Ruta comercial"],
    limit: routes.length,
    unlock: (s) => !!s.beacon,
    cost: (s) => ({ shells: routes[s.fleet]?.shells ?? Infinity }),
    effect: ["+2 shells per export", "+2 conchas por envío"],
  },
];
export function restore(data: Record<string, number>, now: number) {
  const town = { ...initial };
  for (const name of Object.keys(town) as (keyof Town)[]) {
    const value = data[name];
    if (Number.isFinite(value)) town[name] = Math.max(0, Math.floor(value));
  }
  for (const plan of plans) town[plan.id] = Math.min(plan.limit, town[plan.id]);
  const away = town.last
    ? Math.max(0, Math.min(cap, Math.floor((now - town.last) / 1000)))
    : 0;
  tick(town, away);
  town.last = Math.max(town.last, now);
  return { town, away };
}
export function tick(t: Town, seconds: number) {
  // Keep a reserve for manual building upgrades. No hidden timers across saves.
  for (let i = 0; i < seconds; i++) {
    t.wood += t.crew;
    t.last += 1000;
    const slot = Math.floor(t.last / 1000);
    if (slot % 3 === 0) {
      const made = Math.min(t.mill, Math.floor(t.wood / 2));
      t.wood -= 2 * made;
      t.boards += made;
    }
    if (slot % 8 === 0 && t.port) {
      const reserve = t.port === 1 ? 0 : 16;
      const exports = Math.min(
        t.port,
        Math.max(0, Math.floor((t.boards - reserve) / 2)),
      );
      t.boards -= 2 * exports;
      t.shells += exports * exportValue(t);
      t.shipments += exports;
    }
  }
}
export function canBuy(s: Town, p: Plan) {
  return (
    p.unlock(s) &&
    s[p.id] < p.limit &&
    Object.entries(p.cost(s)).every(([key, n]) => s[key as Stock] >= n)
  );
}
export function buy(s: Town, p: Plan) {
  if (!canBuy(s, p)) return false;
  for (const [key, n] of Object.entries(p.cost(s))) s[key as Stock] -= n;
  s[p.id]++;
  return true;
}
export function harvest(t: Town) {
  return (t.wood += 2 + t.land * 2);
}
