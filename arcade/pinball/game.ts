import type { Game, GameContext } from "../kit/core";
import { Play } from "./rules";
import { table, colors, sides } from "./table";
import { paint, playfield } from "./view";
import { checkpoints, eclipse } from "./table";
import { adaptLegacyPause } from "../kit/pause";
import { load, checkpoint } from "./storage";
import { navigation } from "./menu";
export { Play };

// Previously installed copies may still point at the common Quick Play stylesheet.
async function ensureStyle() {
  const link = document.querySelector<HTMLLinkElement>("#game-css");
  if (!link?.href.includes("/quick-")) return;
  const entries = await (await fetch("/games/bin/entries.json")).json();
  const url = entries["pinball.css"];
  if (
    !link.isConnected ||
    typeof url !== "string" ||
    !url.startsWith("/games/bin/")
  )
    return;
  await new Promise<void>((resolve, reject) => {
    link.onload = () => resolve();
    link.onerror = () => reject(Error("Pinball CSS"));
    link.href = url;
  });
}
export async function create(ctx: GameContext): Promise<Game> {
  await ensureStyle();
  const { canvas, hud, input, t, audio } = ctx;
  function createRun(rush: boolean, restart = false) {
    const g = new Play(ctx.seed, t, colors.mint);
    g.rush = rush;
    if (!ctx.variant) load(g, restart);
    g.sound = (hz) => audio.tone(hz * 0.7, hz, 0.11, 0.096, "triangle");
    return g;
  }
  let run = createRun(!ctx.variant && !!ctx.saved.eclipseMode, !!ctx.restart);
  let delay = 0,
    elapsed = 0;
  const save = () => !!ctx.variant || checkpoint(run);
  const root = document.createElement("section");
  root.className = "quick-play nova";
  root.innerHTML = `<header>
 <div class="nova-score"><strong></strong><small></small></div>
 <div class="nova-line"><button id="novaOpen"></button><b></b></div>
 <div class="nova-mission"><div role="status"></div><p></p></div>
 </header><div class="well"></div>
 <footer><button data-act="left" aria-label="${t("Left flipper", "Paleta izquierda")}">↖</button>
 <button data-act="boost"></button><button data-act="right" aria-label="${t("Right flipper", "Paleta derecha")}">↗</button></footer>`;
  root.style.setProperty("--ink", run.accent);
  hud.append(root);
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const well = find(".well"),
    score = find("strong"),
    best = find("small"),
    open = find("#novaOpen"),
    lives = find("b"),
    goal = find("[role=status]"),
    guide = find("p"),
    center = find('[data-act="boost"]');
  const buttons = sides.map((side) => find('[data-act="' + side + '"]'));
  const scope = new AbortController(),
    opts = { signal: scope.signal };
  canvas.tabIndex = -1;
  // Pointer activation of the toolbar must not capture the next Space press.
  // A keyboard user who tabs to the same button keeps native activation.
  for (const tool of document.querySelectorAll<HTMLElement>(
    "#tools #audio,#tools #full",
  )) {
    tool.addEventListener(
      "click",
      (e) => {
        if (e.detail && input.playing && !root.inert)
          canvas.focus({ preventScroll: true });
      },
      opts,
    );
  }
  const ctx2 = canvas.getContext("2d")!,
    base = document.createElement("canvas");
  const set = (e: HTMLElement, s: string) => {
    if (e.textContent !== s) e.textContent = s;
  };
  let x = 0,
    y = 0,
    scale = 1,
    density = 1,
    finishIn = 0.7;
  function resize(dpr: number) {
    density = dpr;
    const rect = well.getBoundingClientRect();
    const width = Math.round(canvas.clientWidth * dpr),
      height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    scale = Math.min(rect.width / table.width, rect.height / table.height);
    x = rect.left + (rect.width - table.width * scale) / 2;
    y = rect.top + (rect.height - table.height * scale) / 2;
    const ratio = Math.min(3, Math.max(1, scale * dpr));
    base.width = Math.round(table.width * ratio);
    base.height = Math.round(table.height * ratio);
    const c = base.getContext("2d")!;
    c.scale(base.width / table.width, base.height / table.height);
    playfield(c, run.rush);
    draw();
  }
  const observer = new ResizeObserver(() => resize(density));
  observer.observe(well);
  const nav = navigation(
    ctx,
    root,
    () => run,
    () => {
      run.cancel();
      return save();
    },
    () => {
      run = createRun(!run.rush);
      elapsed = 0;
      ctx.save({ eclipseMode: +run.rush });
      resize(density);
    },
    () => {
      delay = run.active ? checkpoints.grace : 0;
      canvas.focus({ preventScroll: true });
    },
  );
  open.setAttribute("aria-label", t("Main menu", "Menú principal"));
  open.onclick = () => {
    if (!run.over) nav.home(true);
  };
  window.addEventListener("pagehide", save, opts);
  function refresh() {
    set(score, String(run.score).padStart(5, "0"));
    set(
      best,
      t("Best ", "Récord ") + Math.max(run.score, ctx.saved[run.record] || 0),
    );
    set(open, "☰  " + (run.rush ? "ECLIPSE" : "SUPERNOVA"));

    set(
      lives,
      (run.rush
        ? Math.ceil(run.remaining) + " s  ·  ★ " + run.stars
        : "● ".repeat(run.balls)) +
        "  ×" +
        run.mult,
    );
    lives.classList.toggle(
      "urgent",
      run.rush && run.remaining <= eclipse.warning,
    );
    set(goal, run.goal);
    set(guide, delay > 0 ? t("Get ready!", "¡Prepárate!") : run.guide);
    set(
      center,
      run.active
        ? run.cooldown > 0
          ? Math.ceil(run.cooldown) + " s"
          : t("Nudge", "Empujón")
        : run.charging
          ? t("Release", "Soltar")
          : t("Launch", "Lanzar"),
    );
    center.classList.toggle("nova-dim", run.active && run.cooldown > 0);
    center.classList.toggle("nova-gold", run.charging && run.precision);
    buttons.forEach((el, i) =>
      el.classList.toggle("nova-pressed", run.bats[i].height > 0.5),
    );
  }
  function draw() {
    ctx2.setTransform(1, 0, 0, 1, 0, 0);
    ctx2.clearRect(0, 0, canvas.width, canvas.height);
    ctx2.setTransform(
      scale * density,
      0,
      0,
      scale * density,
      x * density,
      y * density,
    );
    ctx2.save();
    ctx2.beginPath();
    ctx2.roundRect(0, 0, table.width, table.height, 13);
    ctx2.clip();
    paint(ctx2, run, base, ctx.reducedMotion);
    ctx2.restore();
    refresh();
  }
  // The shell already tracks each pointer independently for data-act buttons.
  // Use the same mechanism for touches on either half of the glass.
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!input.playing || run.over) return;
      canvas.setPointerCapture(e.pointerId);
      const side = e.clientX < x + table.center * scale ? "left" : "right";
      input.change("touch:" + e.pointerId, run.active ? side : "boost", true);
    },
    opts,
  );
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.target === canvas) input.pointers.delete(e.pointerId);
    },
    opts,
  );
  window.addEventListener(
    "pointercancel",
    () => {
      if (run.charging) run.cancel();
    },
    opts,
  );
  root.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((el) => {
    el.addEventListener(
      "click",
      (e) => {
        if (!e.detail && input.playing && !run.over) run.key(el.dataset.act!);
      },
      opts,
    );
  });
  function controls() {
    const tap = input.tap("boost") || input.tap("ok"),
      down = input.down("boost") || input.down("ok");
    const left = input.tap("left"),
      right = input.tap("right");
    if (!run.active) {
      if (tap) run.beginCharge();
      if (run.charging && !down) run.release();
      else if (!run.charging && (left || right)) run.key("boost");
      return;
    }
    if (left) run.key("left");
    if (right) run.key("right");
    run.bats[0].held = input.down("left") || input.brake > 0.5;
    run.bats[1].held = input.down("right") || input.trigger > 0.5;
    if (tap || input.tap("secondary")) run.nudge();
  }
  return {
    start() {
      resize(density);
      nav.start();
      audio.tone(328, 660, 0.23, 0.07, "triangle");
    },
    back: nav.back,
    panel: nav.panel,
    recordKey: () => run.record,
    canChallenge: () => !run.rush,
    replay: () => ({ seed: run.seed, level: 1 }),
    suspend() {
      if (!run.over) return false;
      ctx.finish(run.score, run.status, false);
      return true;
    },
    draw,
    resize,
    update(dt) {
      if (nav.handle()) return;
      if (
        !run.over &&
        document.activeElement === open &&
        (input.tap("ok") || input.tap("boost"))
      ) {
        nav.home(true);
        return;
      }
      if (delay > 0) {
        delay -= dt;
        if (
          !input.edges.size &&
          !input.held.size &&
          input.trigger <= 0.5 &&
          input.brake <= 0.5
        )
          return;
        delay = 0;
      }
      for (let i = run.bursts.length - 1; i >= 0; i--)
        if ((run.bursts[i].age += dt) > 0.5) run.bursts.splice(i, 1);
      if (run.over) {
        finishIn -= dt;
        if (finishIn <= 0) ctx.finish(run.score, run.status, false);
        return;
      }
      const count = run.live.length;
      controls();
      if (run.active) run.time += dt;
      run.step(dt);
      elapsed += dt;
      if (
        run.over ||
        run.live.length !== count ||
        (run.active && elapsed >= checkpoints.interval)
      ) {
        save();
        elapsed = 0;
      }
    },
    pause() {
      run.cancel();
      save();
      if (!ctx.openGameMenu) adaptLegacyPause(hud, nav.panel);
    },
    resume: nav.resume,
    destroy() {
      save();
      nav.destroy();
      observer.disconnect();
      scope.abort();
      base.width = 0;
      root.remove();
    },
    snapshot: () => ({
      score: run.score,
      time: run.time,
      active: run.active,
      over: run.over,
      area: [x, y, scale],
      ...run.snapshot(),
    }),
  };
}
