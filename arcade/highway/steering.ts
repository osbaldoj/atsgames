import type { GameContext } from "../kit/core";

// A road stroke and a thumb button are mutually exclusive for a given pointer.
// Keep the arcade's key, stick and pedal bindings, but don't let a held thumb repeat.
export function steering(ctx: GameContext, driving: () => boolean) {
  const { canvas, input } = ctx;
  const scope = new AbortController(),
    options = { signal: scope.signal };
  let stroke: { id: number; x: number; y: number } | undefined,
    repeat = 0;
  const reset = () => {
    stroke = undefined;
    repeat = 0;
    input.reset();
  };
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.target !== canvas) return;
      input.pointers.delete(e.pointerId);
      if (!input.playing || !driving() || stroke || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      stroke = { id: e.pointerId, x: e.clientX, y: e.clientY };
    },
    options,
  );
  function drag(e: PointerEvent) {
    if (stroke?.id !== e.pointerId || !input.playing || !driving()) return;
    const x = e.clientX - stroke.x,
      y = e.clientY - stroke.y;
    const threshold = Math.max(10, 14 / (ctx.sensitivity || 1));
    if (Math.max(Math.abs(x), Math.abs(y)) < threshold) return;
    if (Math.abs(x) > Math.abs(y) * 1.15)
      input.edges.add(x > 0 ? "right" : "left");
    stroke = undefined;
  }
  const cancel = (e: PointerEvent) => {
    if (e.pointerId === stroke?.id) stroke = undefined;
  };
  canvas.addEventListener("pointermove", drag, options);
  canvas.addEventListener(
    "pointerup",
    (e) => {
      drag(e);
      cancel(e);
    },
    options,
  );
  canvas.addEventListener("pointercancel", cancel, options);
  canvas.addEventListener("lostpointercapture", cancel, options);
  // Pointer activation of audio/fullscreen must not redirect the next
  // Space press. Keep native keyboard focus for Tab navigation.
  window.addEventListener(
    "click",
    (e) => {
      const tool = document.activeElement;
      if (
        e.detail &&
        driving() &&
        tool instanceof HTMLButtonElement &&
        tool.matches("#tools button") &&
        e.composedPath().includes(tool)
      )
        tool.blur();
    },
    options,
  );
  window.addEventListener("resize", reset, options);
  return {
    reset,
    destroy: () => scope.abort(),
    move(dt: number, grip: number) {
      repeat -= dt;
      const press = Number(input.tap("right")) - Number(input.tap("left"));
      let held = 0;
      if (!press && repeat <= 0) {
        for (const [id, action] of input.held)
          if (!id.startsWith("touch:"))
            held += Number(action === "right") - Number(action === "left");
      }
      const step = press || Math.sign(held);
      if (step) repeat = 0.43 / Math.sqrt(grip * (ctx.sensitivity || 1));
      return step;
    },
  };
}
