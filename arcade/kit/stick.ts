/** Relative radial control. The first pointer owns the stick until release. */
export class Stick {
  x = 0;
  y = 0;
  active = false;
  origin = { x: 0, y: 0 };
  private owner = -1;
  private scope = new AbortController();
  constructor(
    canvas: HTMLElement,
    public radius = 55,
    public deadZone = 0.09,
  ) {
    const options = { signal: this.scope.signal };
    canvas.addEventListener(
      "pointerdown",
      (e) => {
        if (this.active) return;
        this.owner = e.pointerId;
        this.active = true;
        this.origin.x = e.clientX;
        this.origin.y = e.clientY;
        canvas.setPointerCapture(e.pointerId);
      },
      options,
    );
    canvas.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerId !== this.owner) return;
        const dx = e.clientX - this.origin.x,
          dy = e.clientY - this.origin.y;
        const mag = Math.hypot(dx, dy);
        const scale =
          Math.max(
            0,
            Math.min(
              1,
              (mag / this.radius - this.deadZone) / (1 - this.deadZone),
            ),
          ) / (mag || 1);
        this.x = dx * scale;
        this.y = dy * scale;
      },
      options,
    );
    const up = (e: PointerEvent) => {
      if (e.pointerId === this.owner) this.reset();
    };
    canvas.addEventListener("pointerup", up, options);
    canvas.addEventListener("lostpointercapture", up, options);
    canvas.addEventListener("pointercancel", up, options);
  }
  reset() {
    this.active = false;
    this.owner = -1;
    this.x = this.y = 0;
  }
  destroy() {
    this.scope.abort();
    this.reset();
  }
}
