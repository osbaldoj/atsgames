// Save IDs are append-only. Keep the original three cars and six paint indices.
export const cars = [
  {
    name: "Vega",
    cylinders: 8,
    uneven: 0.24,
    voice: 0.94,
    record: 0,
    push: 13,
    grip: 1,
    boost: 15,
    pitch: 0.91,
    type: ["Muscle", "Muscle"],
  },
  {
    name: "Corsa",
    cylinders: 10,
    uneven: 0.02,
    voice: 1.49,
    record: 360,
    push: 15,
    grip: 1.1,
    boost: 12,
    pitch: 1.29,
    type: ["Supercar", "Superdeportivo"],
  },
  {
    name: "Bison",
    cylinders: 8,
    uneven: 0.38,
    voice: 0.82,
    record: 1000,
    push: 11,
    grip: 0.92,
    boost: 19,
    pitch: 0.75,
    type: ["Pickup", "Pickup"],
  },
  {
    name: "Phantom",
    cylinders: 6,
    uneven: 0.08,
    voice: 1.16,
    record: 1500,
    push: 13,
    grip: 1.12,
    boost: 14,
    pitch: 1.14,
    type: ["Drift coupe", "Cupé drift"],
  },
  {
    name: "Vortex",
    cylinders: 12,
    uneven: 0.04,
    voice: 1.7,
    record: 2200,
    push: 12,
    grip: 0.97,
    boost: 18,
    pitch: 1.45,
    type: ["Hypercar", "Hiperauto"],
  },
  {
    name: "Bandit",
    cylinders: 4,
    uneven: 0.15,
    voice: 1.27,
    record: 3000,
    push: 15,
    grip: 1.04,
    boost: 13,
    pitch: 1.06,
    type: ["Rally hatch", "Rally compacto"],
  },
];
export const closeCalls = { target: 5, paint: 0xff3878 };
export function available(best: number) {
  return cars.filter((c) => c.record <= best);
}

// Legacy palette used by the drift renderer.
export const paints = [
  0xff480c,
  0x34ead4,
  0xffbf26,
  0x9765ff,
  0xf5ecff,
  closeCalls.paint,
];
