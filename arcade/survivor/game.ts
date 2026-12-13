import { Castaway, materials, isles, plans } from "./sim";
import { Tropic } from "./art";
import { Stick } from "../kit/stick";
import type { GameContext, Game } from "../kit/core";
export async function create(ctx: GameContext): Promise<Game> {
  const { t, hud, canvas, input } = ctx;
  const stick = new Stick(canvas),
    view = new Tropic(canvas);
  const es = t("en", "es") === "es" ? 1 : 0;
  function intro() {
    if (input.method === "touch")
      return t("Tap your quest to walk", "Toca tu misión para caminar");
    if (input.method === "pad")
      return t("Use the left stick to walk", "Camina con el stick izquierdo");
    return t("Press X to follow your quest", "Pulsa X para ir a tu misión");
  }
  let speech = "",
    until = (ctx.saved.time || 0) + 4,
    foot = 0,
    sea = 0;
  const g = new Castaway(ctx.saved, (action, n, o) => {
    view.emit(action, n, o, g.time);
    const sound = ctx.audio;
    const cue = {
      miss: t("It slipped away", "Se escapó"),
      rest: t("Refreshed", "Energía al máximo"),
      build: t("Built!", "¡Listo!"),
      gather: n === 5 ? t("Secret cache", "Tesoro oculto") : materials[n]?.[es],
      cast: t("Watch the float", "Mira la boya"),
      bite: t("Bite!", "¡Picó!"),
    };
    speech = cue[action as keyof typeof cue] || "";
    until = g.time + 1.05;
    if (action === "miss") sound.tone(330, 120, 0.34, 0.12);
    else if (action === "gather") {
      sound.noise(0.17, 0.38, n === 0 ? 630 : 3100);
      sound.tone(113 + n * 106, 280 + n * 152, 0.22, 0.14, "triangle");
    } else if (action === "cast") sound.noise(0.44, 0.19, 1800);
    else
      for (let i = 0; i < (action === "build" ? 4 : 2); i++)
        sound.tone(
          391 * 1.258 ** i,
          420 * 1.258 ** i,
          0.21,
          0.12,
          "sine",
          i * 0.095,
        );

    if (action === "build" || action === "gather" || action === "rest")
      ctx.save(g.save());
  });
  hud.innerHTML =
    '<div id="castaway"><div class="cs-status"></div><div class="cs-say"></div><div class="cs-bag"></div><button class="cs-task" data-act="secondary"></button><button id="cs-use" data-act="use"></button></div>';
  const say = hud.querySelector<HTMLElement>(".cs-say")!,
    status = hud.querySelector<HTMLElement>(".cs-status")!,
    bag = hud.querySelector<HTMLElement>(".cs-bag")!,
    task = hud.querySelector<HTMLElement>(".cs-task")!,
    use = hud.querySelector<HTMLButtonElement>("#cs-use")!;
  say.setAttribute("role", "status");
  const stockLabels = materials.map(([en, spanish]) => t(en, spanish));
  const inventory = stockLabels.map((label) => {
    const el = document.createElement("span");
    el.textContent = label;
    bag.append(el);
    return el;
  });
  let lastStock = "",
    lastStage = -1;
  return {
    start() {},
    update() {
      const x = stick.active
        ? stick.x
        : input.axisX || +input.down("right") - +input.down("left");
      const z = stick.active
        ? stick.y
        : input.axisY || +input.down("brake") - +input.down("gas");
      g.step(x, z);
      if (g.time > sea) {
        ctx.audio.noise(1.44, 0.062, 780);
        sea = g.time + 3.7;
      }
      if (foot < g.walk) {
        ctx.audio.noise(0.079, 0.051, 930);
        foot = g.walk + 3.12;
      }
      if (input.tap("secondary")) {
        g.guide();
        ctx.audio.tone(444, 710, 0.12, 0.065);
      }
      if (g.destination) {
        speech =
          t("Heading to ", "Rumbo a ") + isles[g.destination.region].name[es];
        until = g.time + 0.04;
      }
      if (input.tap("use") || input.tap("boost") || input.tap("ok")) g.act();
      if (g.complete && g.busy <= 0) {
        ctx.save({ ...new Castaway().save(), runs: g.runs + 1 });
        ctx.finish(
          g.score,
          t("Rescued!", "¡A salvo!") +
            " · " +
            g.discoveries +
            "/3 " +
            t("caches", "tesoros") +
            " · " +
            g.perfect +
            " " +
            t("perfect catches", "pescas perfectas"),
          true,
        );
      }
    },
    draw() {
      view.paint(g, ctx.reducedMotion);
      const message = until > g.time ? speech || intro() : "";
      if (say.textContent !== message) say.textContent = message;
      if (!g.current) return;
      const o = g.nearby;
      status.textContent =
        "♥ " + Math.ceil(g.stamina) + " · ◆ " + g.discoveries + "/3";
      const key = g.stock.join(",");
      if (lastStock !== key || lastStage !== g.stage) {
        lastStock = key;
        lastStage = g.stage;
        inventory.forEach((el, i) => {
          const count = g.stock[i];
          const need = g.current.need[i] || 0;
          el.hidden = !count && !need;
          el.className = need && count >= need ? "cs-ready" : "";
          el.textContent =
            stockLabels[i] +
            " " +
            count +
            (need ? "/" + need : "") +
            (need && count >= need ? " ✓" : "");
        });
        task.textContent =
          "➜ " +
          (g.stage + 1) +
          "/" +
          plans.length +
          " " +
          g.current.name[es] +
          " · " +
          (g.missing < 0 ? t("Ready!", "¡Listo!") : stockLabels[g.missing]);
      }
      use.classList.toggle("cs-bite", g.bite && !!g.focus);
      use.textContent = g.focus
        ? g.sweet
          ? t("Perfect!", "¡Perfecto!")
          : g.bite
            ? t("Reel!", "¡Saca!")
            : t("Wait…", "Espera…")
        : o
          ? [
              t("Chop palm", "Talar palmera"),
              t("Mine stone", "Extraer roca"),
              t("Mine jade", "Extraer jade"),
              t("Fish", "Pescar"),
              g.current.name[es],
              t("Dig for treasure", "Buscar tesoro"),
            ][o.kind]
          : g.rest
            ? t("Rest", "Descansar")
            : t("Guide me", "Guíame");
    },
    resize(dpr) {
      view.resize(dpr);
    },
    pause() {
      stick.reset();
      if (!g.complete) ctx.save(g.save());
    },
    resume() {},
    destroy() {
      view.destroy();
      stick.destroy();
    },
    snapshot: () => g.save(),
  };
}
