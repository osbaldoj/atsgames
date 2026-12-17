// Device capabilities and the latest real interaction are local presentation
// hints. They never disable a modality or become part of the player profile.
export function touchFirst() {
  return (
    matchMedia("(pointer: coarse)").matches ||
    (navigator.maxTouchPoints > 0 &&
      !matchMedia("(hover: hover) and (pointer: fine)").matches)
  );
}
export function prefersTouch() {
  const last = document.documentElement.dataset.input;
  return last ? last === "touch" : touchFirst();
}
function noteInput(next: string) {
  const root = document.documentElement;
  if (root.dataset.input !== next) root.dataset.input = next;
}
export const mappings: Record<string, string> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  KeyS: "brake",
  ArrowDown: "brake",
  KeyW: "gas",
  ArrowUp: "gas",
  Space: "boost",
  Enter: "ok",
  Escape: "pause",
  KeyP: "pause",
  KeyX: "secondary",
  ShiftLeft: "drift",
  ShiftRight: "drift",
  KeyE: "use",
};
// Some embedded keyboards only supply key. Keep physical bindings when
// available and use the same identifier on release to avoid stuck controls.
function keyCode(e: KeyboardEvent) {
  if (e.code && e.code !== "Unidentified") return e.code;
  if (e.key === " " || e.key === "Spacebar") return "Space";
  if (/^[a-z]$/i.test(e.key)) return "Key" + e.key.toUpperCase();
  return e.key;
}
const buttons: Record<number, string> = {
  0: "boost",
  1: "back",
  2: "secondary",
  3: "use",
  6: "brake",
  7: "gas",
  9: "pause",
  12: "up",
  13: "down",
  14: "left",
  15: "right",
};
export class Input {
  scope = new AbortController();
  suppressed = new Set<string>();
  held = new Map<string, string>();
  edges = new Set<string>();
  pointers = new Map<number, { x: number; y: number }>();
  axisX = 0;
  axisY = 0;
  trigger = 0;
  brake = 0;
  deadzone = 0.42;
  sensitivity = 1;
  method = touchFirst() ? "touch" : "keyboard";
  playing = false;
  interactedAt = -Infinity;
  change = (source: string, name: string, down: boolean) => {
    if (!down) this.suppressed.delete(source);
    if (down && !this.suppressed.has(source)) {
      if (!this.held.has(source)) {
        this.method = source.split(":")[0];
        if (this.method !== "touch") noteInput(this.method);
        this.interactedAt = performance.now();
        this.held.set(source, name);
        this.edges.add(name);
      }
    } else this.held.delete(source);
  };
  constructor() {
    const opts = { signal: this.scope.signal };
    window.addEventListener(
      "keydown",
      (e) => {
        const code = keyCode(e);
        if (!e.repeat) noteInput("keyboard");
        if (
          e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,select,[contenteditable],dialog")
        )
          return;
        // Let board forms and native button controls handle typing and keyboard activation.
        if (
          e.target instanceof HTMLElement &&
          e.target.closest(".board-room button, #tools button, [data-rate-game]") &&
          ["Enter", "Space"].includes(code)
        )
          return;
        const name = Object.hasOwn(mappings, code) ? mappings[code] : undefined;
        if (!name) return;
        if (!this.playing && name !== "pause") return;
        e.preventDefault();
        if (!e.repeat) this.change("keyboard:" + code, name, true);
      },
      opts,
    );
    window.addEventListener(
      "keyup",
      (e) => this.held.delete("keyboard:" + keyCode(e)),
      opts,
    );
    window.addEventListener(
      "pointerdown",
      (e) => {
        const direct = e.pointerType === "touch" || e.pointerType === "pen";
        noteInput(direct ? "touch" : "mouse");
        if (direct) this.method = "touch";
        else if (!this.playing) this.method = "keyboard";
        if (!this.playing) return;
        this.interactedAt = performance.now();
        const el = e.target as HTMLElement;
        const act = el.closest<HTMLElement>("[data-act]")?.dataset.act;
        if (act) {
          this.change("touch:" + e.pointerId, act, true);
          el.setPointerCapture(e.pointerId);
        } else if (el.tagName === "CANVAS") {
          this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          this.method = "touch";
        }
      },
      opts,
    );
    const up = (e: PointerEvent) => {
      this.held.delete("touch:" + e.pointerId);
      this.pointers.delete(e.pointerId);
    };
    window.addEventListener("pointerup", up, opts);
    window.addEventListener("pointercancel", up, opts);
    window.addEventListener("lostpointercapture", up, opts);
    const hover = matchMedia("(any-hover:hover) and (any-pointer:fine)");
    window.addEventListener(
      "pointermove",
      (e) => {
        if (!this.playing && e.pointerType === "mouse" && hover.matches)
          noteInput("mouse");
        const start = this.pointers.get(e.pointerId);
        if (!start) return;
        const dx = e.clientX - start.x;
        if (
          Math.abs(dx) > Math.min(48, innerWidth * 0.09) / this.sensitivity &&
          Math.abs(dx) > Math.abs(e.clientY - start.y)
        ) {
          this.edges.add(dx > 0 ? "right" : "left");
          start.x = e.clientX;
          start.y = e.clientY;
        }
      },
      opts,
    );
  }
  poll() {
    this.axisX = this.axisY = this.trigger = this.brake = 0;
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad || pad.mapping !== "standard") continue;
      const x = pad.axes[0],
        y = pad.axes[1];
      if (Math.abs(x) > 0.12 || Math.abs(y) > 0.12) {
        if (this.method !== "pad") noteInput("pad");
        this.method = "pad";
        this.interactedAt = performance.now();
        this.axisX = x;
        this.axisY = y;
      }
      this.brake = Math.max(this.brake, pad.buttons[6]?.value ?? 0);
      this.trigger = Math.max(this.trigger, pad.buttons[7]?.value ?? 0);
      const prefix = "pad:" + pad.index + ":";
      for (const [i, name] of Object.entries(buttons))
        this.change(prefix + i, name, !!pad.buttons[+i]?.pressed);
      for (const [name, value] of Object.entries({
        left: -x,
        right: x,
        up: -y,
        down: y,
      }))
        this.change(
          prefix + name,
          name,
          value > this.deadzone / this.sensitivity,
        );
    }
  }
  down(action: string) {
    for (const a of this.held.values()) if (a === action) return true;
    return false;
  }
  tap(action: string) {
    return this.edges.delete(action);
  }
  reset() {
    for (const key of this.held.keys())
      if (key.startsWith("pad:")) this.suppressed.add(key);
    this.held.clear();
    this.edges.clear();
    this.pointers.clear();
  }
  destroy() {
    this.scope.abort();
    this.reset();
  }
}
