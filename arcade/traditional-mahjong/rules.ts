import { cycle } from "../studio/campaign";
import { shuffle } from "../quick/series";
import { random } from "../quick/model";
export const seats = cycle(4);
export function deck(seed: number) {
  return shuffle(
    cycle(136).map((i) => i % 34),
    random(seed),
  );
}
export function counts(hand: number[]) {
  const a = Array<number>(34).fill(0);
  for (const t of hand) a[t]++;
  return a;
}
export function wins(hand: number[], melds = 0) {
  if (hand.length !== 14 - melds * 3) return false;
  const n = counts(hand);
  if (!melds && n.filter((x) => x === 2).length === 7) return true;
  function groups(): boolean {
    const i = n.findIndex((x) => x > 0);
    if (i < 0) return true;
    if (n[i] >= 3) {
      n[i] -= 3;
      if (groups()) return true;
      n[i] += 3;
    }
    if (i < 27 && i % 9 < 7 && n[i + 1] && n[i + 2]) {
      n[i]--;
      n[i + 1]--;
      n[i + 2]--;
      if (groups()) return true;
      n[i]++;
      n[i + 1]++;
      n[i + 2]++;
    }
    return false;
  }
  for (let j = 0; j < n.length; j++)
    if (n[j] >= 2) {
      n[j] -= 2;
      if (groups()) return true;
      n[j] += 2;
    }
  return false;
}
// A run is encoded by its lowest tile. Triplets and quads use the claimed tile.
export const pung = 100,
  kong = 200;
export function group(code: number) {
  const t = code % 100;
  return code >= pung
    ? (Array(code >= kong ? 4 : 3).fill(t) as number[])
    : [t, t + 1, t + 2];
}
export function claims(
  hand: number[],
  t: number,
  next: boolean,
  canDraw: boolean,
) {
  const n = counts(hand),
    out: number[] = [];
  if (n[t] === 3 && canDraw) out.push(kong + t);
  if (n[t] >= 2) out.push(pung + t);
  if (next && t < 27) {
    for (let a = t - 2; a <= t; a++)
      if (
        a >= 0 &&
        Math.floor(a / 9) === Math.floor(t / 9) &&
        a % 9 <= 6 &&
        group(a).every((i) => i === t || n[i])
      )
        out.push(a);
  }
  return out;
}
export function discard(hand: number[]) {
  const n = counts(hand);
  const strength = (i: number) => {
    let score = n[i] === 2 ? 6 : n[i] >= 3 ? 18 : 0;
    if (i < 27)
      for (const delta of [-2, -1, 1, 2]) {
        const other = i + delta;
        if (Math.floor(i / 9) === Math.floor(other / 9) && n[other])
          score += Math.abs(delta) === 1 ? 4 : 2;
      }
    return score;
  };
  return hand.reduce((a, b) => (strength(a) <= strength(b) ? a : b));
}
