import { Ride, colors, tricks, places } from "./sim";
import { Street } from "./art";
import { Stick } from "../kit/stick";
import type { GameContext, Game } from "../kit/core";
export async function create(ctx: GameContext): Promise<Game> {
  const { canvas, input, audio, hud, t } = ctx,
    view = new Street(canvas);
  let skin = ctx.saved.skin || 0,
    route = ctx.variant
      ? Math.max(0, ctx.seed - 1) % places.length
      : (ctx.saved.route || 0) % places.length,
    active = false,
    msg = "",
    timer = 0;
  const stick = new Stick(canvas, 48);
  const lang = t("en", "es") === "es" ? 1 : 0;
  const earned = places.reduce(
    (n, _, i) => n + (ctx.saved["goals" + i] || 0),
    0,
  );
  let roll = 0,
    cursor = 0,
    before = "";
  let g = new Ride(route, skin, cue);
  function cue(i: number, n: number) {
    view.event(g, i);
    if (i === 6) {
      audio.noise(0.41, 0.37, 510);
      audio.tone(136, 51, 0.24, 0.16);
    } else if (i === 0 && !n) {
      audio.noise(0.14, 0.29, 1900);
      audio.tone(165, 73, 0.095, 0.2, "triangle");
    } else {
      audio.noise(0.135, 0.14, i === 4 ? 4100 : 1610);
      for (let j = 0; j < (i === 5 || i === 7 ? 3 : 1); j++)
        audio.tone(
          (211 + g.streak * 55) * 1.19 ** j,
          (322 + g.streak * 62) * 1.2 ** j,
          0.146,
          0.096,
          "triangle",
          j * 0.062,
        );
    }

    const multi = i >= 1 && i <= 3 && g.flips >= 2;
    if (multi) audio.tone(790, 1190, 0.27, 0.11, "triangle", 0.16);
    msg =
      (multi ? "×" + g.flips + " " : "") +
      tricks[i][lang] +
      (n ? " +" + n : "");
    timer = 0.78;
  }
  hud.innerHTML =
    '<div id="skate"><div class="sk-goal"></div><div class="sk-stat"></div><div class="sk-message"></div><div class="sk-act"></div><div class="sk-speed"></div><progress class="sk-run" max="1" value="0"></progress></div>';
  const speed = hud.querySelector<HTMLElement>(".sk-speed")!,
    progress = hud.querySelector<HTMLProgressElement>(".sk-run")!,
    goal = hud.querySelector<HTMLElement>(".sk-goal")!,
    panel = hud.querySelector<HTMLElement>(".sk-act")!,
    stat = hud.querySelector<HTMLElement>(".sk-stat")!,
    say = hud.querySelector<HTMLElement>(".sk-message")!;
  function select() {
    g = new Ride(route, skin, cue);
    g.awards = earned;
    progress.setAttribute("aria-label", places[route][lang]);
    panel.innerHTML = `<button id="sk-track">${places[route][lang]} ↻</button><button id="sk-shirt">${t("Look", "Estilo")} ↻</button><button id="sk-start">${t("Ride", "Patina")}</button>`;
    const selector = panel.querySelector<HTMLButtonElement>("#sk-track")!;
    selector.disabled = !!ctx.variant;
    if (ctx.variant) selector.textContent = places[route][lang];
    selector.onclick = () => {
      route = (route + 1) % places.length;
      select();
    };
    panel.querySelector<HTMLButtonElement>("#sk-shirt")!.style.background =
      colors[skin];
    panel.querySelector<HTMLButtonElement>("#sk-shirt")!.onclick = () => {
      skin = (skin + 1) % colors.length;
      select();
    };
    panel.querySelector<HTMLButtonElement>("#sk-start")!.onclick = start;
  }
  function start() {
    active = true;
    ctx.save(ctx.variant ? { skin } : { route, skin });
    msg = t("Jump · Flip in the air", "Salta · Haz trucos en el aire");
    timer = 2.8;
    panel.innerHTML = `<button data-act="secondary">${t("Flip", "Truco")}</button><button data-act="brake">${t("Grind", "Riel")}</button><button data-act="boost">${t("Jump", "Salta")}</button>`;
  }
  return {
    start: select,
    update(dt) {
      timer -= dt;
      if (!active) {
        const direction =
          Number(input.tap("right")) - Number(input.tap("left"));
        if (direction && !ctx.variant) {
          route = (route + direction + places.length) % places.length;
          select();
        }
        if (input.tap("secondary")) {
          skin = (skin + 1) % colors.length;
          select();
        }
        if (input.tap("ok") || input.tap("boost")) start();
        return;
      }
      if (cursor < 3 && g.time > [5.2, 10.4, 15][cursor] && timer <= 0) {
        msg = [
          t("Hold Grind above rails", "Mantén Riel sobre la barra"),
          t("Tap Grind on green", "Toca Riel al ver verde"),
          t(
            "Drag sideways to change speed",
            "Arrastra para cambiar de velocidad",
          ),
        ][cursor++];
        timer = 1.83;
      }
      g.step(
        input.tap("boost"),
        input.down("boost"),
        input.tap("secondary"),
        input.down("brake") || input.down("down") || input.axisY > 0.63,
        stick.active
          ? stick.x
          : input.axisX || +input.down("right") - +input.down("left"),
      );
      if (g.on && g.time > roll) {
        audio.noise(
          g.grind ? 0.164 : 0.21,
          g.grind ? 0.21 : 0.079,
          g.grind ? 3440 : 740,
        );
        if (g.grind) audio.tone(230, 358, 0.062, 0.03, "sawtooth");
        roll = g.time + (g.grind ? 0.12 : 0.21);
      }
      if (g.done) {
        const stars = g.goals.filter(Boolean).length;
        const best = ctx.saved["pts" + route] || 0;
        ctx.save({
          ["pts" + route]: Math.max(best, g.score),
          ["flips" + route]: Math.max(
            g.bestAir,
            ctx.saved["flips" + route] || 0,
          ),
          ["goals" + route]: Math.max(
            ctx.saved["goals" + route] || 0,
            g.won ? stars : 0,
          ),
        });
        ctx.finish(
          g.score,
          places[route][lang] +
            " · " +
            stars +
            "/3" +
            (g.bestAir > 1
              ? " · " + t("Air combo", "Combo aéreo") + " ×" + g.bestAir
              : ""),
          g.won,
        );
      }
    },
    draw() {
      view.draw(g, 1, ctx.reducedMotion);
      if (active) {
        const forecast = g.forecast;
        const flip = panel.querySelector<HTMLButtonElement>(
          '[data-act="secondary"]',
        )!;
        const risky = !!forecast && forecast.seconds + g.cfg.grace < g.cfg.flip;
        const canFlip = !g.on && g.spin <= 0 && !risky;
        flip.classList.toggle("sk-now", canFlip);
        flip.classList.toggle("sk-risk", risky && g.spin <= 0);
        panel
          .querySelector('[data-act="boost"]')
          ?.classList.toggle("sk-now", !!g.approaching?.ready);
        panel
          .querySelector('[data-act="brake"]')
          ?.classList.toggle("sk-now", !!forecast?.ready && !g.grindHeld);
      }
      progress.value = Math.min(1, g.x / g.track.length);
      progress.hidden = !active;
      const state = [
        active,
        Math.floor(g.x),
        Math.floor(g.speed * 3.6),
        g.score,
        g.hearts,
        g.streak,
        g.spin > 0,
        msg,
        timer > 0,
        route,
      ].join("|");
      if (before === state) return;
      before = state;
      speed.textContent = active
        ? Math.round(g.speed * 3.6) +
          " km/h  ·  " +
          Math.max(0, Math.ceil(g.track.length - g.x)) +
          " m"
        : t("Tour", "Gira") + " · " + earned + "/12";

      goal.textContent = g.objectives
        .map(
          (o) =>
            (o.value >= o.target ? "✓ " : active ? o.value + "/" : "") +
            o.target +
            " " +
            o.label[lang],
        )
        .join(" · ");
      stat.textContent = !active
        ? t("Best ", "Récord ") +
          (ctx.saved["pts" + route] || 0) +
          " · " +
          (ctx.saved["goals" + route] || 0) +
          "/3" +
          ((ctx.saved["flips" + route] || 0) >= 2
            ? " · ✦" + ctx.saved["flips" + route]
            : "")
        : g.score + " ×" + Math.max(1, g.streak) + " · " + "♥".repeat(g.hearts);
      say.textContent = active
        ? g.spin > 0
          ? tricks[g.trick][lang]
          : timer > 0
            ? msg
            : ""
        : t(
            "Jump over cones · Hold Grind on rails",
            "Salta conos · Mantén Riel en las barras",
          );
    },
    resize(dpr) {
      view.resize(dpr);
    },
    pause() {
      stick.reset();
    },
    resume() {},
    destroy() {
      stick.destroy();
    },
    replay: () => ({ seed: route + 1, level: 1 }),
    snapshot: () => ({
      x: g.x,
      y: g.y,
      score: g.score,
      life: g.hearts,
      active,
      route,
      skin,
      grind: g.railMeters,
      spin: g.spin,
    }),
  };
}
