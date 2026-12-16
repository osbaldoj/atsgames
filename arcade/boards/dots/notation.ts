import type { Copy } from "../../kit/core";
import { label } from "./tactics";
import { effects, freeMask } from "../search/boxes";
export const mark = (sign: number) => (sign > 0 ? "×" : "○");
export function identify(
  root: HTMLElement,
  b: number[],
  t: Copy,
  last?: number,
) {
  const board = root.querySelector<HTMLElement>(".surface .boxes")!;
  Array.from(board.children).forEach((node, i) => {
    const el = node as HTMLElement;
    if (el.matches(".dot")) {
      el.dataset.point = String(i);
      if (i < 7) el.dataset.col = String.fromCharCode(65 + i / 2);
      if (!(i % 7)) el.dataset.row = String(1 + i / 14);
    } else if (i % 2) {
      el.ariaLabel =
        label(i) + (b[i] ? " · " + mark(b[i]) : t(" · open", " · libre"));
      if (b[i]) el.setAttribute("aria-disabled", "true");
      if (i === last) el.classList.add("db-last");
    }
  });
}

export function hint(b: number[], i: number, t: Copy, final = false) {
  const v = effects(freeMask(b), i);
  return (
    label(i) +
    " · " +
    (v.now
      ? "+" +
        v.now +
        (final ? t(" · final", " · final") : t(" · play again", " · repite"))
      : v.chain
        ? t("Gives away ", "Cedes ") + v.chain
        : t("Safe edge", "Lado seguro"))
  );
}
