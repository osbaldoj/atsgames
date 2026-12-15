import { type GameContext, type Game } from "../kit/core";
import { Flight, type Signal } from "./sim";
import { briefing, result } from "./hud";
import {
  routes,
  looks,
  outfits,
  selection,
  stars,
  starKey,
  type Route,
} from "./routes";
import { Apiary } from "./art";
import { ensureInteractiveStyle } from "../kit/game-style";
import listing from "./listing.json";
export async function create(ctx: GameContext): Promise<Game> {
  const { canvas, t, input, audio } = ctx,
    c = canvas.getContext("2d")!,
    view = new Apiary(c);
  const { saved } = ctx;
  const bank = saved.honey || 0,
    found = saved.petals || 0,
    options = looks(saved);
  let skin = options.includes(saved.skin) ? saved.skin : options[0];
  const ui = briefing(ctx, choose, equip);
  let run = new Flight(
    ctx.seed,
    signal,
    undefined,
    ctx.variant ? undefined : selection(saved),
  );
  ui.skin(skin, options);
  ui.ready(run.route);
  await ensureInteractiveStyle(
    listing.id,
    ctx.hud.querySelector<HTMLButtonElement>(".bee-skin")!,
  );
  function choose(r?: Route) {
    if (ctx.variant || run.active) return;
    run = new Flight(ctx.seed, signal, undefined, r);
    ctx.save(r ? { flightRoute: r.id, lastFlight: r.id } : { flightRoute: 0 });
    ui.ready(r);
    audio.tone(390, 570);
  }
  function equip(id: number) {
    if (run.active || !options.includes(id)) return;
    skin = id;
    ctx.save({ skin });
    ui.skin(skin, options);
    audio.tone(410, 695);
  }
  function signal(s: Signal) {
    ui.notice(s, run);
    if (s === "shield" || s === "block") {
      audio.tone(830, s === "shield" ? 1370 : 380, 0.26, 0.13, "triangle");
      if (!ctx.reducedMotion) view.burst(run.y, "#68eaff");
    }
    if (s === "petal") {
      ctx.save({ petals: found + run.petals });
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
      if (!ctx.reducedMotion) view.burst(run.y, "#ed4149");
      audio.noise(0.29, 0.33, 740);
      audio.tone(180, 64, 0.31);
    }
  }
  let done = false;
  function end() {
    done = true;
    const r = run.route;
    const values: Record<string, number> = { honey: bank + run.honey };
    if (r) {
      values.flightRoute = r.id;
      values.lastFlight = r.id;
      if (run.won) values[starKey(r)] = Math.max(run.stars, stars(saved, r));
    }
    ctx.save(values);
    const newly = looks(saved).filter((i) => !options.includes(i));
    let details = result(run, saved, t);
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
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (ui.open || !input.playing || pointer !== null) return;
      pointer = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
      held = press = true;
    },
    { signal: scope.signal },
  );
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
    panel(root, kind) {
      const r = run.route;
      if (kind !== "end" || !r) return;
      const next = routes[routes.indexOf(r) + 1];
      const restart = root.querySelector<HTMLButtonElement>("#restart")!;
      restart.textContent = t("Retry route", "Repetir ruta");
      if (!run.won) return;
      const button = document.createElement("button");
      button.className = restart.className;
      restart.classList.remove("primary");
      button.id = "bee-next";
      button.textContent = next
        ? t("Next route", "Siguiente ruta") + " · " + next.id
        : t("Fly endless", "Vuelo infinito");
      button.onclick = () => {
        ctx.save(
          next
            ? { flightRoute: next.id, lastFlight: next.id }
            : { flightRoute: 0 },
        );
        restart.click();
      };
      restart.before(button);
    },
    pause() {
      pointer = null;
      held = press = false;
    },
    resume() {},
    destroy() {
      scope.abort();
    },
    resize(dpr) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    },
    snapshot() {
      return {
        score: run.score,
        route: run.route?.id ?? 0,
        stars: run.stars,
        active: run.active,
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
        if (input.tap("boost") || input.tap("ok")) {
          ui.close();
          input.reset();
        }
        return;
      }
      if (!run.active) {
        if (input.tap("secondary"))
          equip(options[(options.indexOf(skin) + 1) % options.length]);
        if (!ctx.variant) {
          if (input.tap("right")) ui.shift(1);
          if (input.tap("left")) ui.shift(-1);
        }
      }
      const rise = input.tap("boost") || press;
      run.step(held || input.down("boost"), rise);
      press = false;
      if (rise) {
        audio.noise(0.095, 0.11, 1180);
        audio.tone(132, 221, 0.139, 0.08, "triangle");
      }
      view.animate(dt, run.y);

      ui.advance(dt);
      if (!run.life || run.won) {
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
