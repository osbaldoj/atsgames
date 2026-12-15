import type { Tower } from "./board";
import { allowed, type Stage } from "./puzzle";

// Drag and tap share the same rule execution, history and audio. Capture the
// pointer on the stable surface once dragging starts, never on a repainted disc.
export function dragDiscs(
  field: HTMLElement,
  stage: Stage,
  state: () => Tower,
) {
  let drag:
    | { id: number; from: number; x: number; y: number; node: HTMLElement }
    | undefined;
  let over: HTMLElement | undefined,
    moved = false,
    suppress = false;
  const post = (i: number) =>
    field.querySelector<HTMLButtonElement>(`[data-move="${i}"]`)!;
  const hit = (e: PointerEvent) =>
    document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>(".posts [data-move]") ?? undefined;
  function clear() {
    if (drag) {
      drag.node.style.removeProperty("transform");
      drag.node.classList.remove("hn-drag");
      drag.node.closest("button")?.classList.remove("hn-source");
      over?.classList.remove("hn-drop", "hn-no");
    }
    drag = over = undefined;
    moved = false;
  }
  field.addEventListener(
    "click",
    (e) => {
      if (suppress && e.detail) {
        e.stopImmediatePropagation();
        suppress = false;
      }
    },
    true,
  );
  field.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    clear();
    suppress = false;
    const source = hit(e),
      node = source?.querySelector<HTMLElement>(".ring:last-child");
    if (!node || !source) return;
    drag = {
      id: e.pointerId,
      from: Number(source.dataset.move),
      x: e.clientX,
      y: e.clientY,
      node,
    };
  };
  field.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { node, x, y, from } = drag;
    const dx = e.clientX - x,
      dy = e.clientY - y;
    if (!moved) {
      if (Math.hypot(dx, dy) < 8) return;
      moved = suppress = true;
      field.setPointerCapture(e.pointerId);
      node.classList.add("hn-drag");
      post(from).classList.add("hn-source");
    }
    const target = hit(e);
    if (over !== target) {
      over?.classList.remove("hn-drop", "hn-no");
      over = target;
      if (over && over !== post(from))
        over.classList.add(
          allowed(stage.mode, state().pegs, from, Number(over.dataset.move))
            ? "hn-drop"
            : "hn-no",
        );
    }
    node.style.transform = `translate3d(${dx}px,${dy - 12}px,0)`;
  };
  field.onpointerup = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const from = drag.from,
      dest = hit(e),
      active = moved;
    clear();
    if (!active || !dest) return;
    const to = Number(dest.dataset.move);
    if (to === from) return;
    const pick = state().pick;
    if (pick >= 0 && pick !== from) post(pick).click();
    if (state().pick !== from) post(from).click();
    // The player already carried this disc across the board.
    field.classList.add("hn-dropping");
    post(to).click();
    field.classList.remove("hn-dropping");
  };
  field.onpointercancel = (event) => {
    if (event.pointerId === drag?.id) clear();
  };
  field.onlostpointercapture = (event) => {
    // Touch starts with implicit capture on a child. When the surface takes
    // over, that child's loss bubbles here and must not cancel the drag.
    if (event.target === field && event.pointerId === drag?.id) clear();
  };
  return clear;
}
