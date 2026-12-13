import { cardCopy } from "./card-assist";
// Keep the original buttons in place for keyboard access and hit testing.
export function cardDrag(
  field: HTMLElement,
  select: (source: number) => boolean,
  drop: (target: number) => void,
) {
  let pending:
    | { pointer: number; source: HTMLElement; x: number; y: number }
    | undefined;
  let ghosts: HTMLElement[] = [];
  let target: HTMLElement | null = null;
  let ignoreClick = false;
  function clear() {
    target?.classList.remove("drop-target");
    target = null;
    for (const node of ghosts) node.remove();
    ghosts = [];
    pending = undefined;
  }
  function cancel() {
    const origin = pending?.source;
    const active = ghosts.length > 0;
    clear();
    if (active && origin) drop(Number(origin.dataset.move));
  }
  field.addEventListener(
    "click",
    (e) => {
      if (ignoreClick && e.detail) {
        e.stopImmediatePropagation();
        ignoreClick = false;
      }
    },
    true,
  );
  field.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    ignoreClick = false;
    const source = (e.target as Element).closest<HTMLElement>(
      ".paper[data-move]:not(.back,.vacant)",
    );
    if (!source || source.closest(".buried")) return;
    pending = { pointer: e.pointerId, source, x: e.clientX, y: e.clientY };
    source.setPointerCapture(e.pointerId);
  };
  field.onpointermove = (e) => {
    if (!pending || pending.pointer !== e.pointerId) return;
    const { source, x, y } = pending;
    const dx = e.clientX - x,
      dy = e.clientY - y;
    if (!ghosts.length) {
      if (Math.hypot(dx, dy) < 8) return;
      ignoreClick = true;
      if (!select(Number(source.dataset.move))) {
        clear();
        return;
      }
      const board = source.closest<HTMLElement>(".cards")!;
      const origin = board.getBoundingClientRect();
      const pile = source.closest(".column");
      const stack = pile
        ? [...pile.querySelectorAll<HTMLElement>(".paper")]
        : [source];
      const cards = stack
        .slice(stack.indexOf(source))
        .map((node) => ({ node, r: node.getBoundingClientRect() }));
      ghosts = cards.map(({ node, r }) => {
        const ghost = cardCopy(node);
        ghost.style.left = r.left - origin.left + "px";
        ghost.style.top = r.top - origin.top + "px";
        board.append(ghost);
        return ghost;
      });
    }
    const over =
      document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>(".paper[data-move]") ?? null;
    if (over !== target) {
      target?.classList.remove("drop-target");
      target = over;
      if (target !== source && target?.classList.contains("playable"))
        target.classList.add("drop-target");
    }
    for (const ghost of ghosts)
      ghost.style.transform = `translate3d(${dx}px,${dy}px,0)`;
  };
  field.onpointerup = (e) => {
    if (pending?.pointer !== e.pointerId) return;
    const dest =
      document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>(".paper[data-move]") ?? pending.source;
    const active = ghosts.length > 0;
    clear();
    if (active) drop(Number(dest.dataset.move));
  };
  field.onpointercancel = cancel;
  field.onlostpointercapture = cancel;
  return cancel;
}
