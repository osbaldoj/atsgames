import { generate, intro } from "./generator";
import { span, total } from "./chapters";
import { signals } from "./levels";
import seeds from "./campaign-seeds.json";
import type { Puzzle } from "./optics";
export const recipe = (index: number, seed: number) => {
  const theme = Math.floor(index / span),
    step = index % span;
  const difficulty = [0, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5][theme];
  const size = theme < 2 ? (step < 7 ? 5 : 6) : step < 3 ? 5 : step < 7 ? 6 : 7;
  return { theme, step, difficulty, size, seed };
};
export function campaign(index: number): Puzzle {
  if (index < 0 || index >= total) throw Error("Invalid campaign index");
  if (index < signals.length) return intro(index);
  const p = generate(recipe(index, seeds[index - signals.length]));
  if (!p) throw Error("Invalid level " + (index + 1));
  return p;
}
