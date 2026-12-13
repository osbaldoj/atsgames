import type { State, Rules } from "./table";
export type Flight = [source: number, destination?: number];
export interface CardAssist<S extends State> {
  tips: [string, string];
  targets: (s: S) => number[];
  shortcut?: (s: S) => number | undefined;
  moves: (s: S) => number[][];
  flights: (s: S, i: number) => Flight[];
}

// A finish is a proof made of ordinary taps. No draw, undo or speculative UI mutation.
export function finishPlan<S extends State>(
  rules: Rules<S>,
  state: S,
): number[][] {
  const assist = rules.cards;
  if (!assist || state.end || state.pick >= 0) return [];
  const plan: number[][] = [];
  let budget = 240;
  function visit(current: S): boolean {
    if (current.end) return !current.lost && !current.tie;
    for (const taps of assist!.moves(current)) {
      if (--budget < 0) return false;
      const next = structuredClone(current);
      if (
        !taps.every(
          (tap, index) =>
            rules.play(next, tap, (a) => a) === +(index === taps.length - 1),
        )
      )
        continue;
      plan.push(taps);
      if (visit(next)) return true;
      plan.pop();
    }
    return false;
  }
  return visit(state) ? plan : [];
}

// Animate a noninteractive copy so the next tap always lands on the current board.
export function cardCopy(node: HTMLElement) {
  const ghost = node.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("data-move");
  ghost.classList.remove("chosen", "drop-target", "playable");
  ghost.classList.add("flight");
  ghost.inert = true;
  ghost.setAttribute("aria-hidden", "true");
  return ghost;
}

export function takeCards(field: HTMLElement, flights: Flight[]) {
  const find = (i: number) =>
    field.querySelector<HTMLElement>(`.paper[data-move="${i}"]`);
  const sources = flights.map(([from, to]) => {
    const card = find(from);
    return { card, to, rect: card?.getBoundingClientRect() };
  });
  return (duration: number) => {
    const board = field.querySelector<HTMLElement>(".cards");
    if (!board) return;
    const origin = board.getBoundingClientRect();
    for (const { card, rect, to } of sources) {
      if (!card || !rect) continue;
      const target = to === undefined ? null : find(to);
      const end = target?.getBoundingClientRect();
      const ghost = cardCopy(
        card.classList.contains("back") && target ? target : card,
      );
      board.append(ghost);
      const x = rect.left - origin.left,
        y = rect.top - origin.top;
      const dx = end ? end.left - origin.left : x,
        dy = end ? end.top - origin.top : y - rect.width;
      const transform = (u: number, v: number) =>
        `translate3d(${u}px,${v}px,0)`;
      const animation = ghost.animate(
        [
          { transform: transform(x, y) },
          {
            transform:
              transform((x + dx) / 2, (y + dy) / 2 - rect.width * 0.22) +
              " scale(1.06)",
            offset: 0.48,
          },
          {
            transform: transform(dx, dy) + (end ? "" : " scale(.5)"),
            opacity: end ? 1 : 0,
          },
        ],
        { duration, easing: "cubic-bezier(.22,.62,.33,1)" },
      );
      animation.onfinish = animation.oncancel = () => ghost.remove();
      if (target)
        target.animate([{ opacity: 0.22 }, { opacity: 1 }], { duration });
    }
  };
}
