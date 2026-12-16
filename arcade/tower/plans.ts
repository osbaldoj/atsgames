// Version one plans use independent hashes per floor so changing the
// renderer or replaying a drop never advances the layout generator.
export const planVersion = 1;
export const zones = [
  {
    name: ["Harbor", "Puerto"],
    sky: 0x51afe6,
    horizon: 0xffefd3,
    roof: 0xdd532b,
    paint: 0xffdfa3,
    glass: 0x184976,
    far: 0x5499b9,
    wind: 0.18,
  },
  {
    name: ["Red canyon", "Cañón rojo"],
    sky: 0xee7381,
    horizon: 0xffd598,
    roof: 0x125166,
    paint: 0xff9052,
    glass: 0x25405e,
    far: 0xb65256,
    wind: 0.33,
  },
  {
    name: ["Night market", "Mercado nocturno"],
    sky: 0x161746,
    horizon: 0x9a60ab,
    roof: 0x13a89d,
    paint: 0x275077,
    glass: 0xffcd5d,
    far: 0x403160,
    wind: 0.48,
  },
  {
    name: ["Alpine pass", "Paso alpino"],
    sky: 0x508ccc,
    horizon: 0xe3fdff,
    roof: 0x248c9a,
    paint: 0xcef7fa,
    glass: 0x23386a,
    far: 0x748ac2,
    wind: 0.55,
  },
  {
    name: ["Sky gardens", "Jardín aéreo"],
    sky: 0x379ca1,
    horizon: 0xffedba,
    roof: 0xcf653c,
    paint: 0xf1efae,
    glass: 0x0a5061,
    far: 0x398a79,
    wind: 0.64,
  },
  {
    name: ["Aurora", "Aurora"],
    sky: 0x101d50,
    horizon: 0x4bc9bc,
    roof: 0xed4f77,
    paint: 0x465399,
    glass: 0xffce73,
    far: 0x313768,
    wind: 0.78,
  },
] as const;
export const perZone = 4,
  stageCount = zones.length * perZone;
export const remix = stageCount + 1;
function roll(seed: number, index: number) {
  let x = seed ^ Math.imul(index + 1, 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
export function blueprint(stage: number, seed: number) {
  const mixed = stage === remix;
  const district = mixed
    ? Math.floor(roll(seed, 137) * zones.length)
    : Math.floor((stage - 1) / perZone);
  const tier = mixed ? stageCount - 1 : stage - 1;
  const floors = mixed ? 16 : 5 + Math.floor(tier / 2);
  const difficulty = tier / (stageCount - 1);
  const amplitude = 0.38 + 0.34 * difficulty;
  const markers = Array.from({ length: floors }, (_, i) => {
    if (!tier || (!i && tier < 4)) return 0;
    const sign = roll(seed, 31) > 0.5 ? 1 : -1;
    // Each path stays within ±0.72. Even a narrow floor supports a
    // 1.44-unit change of side when the other plates are on their marks.
    const pattern = tier % perZone;
    if (pattern === 0) return sign * amplitude * Math.sin(i * 1.3);
    if (pattern === 1) return sign * (i % 4 < 2 ? amplitude : 0);
    if (pattern === 2) return sign * amplitude * (i % 2 ? 1 : -1);
    return (
      (roll(seed, i) > 0.5 ? 1 : -1) *
      amplitude *
      (0.65 + roll(seed, i + 203) * 0.35)
    );
  });
  return {
    district,
    floors,
    markers,
    minimum: Math.ceil(floors * (0.4 + 0.37 * difficulty)),
    difficulty,
    speed: 1.02 + difficulty * 0.96,
    window: 0.42 - 0.15 * difficulty,
    kinds: markers.map((_, i) => {
      const sample = roll(seed, i + 92);
      return tier < 2 || i < 1 ? 0 : sample < 0.22 ? 2 : sample > 0.76 ? 1 : 0;
    }),
    wind: markers.map((_, i) =>
      i < 2 && tier < 5
        ? 0
        : (roll(seed, i + 51) * 2 - 1) * (0.15 + 0.72 * difficulty),
    ),
  };
}
export const stageSeed = (stage: number) =>
  Math.imul(stage + planVersion * 997, 0x85ebca6b) >>> 0;
export function grade(
  hits: number,
  plan: ReturnType<typeof blueprint>,
  brakes: number,
) {
  if (hits < plan.minimum) return 0;
  return 1 + Number(hits === plan.floors) + Number(brakes === 0);
}
