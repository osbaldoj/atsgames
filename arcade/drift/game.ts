import { rateButton } from "../kit/rate";
import { WebGLRenderer } from "three";
import { q, svg, type GameContext, type Game } from "../kit/core";
import { Circuit, wrap, clamp } from "./circuit";
import { Drift, rides, tracks, setups, goals } from "./sim";
import { Stage } from "./view";
export async function create(ctx: GameContext): Promise<Game> {
  const { saved, t, audio, input, hud, canvas } = ctx;
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  const unlocked = rides.filter((v) => v.threshold <= (saved.best || 0));
  let track = (saved.track || 0) % tracks.length,
    ride = (saved.ride || 0) % unlocked.length,
    setup = (saved.setup || 0) % setups.length;
  if (ctx.race) {
    track = ctx.race.track;
    ride = ctx.race.vehicle;
    setup = ctx.fixedLevel ?? 0;
  }
  let stage: Stage,
    r: Drift,
    active = false,
    dpr = 1,
    slideCue = 0,
    finish = 0,
    ambience = 0;
  hud.innerHTML = `<div id="drift"><div class="dkScore"></div><div class="dkRead"></div><div class="dkRoute"></div>
 <div class="dkSetup"><h2>Drift King</h2><p>${t("Slide in gold corners. Release to bank.", "Derrapa en las curvas doradas. Suelta para sumar.")}</p>
 <button id="selectTrack"></button><div class="dkGoal"></div><button id="selectCar"></button><button id="selectTune"></button><button id="launch">${svg("play")}${t("Start", "Empezar")} · 75 s</button>${rateButton(t)}</div>
 <div class="dkButtons" hidden><div><button data-act="left" aria-label="${t("Left", "Izquierda")}">${svg("left")}</button><button data-act="right" aria-label="${t("Right", "Derecha")}">${svg("right")}</button></div><div><button data-act="brake">${t("Brake", "Freno")}</button><button data-act="gas">${t("Gas", "Gas")}</button><button data-act="boost">Drift</button></div></div></div>`;
  const modal = q(".dkSetup"),
    buttons = q(".dkButtons"),
    score = q(".dkScore"),
    read = q(".dkRead"),
    route = q(".dkRoute");
  let dot: SVGCircleElement,
    method = "";
  let banked = 0;
  const goal = () => ctx.dailyTarget ?? goals[track];
  function refresh() {
    if (stage) audio.tone(426, 366, 0.09, 0.1, "triangle");
    stage?.destroy();
    r = new Drift(
      new Circuit(tracks[track]),
      rides[ride].grip * setups[setup].grip,
    );
    stage = new Stage(renderer, r, ride, ctx.reducedMotion);
    stage.resize(dpr);
    route.innerHTML = r.road.map();
    dot = route.querySelector("circle")!;
    q("#selectTrack").textContent =
      (ctx.race ? t("Track ", "Pista ") : "‹ ") +
      (track + 1) +
      " · " +
      tracks[track].name +
      (ctx.race ? "" : " ›");
    q(".dkGoal").textContent =
      t("Target", "Meta") +
      " " +
      goal() +
      "   ·   " +
      t("Best", "Récord") +
      " " +
      (saved["track" + track] || 0);
    q("#selectCar").textContent =
      rides[ride].name +
      (!ctx.race && unlocked.length < rides.length
        ? " · " +
          t("Next", "Siguiente") +
          " " +
          rides[unlocked.length].threshold
        : "");
    q<HTMLButtonElement>("#selectCar").disabled = unlocked.length < 2;
    q("#selectTune").textContent =
      t("Setup", "Ajuste") + " · " + setups[setup].name;
  }
  q("#selectTrack").onclick = () => {
    track = (track + 1) % tracks.length;
    refresh();
  };
  q("#selectCar").onclick = () => {
    ride = (ride + 1) % unlocked.length;
    refresh();
  };
  q("#selectTune").onclick = () => {
    setup = (setup + 1) % setups.length;
    r.grip = rides[ride].grip * setups[setup].grip;
    audio.tone(465, 600, 0.095, 0.12, "triangle");
    q("#selectTune").textContent =
      t("Setup", "Ajuste") + " · " + setups[setup].name;
  };
  q("#launch").onclick = () => {
    audio.noise(0.4, 0.19, 1000);
    if (!ctx.race) ctx.save({ ride, track, setup });
    modal.hidden = true;
    buttons.hidden = false;
    active = true;
    input.edges.clear();
  };
  refresh();
  if (ctx.race)
    for (const button of modal.querySelectorAll<HTMLButtonElement>(
      "button:not(#launch)",
    ))
      button.disabled = true;
  return {
    replay: () => ({
      seed: ctx.seed,
      level: setup,
      race: { track, vehicle: ride },
    }),
    start() {},
    update(dt) {
      if (!active) {
        if (input.tap("left") && !ctx.race) {
          track = wrap(track - 1, tracks.length);
          refresh();
        }
        if (input.tap("right")) q("#selectTrack").click();
        if (input.tap("secondary") || input.tap("gas"))
          q("#selectTune").click();
        if (input.tap("brake")) q("#selectCar").click();
        if (input.tap("ok") || input.tap("boost")) q("#launch").click();
        return;
      }
      if (finish) {
        finish -= dt;
        if (finish <= 0) {
          const key = "track" + track;
          ctx.save({ [key]: Math.max(saved[key] || 0, r.score) });
          ctx.finish(
            r.score,
            tracks[track].name +
              " · " +
              r.clean.toFixed(1) +
              " s " +
              t("drifting", "derrapando"),
            r.score >= goal(),
          );
        }
        return;
      }
      const last = r.crashes,
        bank = r.bank,
        mult = Math.floor(r.combo);
      const steer = clamp(
        (input.axisX || +input.down("right") - +input.down("left")) *
          (ctx.sensitivity || 1),
        -1,
        1,
      );
      r.step(
        {
          steer,
          gas: input.trigger || +input.down("gas"),
          brake: input.brake || +input.down("brake"),
          hand: input.down("boost") || input.down("drift"),
        },
        dt,
      );
      if (r.bank > bank) banked = Math.floor(r.bank) - Math.floor(bank);
      if (r.crashes !== last) {
        audio.noise(0.49, 0.42, 2650, Math.sign(r.offset) * 0.6);
        audio.tone(128, 37, 0.29, 0.25, "triangle");
      }
      if (r.bank !== bank) {
        audio.tone(570, 730, 0.19, 0.12, "triangle");
        audio.tone(806, 1040, 0.22, 0.13, "sine", 0.09);
      }
      if (mult < Math.floor(r.combo))
        audio.tone(390, 390 + mult * 189, 0.17, 0.07, "triangle");
      slideCue -= dt;
      ambience -= dt;
      if (r.drifting && slideCue <= 0) {
        const intensity = Math.min(1, Math.abs(r.slip));
        audio.noise(
          0.42,
          0.11 + intensity * 0.13,
          1450 + intensity * 3200,
          r.slip * 0.52,
        );
        audio.tone(
          740 + intensity * 300,
          830 + intensity * 450,
          0.22,
          0.022 * intensity,
          "triangle",
        );
        slideCue = 0.091;
      }
      if (ambience <= 0) {
        audio.noise(1.55, 0.08, [2200, 510, 1200, 740, 2900][track]);
        ambience = 0.8;
      }
      if (r.time <= 0) {
        finish = 1.15;
        const success = r.score >= goal();
        for (let i = 0; i < 4; i++) {
          const hz = success
            ? [330, 494, 660, 880][i]
            : [294, 247, 196, 131][i];
          audio.tone(hz, hz, 0.42, 0.14, "triangle", i * 0.16);
        }
      }
    },
    draw(dt) {
      stage.draw(dt);
      if (active) audio.engine(finish ? 5 : r.speed);
      if (input.method !== method) {
        method = input.method;
        const pad = method === "pad",
          touch = method === "touch";
        q(".dkSetup p").textContent =
          t("Steer + ", "Gira + ") +
          (pad ? "A" : touch ? "Drift" : t("Space", "Espacio")) +
          t(
            " on gold corners. Release to bank.",
            " en curvas doradas. Suelta para sumar.",
          );
        buttons.querySelectorAll("button").forEach((button, i) => {
          if (i < 2) return;
          button.textContent = (
            touch
              ? [t("Brake", "Freno"), "Gas", "Drift"]
              : pad
                ? ["LT", "RT", "A · Drift"]
                : ["S", "W", t("Space", "Espacio")]
          )[i - 2];
        });
      }
      const target = r.score >= goal() ? "✓" : "/" + goal();
      score.innerHTML = `<b>${r.score}</b> ${target} · ${Math.ceil(r.time)} s<br>${Math.ceil(r.speed * 3.6)} km/h`;
      read.textContent = finish
        ? t("Time", "Tiempo")
        : r.hit
          ? t("Impact", "Choque")
          : r.chain
            ? (r.near ? "×2 · " : r.carving ? "APEX · " : "") +
              "+" +
              Math.floor(r.chain) +
              " ×" +
              r.combo.toFixed(1)
            : r.cash
              ? t("Banked", "Sumado") + " +" + banked
              : r.zone
                ? r.road.turn(r.pos, 13) > 0
                  ? "‹ DRIFT"
                  : "DRIFT ›"
                : "";
      const p = r.road.at(r.pos);
      dot.setAttribute("cx", String(p.x));
      dot.setAttribute("cy", String(p.z));
    },
    pause() {},
    resume() {},
    resize(v) {
      dpr = v;
      stage.resize(v);
    },
    destroy() {
      stage.destroy();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    snapshot: () => ({
      track,
      pos: r.pos,
      active,
      score: r.score,
      slip: r.slip,
      time: r.time,
      hits: r.crashes,
      calls: renderer.info.render.calls,
    }),
  };
}
