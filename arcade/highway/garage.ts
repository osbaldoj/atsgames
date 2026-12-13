export const cars = [
  { name: "Vega", record: 0, push: 13, grip: 1, boost: 15 },
  { name: "Corsa", record: 360, push: 15, grip: 1.1, boost: 12 },
  { name: "Bison", record: 1000, push: 11, grip: 0.92, boost: 19 },
];
export const closeCalls = { target: 5, paint: 0xff3878 };
export const paints = [
  0xff480c,
  0x34ead4,
  0xffbf26,
  0x9765ff,
  0xf5ecff,
  closeCalls.paint,
];
export function paintCount(best: number) {
  return paints.length - Number(best < closeCalls.target);
}
export function available(best: number) {
  return cars.filter((c) => c.record <= best);
}
