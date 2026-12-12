export const segment = 60;
export const span = 4;
export const districts = [
  {
    name: "Canyon",
    road: 0x34334b,
    terrain: 0xd97952,
    sky: 0xffa384,
    work: 0.24,
    pairs: 0.03,
    coins: 0.7,
  },
  {
    name: "Marina",
    road: 0x36394d,
    terrain: 0x169eb2,
    sky: 0xffc191,
    work: 0.07,
    pairs: -0.11,
    coins: 0.91,
  },
  {
    name: "Old Town",
    road: 0x334057,
    terrain: 0x787384,
    sky: 0xe79ba4,
    work: 0.13,
    pairs: 0.17,
    coins: 0.49,
  },
  {
    name: "Summit",
    road: 0x414055,
    terrain: 0x447274,
    sky: 0xd399ae,
    work: 0.31,
    pairs: -0.09,
    coins: 0.69,
  },
  {
    name: "Midnight",
    road: 0x26233d,
    terrain: 0x261f4f,
    sky: 0x55497d,
    work: 0.09,
    pairs: 0.05,
    coins: 0.55,
  },
];
export const district = (distance: number) =>
  Math.floor((distance + segment / 2) / (segment * span)) % districts.length;
