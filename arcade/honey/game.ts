import { isReaction } from "./feedback";
import { loadArtwork } from "./media";
import { type GameContext, type Game } from "../kit/core";
import { type Signal } from "./sim";
import { briefing, result } from "./hud";
import {
  flightRules,
  looks,
  outfits,
  selection,
  stars,
  starKey,
  type Route,
} from "./routes";
import { Apiary } from "./art";
import { ensureInteractiveStyle } from "../kit/game-style";
import { hangar } from "./storage";
import { flightPanel } from "./panel";
import { adaptLegacyPause, clearChallengeRoute } from "../kit/pause";
import listing from "./listing.json";
export async function create(ctx: GameContext): Promise<Game> {
  const { canvas, t, input, audio } = ctx,
    c = canvas.getContext("2d")!,
    view = new Apiary(c, ctx.reducedMotion);
  const { saved } = ctx;
  const options = looks(saved),
    flights = hangar(ctx, signal);
  let skin = options.includes(saved.skin) ? saved.skin : options[0];
  let run = flights.restore(ctx.variant ? undefined : selection(saved));
  let atMenu = true,
    delay = 0,
    done = false,
    discarded = false;
  const ui = briefing(ctx, choose, equip, flights.saved, takeoff, leave);
  ui.skin(skin, options);
  ui.ready(run);
  // This container is interactive only in the current stylesheet. A prior
  // catalog already has button styles, so testing a button is insufficient.
  await Promise.all([
    loadArtwork(),
    ensureInteractiveStyle(
      listing.id,
      ctx.hud.querySelector<HTMLElement>(".bee-launch-action")!,
    ),
  ]);
  function leave() {
    if (ctx.openGameMenu) ctx.openGameMenu();
    else {
      clearChallengeRoute();
      location.reload();
    }
  }
  function checkpoint() {
    if (!done && !discarded) flights.save(run);
  }
  function home() {
    if (done) {
      leave();
      return;
    }
    checkpoint();
    atMenu = true;
    view.reset();
    delay = 0;
    ui.ready(run);
    input.reset();
  }
  function takeoff() {
    if (!atMenu || !input.playing || ui.open) return;
    atMenu = false;
    ui.fly();
    if (run.active) delay = flightRules.recoveryTime;
    else press = true;
    audio.tone(440, 660, 0.11, 0.05);
  }
  function choose(r?: Route) {
    if (ctx.variant || !atMenu) return;
    checkpoint();
    run = flights.restore(r);
    view.reset();
    ctx.save(r ? { flightRoute: r.id, lastFlight: r.id } : { flightRoute: 0 });
    ui.ready(run);
    audio.tone(390, 570);
  }
  function equip(id: number) {
    if (!atMenu || !options.includes(id)) return;
    skin = id;
    ctx.save({ skin });
    ui.skin(skin, options);
    audio.tone(410, 695);
  }
  const panel = flightPanel(
    ctx,
    () => run,
    home,
    () => {
      discarded = true;
      flights.clear(run.route);
    },
  );
  function signal(s: Signal) {
    if (!isReaction(s) || view.feedback.show(s, run)) ui.notice(s, run);
    if (s === "shield" || s === "block") {
      audio.tone(830, s === "shield" ? 1370 : 380, 0.26, 0.13, "triangle");
      if (s === "block") audio.tone(1100, 660, 0.16, 0.085, "sine", 0.085);
    }
    if (s === "light") {
      audio.tone(880, 1175, 0.13, 0.095, "sine");
      audio.tone(1175, 1760, 0.25, 0.07, "triangle", 0.075);
      if (!ctx.reducedMotion) view.burst(run.y, "#84ffed");
    }
    if (s === "petal") {
      ctx.save({ petals: (saved.petals || 0) + 1 });
      audio.tone(660, 880, 0.21, 0.1, "triangle");
      audio.tone(990, 1320, 0.27, 0.1, "sine", 0.11);
      if (!ctx.reducedMotion) view.burst(run.y, "#d7a9ff");
    }
    if (s === "take") {
      const note = 522 * Math.pow(2, [0, 4, 7, 12, 16][run.chain % 5] / 12);
      audio.tone(note * 0.72, note, 0.16, 0.17);
      audio.tone(note * 1.5, note * 1.97, 0.21, 0.071, "triangle", 0.035);
      audio.noise(0.11, 0.097, 3100);
      if (!ctx.reducedMotion) view.burst(run.y, "#fff780");
    }

    if (s === "power" || s === "secret") {
      for (let i = 0; i < 4; i++)
        audio.tone(
          330 * 1.32 ** i,
          490 * 1.32 ** i,
          0.32,
          0.21,
          "triangle",
          i * 0.07,
        );
      audio.noise(0.43, 0.15, 2200);
      if (!ctx.reducedMotion) view.burst(run.y, "#ffffff");
    }
    if (s === "hit") {
      audio.tone(330, 125, 0.13, 0.15, "triangle", 0.09);
      audio.noise(0.29, 0.33, 740);
      audio.tone(180, 64, 0.31);
    }
  }

  function end() {
    done = true;
    flights.clear(run.route);
    const r = run.route;
    const values: Record<string, number> = {
      honey: (saved.honey || 0) + run.honey,
    };
    if (r) {
      values.flightRoute = r.id;
      values.lastFlight = r.id;
      if (run.won) values[starKey(r)] = Math.max(run.stars, stars(saved, r));
    }
    ctx.save(values);
    const newly = looks(saved).filter((i) => !options.includes(i));
    let details = result(run, saved, t);
    if (run.won) {
      for (let i = 0; i < run.stars; i++)
        audio.tone(
          523 * 1.26 ** i,
          659 * 1.26 ** i,
          0.29,
          0.095,
          "sine",
          i * 0.14,
        );
    }
    if (newly.length)
      details +=
        "<br>" +
        t("New outfit", "Nuevo traje") +
        " · " +
        newly.map((i) => t(...outfits[i].name)).join(", ");
    ctx.finish(run.score, details, run.won);
  }
  let w = 0,
    h = 0,
    press = false,
    held = false,
    pointer: number | null = null,
    clock = 0;
  const scope = new AbortController();
  window.addEventListener("pagehide", checkpoint, { signal: scope.signal });
  ctx.hud.addEventListener(
    "keydown",
    (e) => {
      if (e.target instanceof HTMLButtonElement && e.key === "Enter") {
        e.stopPropagation();
        if (e.repeat) e.preventDefault();
      }
    },
    { signal: scope.signal },
  );
  // A press on Fly has the same duration as a press on the meadow.
  // Continue retains its grace period until the player actively steers.
  const climb = (e: PointerEvent) => {
    if (e.currentTarget !== canvas && run.active) return;
    if (ui.open || !input.playing || pointer !== null) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    held = press = true;
  };
  canvas.addEventListener("pointerdown", climb, { signal: scope.signal });
  ctx.hud
    .querySelector<HTMLButtonElement>("#bee-continue")!
    .addEventListener("pointerdown", climb, { signal: scope.signal });
  for (const name of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    canvas.addEventListener(
      name,
      (e) => {
        if (e.pointerId !== pointer) return;
        pointer = null;
        held = false;
      },
      { signal: scope.signal },
    );
  return {
    start() {},
    canChallenge: () => !run.route,
    recordKey: () => (run.route ? "flightBest" + run.route.id : "best"),
    back: () => ui.close(),
    replay: () => ({ seed: run.startSeed, level: 1 }),
    panel,
    pause() {
      checkpoint();
      if (!ctx.openGameMenu) adaptLegacyPause(ctx.hud, panel);
      pointer = null;
      held = press = false;
    },
    resume() {
      input.reset();
      if (run.active && !atMenu) delay = flightRules.recoveryTime;
    },
    destroy() {
      checkpoint();
      scope.abort();
    },
    resize(dpr) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Resetting canvas dimensions clears its contents, even during pause.
      view.draw(run, w, h, ctx.reducedMotion ? 0 : clock, skin);
    },
    snapshot() {
      return {
        score: run.score,
        route: run.route?.id ?? 0,
        stars: run.stars,
        active: run.active && !atMenu,
        atMenu,
        delay,
        lights: run.lights,
        skin,
        shield: run.shield,
        power: run.power,
        x: run.x,
        y: run.y,
        life: run.life,
        passed: run.passed,
        honey: run.honey,
        petals: run.petals,
      };
    },
    update(dt) {
      clock += dt;
      if (done) return;
      if (ui.open) {
        if (input.tap("left") || input.tap("up")) ui.navigate(-1);
        if (input.tap("right") || input.tap("down")) ui.navigate(1);
        if (input.tap("boost") || input.tap("ok")) {
          ui.confirm();
          input.reset();
        }
        return;
      }
      if (atMenu) {
        if (input.tap("secondary"))
          equip(options[(options.indexOf(skin) + 1) % options.length]);
        if (!ctx.variant) {
          if (input.tap("use")) {
            ctx.hud.querySelector<HTMLButtonElement>(".bee-map")?.click();
            return;
          }
          if (input.tap("right")) ui.shift(1);
          if (input.tap("left")) ui.shift(-1);
        }
      }
      const rise = input.tap("boost") || press;
      if (atMenu) {
        if (!rise) return;
        atMenu = false;
        ui.fly();
      }
      if (delay) {
        delay = rise ? 0 : Math.max(0, delay - dt);
        ui.countdown(delay);
        if (delay) return;
      }
      const gates = run.passed;
      run.step(held || input.down("boost"), rise);
      if (run.passed !== gates) checkpoint();
      press = false;
      if (rise) {
        audio.noise(0.095, 0.11, 1180);
        audio.tone(132, 221, 0.139, 0.08, "triangle");
      }
      view.animate(dt, run.y);

      ui.advance(dt);
      if (!run.life || run.won) {
        // The host stops drawing as soon as finish opens the result panel.
        view.draw(run, w, h, ctx.reducedMotion ? 0 : clock, skin);
        ui.draw(run);
        end();
      }
    },
    draw() {
      view.draw(run, w, h, ctx.reducedMotion ? 0 : clock, skin);
      ui.draw(run);
    },
  };
}
