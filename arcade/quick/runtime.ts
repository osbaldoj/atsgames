import type { Game, GameContext } from "../kit/core";
import { dot, halo, label, tau } from "./art";
import { random, Round, W, H, dirs, type Touch } from "./model";
export function mount(
  ctx: GameContext,
  run: Round,
  bestScore = () => ctx.saved.best || 0,
): Game {
  const { canvas, hud, t, input, audio } = ctx,
    c = canvas.getContext("2d")!;
  const scope = new AbortController(),
    opts = { signal: scope.signal };
  const root = document.createElement("section");
  root.className = "quick-play";
  root.style.setProperty("--ink", run.accent);
  root.innerHTML =
    '<header><div><strong></strong><small></small></div><h2></h2><b></b><p></p></header><div class="well"></div><footer></footer>';
  hud.append(root);
  const title = root.querySelector("h2")!,
    score = root.querySelector("strong")!,
    best = root.querySelector("small")!,
    status = root.querySelector("b")!,
    hint = root.querySelector("p")!,
    well = root.querySelector<HTMLElement>(".well")!,
    bar = root.querySelector("footer")!;
  title.textContent = ctx.listing?.title ?? "";
  const set = (e: HTMLElement, s: string) => {
    if (e.textContent !== s) e.textContent = s;
  };
  const actionLabels: Record<string, string> = {
    left: t("Left", "Izquierda"),
    right: t("Right", "Derecha"),
    up: t("Up", "Arriba"),
    down: t("Down", "Abajo"),
  };
  function refresh() {
    const displayedScore = run.displayedScore;
    set(score, String(displayedScore).padStart(5, "0"));
    set(best, t("Best ", "Récord ") + Math.max(bestScore(), displayedScore));
    set(status, run.status);
    set(hint, run.hint);
    while (bar.childElementCount > run.controls.length)
      bar.lastElementChild?.remove();
    run.controls.forEach(([id, text], i) => {
      let el = bar.children[i] as HTMLButtonElement;
      if (!el) {
        el = document.createElement("button");
        el.onclick = (e) => {
          if (e.detail === 0 && input.playing && !run.over) run.key(id);
        };
        bar.append(el);
      }
      const name = text === "↻" ? t("Cycle", "Cambiar") : actionLabels[id];
      if (name && el.getAttribute("aria-label") !== name)
        el.setAttribute("aria-label", name);
      if (el.dataset.act !== id) el.dataset.act = id;
      set(el, text);
    });
  }
  refresh();
  run.sound = (pitch) =>
    audio.tone(pitch * 0.75, pitch, 0.095, 0.105, "triangle");
  let ox = 0,
    oy = 0,
    scale = 1,
    density = 1;
  const sky = document.createElement("canvas");
  function resize(dpr: number) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    density = dpr;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const rect = well.getBoundingClientRect();
    scale = Math.min(rect.width / W, rect.height / H);
    ox = rect.left + (rect.width - W * scale) / 2;
    oy = rect.top + (rect.height - H * scale) / 2;
    sky.width = canvas.width;
    sky.height = canvas.height;
    const bg = sky.getContext("2d")!,
      rnd = random(404);
    bg.scale(dpr, dpr);
    bg.fillStyle = "#080b13";
    bg.fillRect(0, 0, w, h);
    halo(bg, ox + W * scale * 0.8, oy, h * 0.8, run.accent + "20");
    halo(bg, ox, oy + H * scale, h * 0.8, "#5165cf30");
    for (let i = 0; i < (w * h) / 2400; i++)
      dot(
        bg,
        rnd() * w,
        rnd() * h,
        rnd() + 0.2,
        i % 8 ? "#bfddff44" : "#ffffffad",
      );
    bg.translate(ox, oy);
    bg.scale(scale, scale);
    bg.beginPath();
    bg.roundRect(-2, -2, W + 4, H + 4, 13);
    bg.fillStyle = "#080d1a99";
    bg.fill();
    bg.strokeStyle = run.accent + "66";
    bg.lineWidth = 1;
    bg.stroke();
  }
  const observer = new ResizeObserver(() => resize(density));
  observer.observe(well);
  let pointer = -1,
    sx = 0,
    sy = 0,
    finishIn = 0.55;
  const send = (a: string) => {
    if (!run.over) run.key(a);
  };
  function handle(type: Touch, e: PointerEvent) {
    if (!input.playing || run.over) return;
    const x = (e.clientX - ox) / scale,
      y = (e.clientY - oy) / scale;
    if (type === "start") {
      if (pointer !== -1) return;
      if (e.button === 2) {
        run.pointer("alt", x, y);
        return;
      }
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      sx = x;
      sy = y;
    } else if (pointer !== e.pointerId) {
      if (type === "move" && pointer === -1) run.pointer("hover", x, y);
      return;
    }
    if (run.swipe && (type === "move" || type === "end")) {
      const dx = x - sx,
        dy = y - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) * scale > 22) {
        send(
          Math.abs(dx) > Math.abs(dy)
            ? dx > 0
              ? "right"
              : "left"
            : dy > 0
              ? "down"
              : "up",
        );
        sx = x;
        sy = y;
      }
    }
    run.pointer(type, x, y);
    if (type === "end" || type === "cancel") pointer = -1;
  }
  for (const [event, type] of [
    ["pointerdown", "start"],
    ["pointermove", "move"],
    ["pointerup", "end"],
    ["pointercancel", "cancel"],
    ["lostpointercapture", "cancel"],
  ] as const)
    canvas.addEventListener(event, (e) => handle(type, e), opts);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault(), opts);
  // These games own vertical and horizontal gestures. Ignore the global lane-change recognizer.
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.target === canvas) input.pointers.delete(e.pointerId);
    },
    opts,
  );
  const actions = [...dirs, "boost", "secondary", "ok", "use"];
  function draw() {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(sky, 0, 0);
    c.setTransform(
      density * scale,
      0,
      0,
      density * scale,
      density * ox,
      density * oy,
    );
    c.save();
    c.beginPath();
    c.roundRect(0, 0, W, H, 11);
    c.clip();
    run.paint(c);
    for (const b of run.bursts) {
      c.globalAlpha = Math.max(0, 1 - b.age * 2);
      if (!ctx.reducedMotion)
        for (let j = 0; j < 9; j++) {
          const a = (j * tau) / 9,
            r = 5 + b.age * (45 + j * 6);
          dot(c, b.x + r * Math.cos(a), b.y + r * Math.sin(a), 2, b.color);
        }
      if (b.value)
        label(
          c,
          Math.max(22, Math.min(W - 22, b.x)),
          Math.max(12, b.y - 10 - b.age * 50),
          "+" + b.value,
          15,
        );
    }
    c.restore();
    refresh();
  }
  return {
    start() {
      draw();
    },
    pause() {
      pointer = -1;
      run.pointer("cancel", 0, 0);
    },
    resume() {},
    destroy() {
      observer.disconnect();
      scope.abort();
      sky.width = 0;
      root.remove();
    },
    resize,
    draw,
    update(dt) {
      for (let i = run.bursts.length - 1; i >= 0; i--)
        if ((run.bursts[i].age += dt) > 0.5) run.bursts.splice(i, 1);
      if (run.over) {
        finishIn -= dt;
        if (finishIn <= 0) ctx.finish(run.score, run.status, run.won);
        return;
      }
      for (const action of actions) if (input.tap(action)) send(action);
      if (input.tap("gas")) send("up");
      if (input.tap("brake")) send("down");
      if (run.active) run.time += dt;
      if (!run.over)
        run.step(
          dt,
          +input.down("right") - +input.down("left"),
          +(input.down("down") || input.down("brake")) -
            +(input.down("up") || input.down("gas")),
        );
    },
    snapshot: () => ({
      score: run.score,
      time: run.time,
      active: run.active,
      over: run.over,
      area: [ox, oy, scale],
      ...run.snapshot(),
    }),
  };
}
