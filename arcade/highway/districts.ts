export const segment = 60;
export const span = 4;
export const districts = [
  {
    name: "Canyon",
    es: "Cañón",
    night: 0,
    road: 0x34334b,
    terrain: 0xd97952,
    sky: 0xffa384,
    work: 0.24,
    pairs: 0.03,
    coins: 0.7,
  },
  {
    name: "Marina",
    es: "Marina",
    night: 0,
    road: 0x36394d,
    terrain: 0x169eb2,
    sky: 0xffc191,
    work: 0.07,
    pairs: -0.11,
    coins: 0.91,
  },
  {
    name: "Old Town",
    es: "Centro",
    night: 0,
    road: 0x334057,
    terrain: 0x787384,
    sky: 0xe79ba4,
    work: 0.13,
    pairs: 0.17,
    coins: 0.49,
  },
  {
    name: "Summit",
    es: "Cumbre",
    night: 0,
    road: 0x414055,
    terrain: 0x447274,
    sky: 0xd399ae,
    work: 0.31,
    pairs: -0.09,
    coins: 0.69,
  },
  {
    name: "Midnight",
    es: "Neón",
    night: 1,
    road: 0x26233d,
    terrain: 0x261f4f,
    sky: 0x55497d,
    work: 0.09,
    pairs: 0.05,
    coins: 0.55,
  },
  {
    name: "Wind Farm",
    es: "Eólicas",
    road: 0x414057,
    terrain: 0xe3a44e,
    sky: 0xffda91,
    work: 0.13,
    pairs: 0.02,
    coins: 0.74,
    night: 0,
  },
  {
    name: "Harbor",
    es: "Puerto",
    road: 0x30374c,
    terrain: 0x156986,
    sky: 0xf38468,
    work: 0.21,
    pairs: 0.07,
    coins: 0.62,
    night: 0.24,
  },
  {
    name: "Sakura",
    es: "Sakura",
    road: 0x493453,
    terrain: 0x823f66,
    sky: 0xffb5ca,
    work: 0.07,
    pairs: -0.04,
    coins: 0.85,
    night: 0.12,
  },
  {
    name: "Fjord",
    es: "Fiordo",
    road: 0x2d3f5c,
    terrain: 0x87bdd9,
    sky: 0x538bc3,
    work: 0.16,
    pairs: 0.08,
    coins: 0.69,
    night: 1,
  },
  {
    name: "Pier",
    es: "Feria",
    road: 0x32234a,
    terrain: 0x242050,
    sky: 0x93409c,
    work: 0.08,
    pairs: 0.11,
    coins: 0.75,
    night: 1,
  },
] as const;

// One entry per 240 m. Start with the familiar sprint and give the long
// stretches twice the runway. The first visit to the pier is at 5.73 km.
const itinerary = [
  0, 1, 2, 3, 4, 0, 5, 5, 1, 1, 6, 6, 2, 2, 7, 7, 3, 3, 8, 8, 4, 4, 5, 5, 9, 9,
  6, 6, 8, 8, 7, 7, 4, 4,
] as const;
export const routeSize = itinerary.length * span;
export function routeIndex(strip: number) {
  return ((strip % routeSize) + routeSize) % routeSize;
}
export function scenery(strip: number) {
  const index = routeIndex(strip);
  return itinerary[Math.floor(index / span)] * span + (index % span);
}
export const district = (distance: number) =>
  Math.floor(scenery(Math.floor((distance + segment / 2) / segment)) / span);
