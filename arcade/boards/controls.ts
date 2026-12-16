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
  let ghost: SVGElement | undefined;
  function cancel() {
    ghost?.remove();
    ghost = undefined;
    if (down) root.querySelector(".lifting")?.classList.remove("lifting");
    down = undefined;
  }
  if (root.closest(".board-room.chess")) {
    window.addEventListener("blur", cancel, options);
    root.addEventListener("lostpointercapture", cancel, options);
    root.ownerDocument
      .querySelector("#pause")
      ?.addEventListener("click", cancel, options);
    root.addEventListener(
      "pointermove",
      (e) => {
        if (!down || down.id !== e.pointerId || root.inert) return;
        if (!ghost) {
          if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 9) return;
          const cell = root.querySelector<HTMLElement>(
            '.surface:not(.thinking) [data-move="' + down.i + '"]',
          );
          const man = cell?.querySelector<SVGElement>(".man");
          if (
            !man ||
            !cell ||
            cell.closest(".promotion") ||
            cell.closest(".surface")?.getAttribute("data-turn") !==
              (man.classList.contains("ebony") ? "-1" : "1")
          )
            return;
          ghost = man.cloneNode(true) as SVGElement;
          ghost.classList.add("lifted");
          const box = cell.getBoundingClientRect();
          ghost.style.width = ghost.style.height = box.width + "px";
          cell.classList.add("lifting");
          cell.closest(".surface")!.append(ghost);
        }
        ghost.style.transform =
          "translate3d(" +
          e.clientX +
          "px," +
          e.clientY +
          "px,0) translate(-50%,-50%)";
      },
      options,
    );
  }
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
  root.addEventListener("pointercancel", cancel, options);
  root.addEventListener(
    "pointerup",
    (e) => {
      const a = down;
      if (!a || a.id !== e.pointerId) return;
      cancel();
      const dest = cell(document.elementFromPoint(e.clientX, e.clientY));
      if (Math.hypot(e.clientX - a.x, e.clientY - a.y) < 9) return;
      suppress = true;
      if (!dest || +dest.dataset.move! === a.i) return;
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
        root.inert ||
        root.closest("[inert]") ||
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
  return () => {
    cancel();
    abort.abort();
  };
}
