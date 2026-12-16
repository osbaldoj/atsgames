// Time advances only while driving. Distances and speeds are in metres and m/s.
export const escalation = {
  opening: 30,
  backup: 120,
  peak: 180,
  cruise: [12, 16],
  traffic: [8, 26],
  extraPairs: 0.14,
  spacingReduction: 7,
  minRowGap: 34,
  clearBehind: 5,
  reserveAhead: 0.52,
} as const;

export function intensity(seconds: number) {
  const { opening, peak } = escalation;
  return Math.min(1, Math.max(0, (seconds - opening) / (peak - opening)));
}

export function trafficSpeed(level: number, roll: number) {
  const { cruise, traffic } = escalation;
  const slow = cruise[0] + (traffic[0] - cruise[0]) * level;
  const fast = cruise[1] + (traffic[1] - cruise[1]) * level;
  return slow + roll * (fast - slow);
}

// Keep the cars within one row in formation. When a faster row is behind
// a slower one, reserve the closing distance until the player passes it.
export function rowGap(
  level: number,
  lead: number,
  tail: number,
  distance: number,
  cruise: number,
) {
  const catchUp = Math.max(0, tail - lead);
  const horizon = Math.min(
    7,
    Math.max(0, distance) / Math.max(1, cruise - tail),
  );
  return (
    44 +
    catchUp * 7 -
    level * (44 - escalation.minRowGap + catchUp * (7 - horizon))
  );
}
