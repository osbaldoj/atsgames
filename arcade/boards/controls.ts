export function controls(
  root: HTMLElement,
  action: (id: string) => void,
  move: (i: number, from?: number) => void,
) {
  const abort = new AbortController(),
    options = { signal: abort.signal };
  const cell = (v: EventTarget | null) =>
    (v as HTMLElement | null)?.closest<HTMLElement>(".surface [data-move]");
  let down: { x: number; y: number; i: number; id: number } | undefined,
    suppress = false;
  root.addEventListener(
    "pointerdown",
    (e) => {
      suppress = false;
      const el = cell(e.target);
      if (
        el &&
        e.isPrimary &&
        !e.button &&
        root.querySelector(".match-area:not([inert])")
      ) {
        down = {
          x: e.clientX,
          y: e.clientY,
          i: Number(el.dataset.move),
          id: e.pointerId,
        };
        el.setPointerCapture(e.pointerId);
      }
    },
    options,
  );
  root.addEventListener(
    "pointercancel",
    () => {
      down = undefined;
    },
    options,
  );
  root.addEventListener(
    "pointerup",
    (e) => {
      const a = down;
      if (!a || a.id !== e.pointerId) return;
      down = undefined;
      const dest = cell(document.elementFromPoint(e.clientX, e.clientY));
      if (
        Math.hypot(e.clientX - a.x, e.clientY - a.y) < 9 ||
        !dest ||
        +dest.dataset.move! === a.i
      )
        return;
      suppress = true;
      move(+dest.dataset.move!, a.i);
    },
    options,
  );
  root.addEventListener(
    "click",
    (e) => {
      if (suppress && e.detail) {
        suppress = false;
        return;
      }
      const target = (e.target as Element).closest<HTMLButtonElement>("button");
      if (!target || target.disabled) return;
      if (target.dataset.move !== undefined) {
        move(+target.dataset.move);
        if (!e.detail)
          root
            .querySelector<HTMLElement>(
              '[data-move="' + target.dataset.move + '"]',
            )
            ?.focus({ preventScroll: true });
      } else action(target.dataset.action || target.id);
    },
    options,
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        root.querySelector(".match-area")?.hasAttribute("inert") !== false ||
        document.querySelector("#panel #restart")
      )
        return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        action(e.shiftKey ? "redo" : "undo");
        return;
      }
      const el = cell(e.target);
      if (!e.key.startsWith("Arrow") || (!el && e.target !== document.body))
        return;
      e.preventDefault();
      const all = Array.from(
        root.querySelectorAll<HTMLElement>(".surface [data-move]"),
      );
      let next = el ? null : all[0],
        min = Infinity;
      if (el) {
        const a = el.getBoundingClientRect();
        for (const b of all) {
          const r = b.getBoundingClientRect(),
            x = r.x - a.x,
            y = r.y - a.y;
          const isX = e.key === "ArrowLeft" || e.key === "ArrowRight",
            axis = isX ? x : y;
          if (axis * (["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1) < 1)
            continue;
          const d = Math.abs(axis) + 4 * Math.abs(isX ? y : x);
          if (d < min) {
            min = d;
            next = b;
          }
        }
      }
      next?.focus({ preventScroll: true });
    },
    { ...options, capture: true },
  );
  return () => abort.abort();
}
