import { mount } from "../quick/runtime";
import { Defense } from "./rules";
import { draw } from "./view";
import { lunarSky } from "./sky";
import type { GameContext, Game } from "../kit/core";
import type { Pen } from "../quick/art";
import { adaptLegacyPause } from "../kit/pause";
import { navigation } from "./menu";
import { checkpoints } from "./balance";
import { save, load } from "./storage";
export class Play extends Defense {
  private sky?: HTMLCanvasElement;
  private region = -1;
  reduced = false;
  backdrop() {
    if (!this.sky || this.region !== this.sector) {
      this.region = this.sector;
      this.sky = lunarSky(this.region);
    }
    return this.sky;
  }
  paint(c: Pen) {
    draw(c, this, this.backdrop(), this.reduced);
  }
}
async function ensureStyle() {
  const link = document.querySelector<HTMLLinkElement>("#game-css");
  if (!link?.href.includes("/quick-")) return;
  const entries = await (await fetch("/games/bin/entries.json")).json();
  const url = entries["missile-defense.css"];
  if (
    !link.isConnected ||
    typeof url !== "string" ||
    !url.startsWith("/games/bin/")
  )
    return;
  await new Promise<void>((ok, fail) => {
    link.onload = () => ok();
    link.onerror = () => fail(Error("Missile Defense CSS"));
    link.href = url;
  });
}
export async function create(ctx: GameContext): Promise<Game> {
  await ensureStyle();
  const { hud, input, t, canvas, variant } = ctx;
  function session(endless: boolean, restart = false) {
    const g = new Play(ctx.seed, t, "#64eadd");
    g.endless = endless;
    g.reduced = ctx.reducedMotion;
    if (!variant) load(g, restart);
    g.refresh();
    return g;
  }
  const g = session(!variant && !!ctx.saved.survivalMode, ctx.restart);
  const base = mount(ctx, g, () => ctx.saved[g.record] || 0);
  const root = hud.querySelector<HTMLElement>(".quick-play")!;
  root.classList.add("luna");
  const toolbar = document.createElement("button");
  toolbar.id = "lunaOpen";
  toolbar.setAttribute("aria-label", t("Main menu", "Menú principal"));
  root.querySelector("header")!.append(toolbar);
  const status = root.querySelector("b")!;
  const readiness = document.createElement("span");
  readiness.className = "lunaReady";
  readiness.hidden = true;
  readiness.textContent = t("Get ready", "¡Prepárate!");
  root.querySelector(".well")!.append(readiness);
  const ledger = document.createElement("aside");
  ledger.innerHTML = `<div>${t("Cities", "Ciudades")}<strong></strong></div><div>${t("Caught", "Aciertos")}<strong></strong></div><div>${t("Best chain", "Mejor cadena")}<strong></strong></div>`;
  root.append(ledger);
  const [cities, hits, chain] = ledger.querySelectorAll("strong");
  function stats() {
    cities.textContent = g.alive + "/" + g.cities.length;
    hits.textContent = String(g.hits);
    chain.textContent = "×" + g.bestChain;
  }
  const scope = new AbortController(),
    opts = { signal: scope.signal };
  let savedPhase = g.phase,
    savedRound = g.round;
  let clock = 0,
    delay = 0;
  function checkpoint() {
    savedPhase = g.phase;
    savedRound = g.round;
    if (variant) return true;
    if (g.endless && g.started && g.round > (ctx.saved.survivalWave || 0))
      ctx.save({ survivalWave: g.round });
    return save(g);
  }
  function prepare() {
    stats();
    const name = g.endless
      ? t("Survival", "Supervivencia")
      : t("Campaign", "Campaña");
    const caption = "☰  " + name;
    if (toolbar.textContent !== caption) toolbar.textContent = caption;
    root.classList.toggle("endless", g.endless);
    status.setAttribute("aria-label", g.progress);
  }
  canvas.tabIndex = -1;
  const nav = navigation(
    ctx,
    root,
    () => g,
    () => {
      base.pause();
      return checkpoint();
    },
    () => {
      // The shared renderer keeps the same model reference and audio callback.
      const fresh = session(!g.endless);
      fresh.sound = g.sound;
      Object.assign(g, fresh);
      savedPhase = g.phase;
      savedRound = g.round;
      clock = 0;
      ctx.save({ survivalMode: +g.endless });
      prepare();
      base.draw(0);
    },
    () => {
      delay = g.active && !g.transition ? checkpoints.grace : 0;
      canvas.focus({ preventScroll: true });
    },
  );
  toolbar.onclick = () => {
    if (!g.over) nav.home(true);
  };
  for (const button of document.querySelectorAll<HTMLElement>(
    "#tools #audio,#tools #full",
  )) {
    button.addEventListener(
      "click",
      (e) => {
        if (e.detail && input.playing && !root.inert)
          canvas.focus({ preventScroll: true });
      },
      opts,
    );
  }
  window.addEventListener("pagehide", checkpoint, opts);
  canvas.addEventListener(
    "pointerdown",
    () => {
      delay = 0;
    },
    opts,
  );
  return {
    ...base,
    start() {
      prepare();
      base.start();
      nav.start();
    },
    draw(dt) {
      readiness.hidden = delay <= 0 || root.inert;
      base.draw(dt);
    },
    back: nav.back,
    panel: nav.panel,
    recordKey: () => g.record,
    canChallenge: () => !g.endless,
    replay: () => ({ seed: g.seed, level: 1 }),
    suspend() {
      if (!g.over) return false;
      ctx.finish(g.score, g.status, g.won);
      return true;
    },
    pause() {
      base.pause();
      checkpoint();
      if (!ctx.openGameMenu) adaptLegacyPause(hud, nav.panel);
    },
    resume: nav.resume,
    update(dt) {
      if (nav.handle()) return;
      if (
        !g.over &&
        (input.tap("secondary") ||
          (document.activeElement === toolbar &&
            (input.tap("boost") || input.tap("ok"))))
      ) {
        nav.home(true);
        return;
      }
      if (delay > 0) {
        delay -= dt;
        if (!input.held.size && !input.edges.size) return;
        delay = 0;
      }
      if (g.over) {
        base.update(dt);
        return;
      }
      const caught = g.hits,
        alive = g.alive;
      // Quick maps vertical arrow keys to gas/brake. Apply navigation before
      // a simultaneous confirm, in the same order as the controller D-pad.
      if (g.phase === "choice") {
        if (input.tap("gas")) g.key("up");
        if (input.tap("brake")) g.key("down");
      }
      base.update(dt);
      if (g.hits !== caught || alive !== g.alive) stats();
      clock += dt;
      if (
        savedPhase !== g.phase ||
        savedRound !== g.round ||
        (g.started && clock >= checkpoints.interval)
      ) {
        prepare();
        checkpoint();
        clock = 0;
      }
    },
    destroy() {
      checkpoint();
      nav.destroy();
      scope.abort();
      base.destroy();
    },
  };
}
