import { trail, todaySlot } from "./strategy";
const key = "ats.pyramid.v2";
type Progress = {
  slot: number;
  stars: number[];
  day: number;
  won: number;
  helped: number[];
  classicSeed?: number;
};
export function readProgress(): Progress {
  const state: Progress = {
    slot: 1,
    stars: trail.map(() => 0),
    helped: [],
    day: -1,
    won: -1,
  };
  try {
    const source = JSON.parse(localStorage.getItem(key) || "null");
    if (!source && localStorage.getItem("ats.classic.1.pyramid"))
      state.slot = 0;
    if (
      Number.isInteger(source?.slot) &&
      source.slot >= 0 &&
      source.slot <= todaySlot
    )
      state.slot = source.slot;
    state.stars = trail.map((_, i) =>
      [1, 2, 3].includes(source?.stars?.[i]) ? source.stars[i] : 0,
    );
    if (Number.isInteger(source?.day)) state.day = source.day;
    if (Number.isInteger(source?.won)) state.won = source.won;
    if (Number.isSafeInteger(source?.classicSeed))
      state.classicSeed = source.classicSeed;
    if (Array.isArray(source?.helped))
      state.helped = source.helped.filter(
        (n: number) => Number.isInteger(n) && n >= 0 && n <= todaySlot,
      );
  } catch {}
  return state;
}
export function persist(state: Progress) {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {}
}
export type Book = ReturnType<typeof readProgress>;
