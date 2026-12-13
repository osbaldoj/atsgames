import { footprints } from "./collision";
declare const __QA__: boolean;
import { cars, available, paintCount, closeCalls } from "./garage";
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
  const view = new DriveView(renderer, ctx.reducedMotion);
  const debug =
    typeof __QA__ !== "undefined" &&
    __QA__ &&
    new URLSearchParams(location.search).has("collisions")
      ? footprints(view.scene)
      : null;
  hud.innerHTML = `<div class="drive"><div class="score"><small>${t("SCORE", "PUNTOS")}</small><strong id="score">000000</strong><b id="chain"></b><div id="health"></div></div>
 <div class="speed"><strong id="speed"></strong> km/h <span id="dist"></span><div class="lanes" role="img"><i></i><i></i><i></i></div></div>
 <div class="notice" aria-live="polite"></div><div id="alert"></div>
 <div class="controls"><div><button data-act="left" aria-label="${t("Left", "Izquierda")}">${svg("left")}</button><button data-act="right" aria-label="${t("Right", "Derecha")}">${svg("right")}</button></div>
 <div><button data-act="brake">${t("Brake", "Freno")}</button><button data-act="boost">${svg("boost")}Nitro<progress max="100"></progress></button></div></div>
 <div class="hint"></div>
 <button id="garage" aria-label="${t("Garage", "Taller")}"><svg viewBox="0 0 24 24"><path d="M2 11L5 5H19L22 11V18H2ZM3 11H21M6 14H8M16 14H18M5 18V20M19 18V20"/></svg><progress id="garageMeter" aria-hidden="true"></progress></button>
 <div id="shop" hidden><strong id="nextCar"></strong><progress id="garageGoal" aria-labelledby="nextCar"></progress><p></p><button id="swap"></button><button id="respray"></button><button id="goDrive">${t("Drive", "Conducir")}</button></div></div>`;
  let msg = 2.9,
    repeat = 0;
  const notice = q(".notice"),
    speed = q("#speed"),
    score = q("#score"),
    health = q("#health"),
    lanes = q(".lanes"),
    dist = q("#dist"),
    alert = q("#alert"),
    chain = q("#chain"),
    hint = q(".hint");
  const boost = q("[data-act=boost]"),
    bar = q<HTMLProgressElement>("[data-act=boost] progress");
  const controls = {
    touch: t(
      "Swipe or tap ← → to switch lanes",
      "Desliza o toca ← → para cambiar de carril",
    ),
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
        audio.tone(890 + (r.coins % 3) * 130, 1510, 0.14);
        audio.tone(1350, 1840, 0.21, 0.06, "triangle", 0.06);
        break;
      case "near":
        if (
          r.near === closeCalls.target &&
          (ctx.saved.closeCalls || 0) < closeCalls.target
        ) {
          ctx.save({ closeCalls: r.near });
          earned.push(t("Neon paint", "Pintura neón"));
          show(t("Neon paint unlocked!", "¡Pintura neón disponible!"), 1.6);
          garage.classList.add("unlocked");
          audio.tone(880, 1320, 0.4, 0.11, "sine", 0.15);
        } else show(t("Close call!", "¡Por poco!") + " ×" + r.chain);
        audio.noise(0.29, 0.22, 1800, r.x / 5);
        audio.tone(380, 890, 0.29);
        break;
      case "nitro":
        show("Nitro!");
        audio.noise(0.89, 0.24, 990);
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
        view.shake = ctx.reducedMotion ? 0 : s === "hit" ? 1 : 0.44;
        view.flash = 1;
        audio.noise(0.53, 0.35, 720);
        audio.noise(0.23, 0.18, 3500, -0.4);
        audio.tone(112, 26, 0.42, 0.42, "sawtooth");
        if (s === "hit") show(t("Impact", "Choque") + " −1");
    }
  };
  const r = new Race(seed, emit);
  const shop = q("#shop"),
    garage = q("#garage");
  const meter = q<HTMLProgressElement>("#garageMeter");
  const goal = q<HTMLProgressElement>("#garageGoal");
  const standard = !!ctx.variant;
  let lineup = available(ctx.saved.distance || 0);
  let lastBest = -1;
  const earned: string[] = [];
  function unlockProgress(force = false) {
    const best = Math.max(ctx.saved.distance || 0, Math.floor(r.distance));
    if (!force && best === lastBest) return;
    lastBest = best;
    if (cars[lineup.length]?.record <= best) {
      const next = available(best);
      for (const unlocked of next.slice(lineup.length))
        earned.push(unlocked.name);
      lineup = next;
      checkpoint();
      show(
        t("Unlocked", "Disponible") + " · " + earned[earned.length - 1],
        2.1,
      );
      audio.tone(392, 601, 0.23, 0.13, "triangle");
      audio.tone(660, 886, 0.37, 0.14, "triangle", 0.11);
      garage.classList.add("unlocked");
    }
    const target = cars[lineup.length];
    for (const bar of [meter, goal]) {
      bar.hidden = !target;
      if (target) {
        bar.max = target.record;
        bar.value = best;
      }
    }
    if (!shop.hidden || force) {
      q("#nextCar").textContent = target
        ? target.name + " · " + t("Unlock at ", "Meta ") + target.record + " m"
        : t("All cars unlocked", "Todos los autos disponibles");
      q("#shop p").textContent =
        t("Best", "Récord") +
        " " +
        best +
        " m" +
        (target
          ? " · " + (target.record - best) + t(" m to go", " m restantes")
          : "");
      q<HTMLButtonElement>("#swap").disabled = standard || lineup.length === 1;
      q("#swap").textContent = standard
        ? r.model.name + t(" · Challenge", " · Reto")
        : lineup.length > 1
          ? "‹  " + r.model.name + "  ›"
          : r.model.name;
    }
  }
  const choices = () => paintCount(ctx.saved.closeCalls || 0);
  const startCoins = ctx.saved.coins || 0;
  let car = standard ? 0 : (ctx.saved.car || 0) % lineup.length,
    paint = (ctx.saved.paint || 0) % choices();
  let usedUpgrade = false;
  function updateCar() {
    view.customize(paint, car);
    r.model = lineup[car];
    q("#respray").textContent =
      t("Paint", "Pintura") +
      " · " +
      (paint + 1) +
      "/" +
      choices() +
      ((ctx.saved.closeCalls || 0) < closeCalls.target
        ? " · " + t("Near", "Roces") + " " + r.near + "/" + closeCalls.target
        : "");
    unlockProgress(true);
  }
  updateCar();
  garage.onclick = () => {
    shop.hidden = !shop.hidden;
    if (shop.hidden) ctx.save(standard ? { paint } : { car, paint });
    else {
      garage.classList.remove("unlocked");
      updateCar();
    }
  };
  q("#goDrive").onclick = () => garage.click();
  q("#swap").onclick = () => {
    car = (car + 1) % lineup.length;
    updateCar();
  };
  q("#respray").onclick = () => {
    paint = (paint + 1) % choices();
    updateCar();
  };
  function checkpoint() {
    ctx.save({
      coins: startCoins + r.coins,
      closeCalls: Math.max(ctx.saved.closeCalls || 0, r.near),
      distance: Math.max(ctx.saved.distance || 0, Math.floor(r.distance)),
      ...(standard ? {} : { car }),
      paint,
    });
  }
  let ended = 0,
    lastLane = NaN,
    lastArmor = -1,
    charged = r.charge >= 50;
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
            `${Math.floor(r.distance)} m · ${r.near} ${t("near misses", "roces")} · ${r.coins} ${t("coins", "monedas")}` +
              (earned.length
                ? "<br>" +
                  t("Unlocked", "Disponibles") +
                  " · " +
                  earned.join(" · ")
                : ""),
          );
        return;
      }
      if (input.tap("ok") || input.tap("secondary")) garage.click();
      if (!shop.hidden) {
        if (input.tap("left")) q("#swap").click();
        if (input.tap("right")) q("#respray").click();
        if (input.tap("boost")) garage.click();
        return;
      }
      repeat -= dt;
      const press = Number(input.tap("right")) - Number(input.tap("left"));
      const held = Number(input.down("right")) - Number(input.down("left"));
      const move = press || (repeat <= 0 ? held : 0);
      if (move && Math.abs(r.lane + move) <= 1)
        audio.noise(0.3, 0.145, 1900, move * 0.52);
      if (move)
        repeat = 0.43 / Math.sqrt(r.model.grip * (ctx.sensitivity || 1));
      if (car !== 0) usedUpgrade = true;
      r.step({
        move,
        brake: input.brake || +input.down("brake"),
        boost: input.tap("boost"),
        gas: input.trigger || +input.down("gas"),
      });
      unlockProgress();
      if (r.distance > (ctx.saved.distance || 0) + 100) checkpoint();
      if (r.armor <= 0) {
        ended = 0.45;
        checkpoint();
        garage.hidden = true;
      }
      msg -= dt;
      if (msg <= 0) notice.textContent = "";
    },
    draw(dt) {
      debug?.draw(r);
      view.draw(r, shop.hidden ? dt : 0);
      audio.engine(shop.hidden ? r.speed : 0);
      speed.textContent = String(Math.round(r.speed * 3.6));
      score.textContent = String(r.score).padStart(6, "0");
      chain.textContent = r.chain > 1 ? " ×" + r.chain : "";
      dist.textContent = Math.floor(r.distance) + " m · " + r.coins + " ◆";
      speed.classList.toggle("redline", r.boost > 0);
      if (lastLane !== r.lane) {
        const labels = [
          t("Left lane", "Carril izquierdo"),
          t("Center lane", "Carril central"),
          t("Right lane", "Carril derecho"),
        ];
        lanes.setAttribute("aria-label", labels[r.lane + 1]);
        Array.from(lanes.children).forEach((bar, index) =>
          bar.classList.toggle("active", index === r.lane + 1),
        );
        lastLane = r.lane;
      }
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
      if (r.charge >= 50 && !charged) {
        audio.tone(440, 660, 0.12, 0.07, "triangle");
        audio.tone(660, 880, 0.15, 0.06, "triangle", 0.08);
        if (msg <= 0) show(t("Nitro ready", "Nitro listo"));
      }
      charged = r.charge >= 50;
      hud.classList.toggle("impact", view.shake > 0.55);
      hud.classList.toggle("turbo", r.boost > 0);
      const tip =
        r.time < 5 && !r.warning && !pursuing
          ? (controls[input.method as keyof typeof controls] ?? controls.touch)
          : "";
      if (hint.textContent !== tip) hint.textContent = tip;
    },
    resize(dpr) {
      view.resize(dpr);
    },
    pause() {
      checkpoint();
      repeat = 0;
    },
    resume() {},
    destroy() {
      if (!garage.hidden) checkpoint();
      r.destroy();
      debug?.destroy();
      view.destroy();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    canChallenge: () => !usedUpgrade,
    snapshot: () => ({
      distance: r.distance,
      car,
      paint,
      lane: r.lane,
      copLane: r.copLane,
      alert: r.warning,
      actors: r.actors.map((a) => ({
        lane: a.lane,
        speed: a.speed,
        kind: a.kind,
        hit: a.hit,
        gap: a.body.translation().y - r.distance,
      })),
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
