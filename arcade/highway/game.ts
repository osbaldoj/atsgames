import { WebGLRenderer } from "three";
import { Race, ready, type Signal } from "./sim";
import { DriveView } from "./render";
import { q, svg, type GameContext, type Game } from "../kit/core";
export async function create(ctx: GameContext): Promise<Game> {
  await ready;
  const { hud, canvas, seed, audio, input, t } = ctx;
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const view = new DriveView(renderer);
  hud.innerHTML = `<div class="drive"><div class="score"><small>${t("SCORE", "PUNTOS")}</small><strong id="score">000000</strong><b id="chain"></b><div id="health"></div></div>
 <div class="speed"><strong id="speed"></strong> km/h <span id="dist"></span></div>
 <div class="notice" aria-live="polite"></div><div id="alert"></div>
 <div class="controls"><div><button data-act="left" aria-label="${t("Left", "Izquierda")}">${svg("left")}</button><button data-act="right" aria-label="${t("Right", "Derecha")}">${svg("right")}</button></div>
 <div><button data-act="brake">${t("Brake", "Freno")}</button><button data-act="boost">${svg("boost")}Nitro<progress max="100"></progress></button></div></div>
 <div class="hint"></div></div>`;
  let msg = 2.9,
    repeat = 0;
  const notice = q(".notice"),
    speed = q("#speed"),
    score = q("#score"),
    health = q("#health"),
    dist = q("#dist"),
    alert = q("#alert"),
    chain = q("#chain"),
    hint = q(".hint");
  const boost = q("[data-act=boost]"),
    bar = q<HTMLProgressElement>("progress");
  const controls = {
    touch: t("Swipe or tap to steer", "Desliza o toca para girar"),
    pad: t("Stick · LT brake · A nitro", "Stick · LT freno · A nitro"),
    keyboard: t(
      "← → steer · S brake · Space nitro",
      "← → girar · S frenar · Espacio nitro",
    ),
  };
  const show = (text: string, time = 1.1) => {
    notice.textContent = text;
    msg = time;
  };
  const emit = (s: Signal) => {
    switch (s) {
      case "coin":
        audio.tone(890, 1510, 0.14);
        break;
      case "near":
        show(t("Close call!", "¡Por poco!") + " ×" + r.chain);
        audio.tone(380, 890, 0.29);
        break;
      case "nitro":
        show("Nitro!");
        audio.tone(93, 632, 0.71, 0.16, "sawtooth");
        break;
      case "siren":
        for (let i = 0; i < 3; i++)
          audio.tone(560, 1010, 0.62, 0.18, "sine", i * 0.52);
        break;
      case "escape":
        show(t("Escaped", "Escapaste") + " +150");
        audio.tone(420, 940);
        break;
      default:
        view.shake = s === "hit" ? 1 : 0.44;
        view.flash = 1;
        audio.tone(112, 26, 0.42, 0.42, "sawtooth");
        if (s === "hit") show(t("Impact", "Choque") + " −1");
    }
  };
  const r = new Race(seed, emit);
  let ended = 0,
    lastArmor = -1;
  return {
    start() {
      hint.textContent =
        controls[input.method as keyof typeof controls] ?? controls.touch;
    },
    update(dt) {
      if (ended) {
        ended -= dt;
        if (ended <= 0)
          ctx.finish(
            r.score,
            `${Math.floor(r.distance)} m · ${r.near} ${t("near misses", "roces")} · ${r.coins} ${t("coins", "monedas")}`,
          );
        return;
      }
      repeat -= dt;
      const press = Number(input.tap("right")) - Number(input.tap("left"));
      const held = Number(input.down("right")) - Number(input.down("left"));
      const move = press || (repeat <= 0 ? held : 0);
      if (move) repeat = 0.42;
      r.step({
        move,
        brake: input.brake || +input.down("brake"),
        boost: input.tap("boost"),
        gas: input.trigger || +input.down("gas"),
      });
      if (r.armor <= 0) {
        ended = 0.45;
        ctx.save({ coins: (ctx.saved.coins || 0) + r.coins });
      }
      msg -= dt;
      if (msg <= 0) notice.textContent = "";
    },
    draw(dt) {
      view.draw(r, dt);
      audio.engine(r.speed);
      speed.textContent = String(Math.round(r.speed * 3.6));
      score.textContent = String(r.score).padStart(6, "0");
      chain.textContent = r.chain > 1 ? " ×" + r.chain : "";
      dist.textContent = Math.floor(r.distance) + " m · " + r.coins + " ◆";
      speed.classList.toggle("redline", r.boost > 0);
      if (lastArmor !== r.armor) {
        health.innerHTML = [1, 2, 3]
          .map((i) => `<i class="${i <= r.armor ? "ok" : ""}"></i>`)
          .join("");
        lastArmor = r.armor;
      }
      const pursuing = r.actors.find(
        (a) =>
          a.kind === "cop" && !a.hit && a.body.translation().y < r.distance,
      );
      hud.classList.toggle("chase", Boolean(r.warning || pursuing));
      alert.textContent =
        r.warning || pursuing
          ? t("Patrol", "Patrulla") +
            " · " +
            [t("left", "izq."), t("center", "centro"), t("right", "der.")][
              (pursuing?.lane ?? r.copLane) + 1
            ] +
            " !"
          : "";
      bar.value = r.charge;
      boost.classList.toggle("charged", r.charge >= 50);
      hud.classList.toggle("impact", view.shake > 0.55);
      hud.classList.toggle("turbo", r.boost > 0);
      hint.textContent =
        r.time < 3
          ? (controls[input.method as keyof typeof controls] ?? controls.touch)
          : "";
    },
    resize(dpr) {
      view.resize(dpr);
    },
    pause() {
      repeat = 0;
    },
    resume() {},
    destroy() {
      r.destroy();
      view.destroy();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    snapshot: () => ({
      x: r.x,
      speed: r.speed,
      armor: r.armor,
      score: r.score,
      charge: r.charge,
      calls: renderer.info.render.calls,
      geometries: renderer.info.memory.geometries,
    }),
  };
}
