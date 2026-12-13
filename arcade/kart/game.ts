import { RaceHUD, panel } from "./presentation";
import { Cues } from "./sound";
import { RaceLink } from "./link";
import { WebGLRenderer } from "three";
import { q, svg, type GameContext, type Game } from "../kit/core";
import { clamp, wrap } from "../drift/circuit";
import { Race, driftBurst } from "./sim";
import { pilots, tracks, powers, laps, levels, medals } from "./content";
import { Stage } from "./view";

export async function create(ctx: GameContext): Promise<Game> {
  const { canvas, t, audio, input, saved, hud, room } = ctx;
  const seat = room?.seat ?? 0;
  let link: RaceLink | undefined;
  const cues = new Cues(audio);
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  const unlocked = pilots.filter((v) => v.need <= (saved.races || 0));
  let track = (saved.track || 0) % tracks.length,
    pilot = (saved.pilot || 0) % unlocked.length,
    level = (saved.level || 0) % levels.length;
  let stage: Stage,
    r!: Race,
    dpr = 1,
    active = false,
    finish = 0,
    cup = !!saved.inCup && !!saved.cup && !room && !ctx.race,
    method = "";
  hud.innerHTML = `<div id="kart">${panel}<div class="krMap"></div>
 <div class="krSetup"><h2>Kart Racing</h2>
 <p class="krHint"></p>
 <button id="selectTrack"></button><button id="selectCar"></button><button id="selectDifficulty"></button><button id="selectMode"></button>
 <button id="launch">${svg("play")}${t("Race", "Competir")}</button></div>
 <div class="krButtons" hidden><div><button data-act="left" aria-label="${t("Left", "Izquierda")}">${svg("left")}</button><button data-act="right" aria-label="${t("Right", "Derecha")}">${svg("right")}</button></div>
 <div><button data-act="brake">${t("Brake", "Freno")}</button><button data-act="gas">Gas</button><button data-act="boost">Drift</button></div></div><button class="krItem" data-act="use" hidden></button></div>`;
  const driftControl = q(".krButtons [data-act=boost]");
  const setup = q(".krSetup"),
    buttons = q(".krButtons"),
    presentation = new RaceHUD(t, seat),
    item = q(".krItem"),
    map = q(".krMap");
  let dot: SVGCircleElement,
    bots: SVGCircleElement[] = [];
  function refresh() {
    if (stage) audio.tone(356, 538, 0.1, 0.13, "triangle");
    stage?.destroy();
    r = new Race(track, level, room?.seed ?? ctx.seed, pilot, !!room);
    stage = new Stage(renderer, r, seat, ctx.reducedMotion);
    stage.resize(dpr);
    map.innerHTML = r.road.map();
    dot = map.querySelector("circle")!;
    bots = r.drivers.map((d) => {
      const el = dot.cloneNode() as SVGCircleElement;
      el.setAttribute("fill", room && d.id < 2 ? "#ff71d7" : "#b9efff");
      el.setAttribute("r", room && d.id < 2 ? "11" : "7");
      if (d.id !== seat) dot.before(el);
      return el;
    });
    q<HTMLButtonElement>("#selectCar").disabled = unlocked.length === 1;
    q("#selectTrack").textContent =
      (ctx.race ? t("Track ", "Pista ") : "‹ ") +
      (track + 1) +
      " · " +
      tracks[track].name +
      (ctx.race ? "" : " ›");
    q("#selectCar").textContent =
      pilots[pilot].name +
      (!ctx.race && unlocked.length < pilots.length
        ? " · " +
          t("Next", "Siguiente") +
          " " +
          (saved.races || 0) +
          "/" +
          pilots[unlocked.length].need
        : "");
    q("#selectDifficulty").textContent =
      t("Class", "Nivel") + " · " + t(...(levels[level] as [string, string]));
    q("#selectMode").textContent = cup
      ? t("Cup", "Copa") +
        " · " +
        ((saved.cup || 0) + 1) +
        "/" +
        tracks.length +
        " · " +
        (saved.points || 0) +
        " pts"
      : t("Single race", "Carrera rápida");
    q<HTMLButtonElement>("#selectTrack").disabled = cup;
  }
  q("#selectTrack").onclick = () => {
    track = (track + 1) % tracks.length;
    refresh();
  };
  q("#selectCar").onclick = () => {
    pilot = (pilot + 1) % unlocked.length;
    refresh();
  };
  q("#selectDifficulty").onclick = () => {
    level = (level + 1) % levels.length;
    refresh();
  };
  q("#selectMode").onclick = () => {
    cup = !cup;
    if (cup) track = saved.cup || 0;
    refresh();
  };
  q("#launch").onclick = () => {
    if (!room && !ctx.race) ctx.save({ pilot, level, track, inCup: +cup });
    setup.hidden = true;
    buttons.hidden = false;
    active = true;
    input.edges.clear();
  };
  if (cup) track = saved.cup || 0;
  if (ctx.race) {
    track = ctx.race.track;
    pilot = ctx.race.vehicle;
    level = ctx.fixedLevel ?? 0;
  }
  if (room) {
    track = wrap(room.seed, tracks.length);
    pilot = 0;
    level = 1;
  }
  refresh();
  if (ctx.race)
    for (const button of setup.querySelectorAll<HTMLButtonElement>(
      "button:not(#launch)",
    ))
      button.disabled = true;
  if (room) {
    r.elapsed = -0.5;
    link = new RaceLink(room, r);
    q("#launch").click();
  }
  return {
    canChallenge: () => !cup && !room,
    replay: () => ({ seed: ctx.seed, level, race: { track, vehicle: pilot } }),
    start() {},
    resize(v) {
      dpr = v;
      stage.resize(dpr);
    },
    update(dt) {
      if (!active) {
        if (input.tap("left") && !cup && !ctx.race) {
          track = wrap(track - 1, tracks.length);
          refresh();
        }
        if (input.tap("right")) q("#selectTrack").click();
        if (input.tap("gas") || input.tap("up")) q("#selectCar").click();
        if (input.tap("brake") || input.tap("down"))
          q("#selectDifficulty").click();
        if (input.tap("secondary") || input.tap("use"))
          q("#selectMode").click();
        if (input.tap("ok") || input.tap("boost")) q("#launch").click();
        return;
      }
      const k = r.drivers[seat];
      if (finish) {
        finish -= dt;
        if (finish <= 0) {
          if (!k.finish) {
            ctx.finish(0, t("Time limit", "Tiempo agotado"));
            return;
          }
          if (k.active < 2) {
            ctx.finish(0, t("Drive to qualify", "Conduce para clasificar"));
            return;
          }
          const points = medals[k.rank - 1],
            key = "best" + track,
            final = cup && track === tracks.length - 1;
          const total = points + (saved.points || 0);
          const standings: Record<string, number> = {};
          let place = 1;
          if (cup) {
            for (const rival of r.drivers.slice(1)) {
              const name = "cupRival" + rival.id;
              const sum = medals[rival.rank - 1] + (saved[name] || 0);
              if (sum > total) place++;
              standings[name] = final ? 0 : sum;
            }
          }
          const record = !saved[key] || k.best < saved[key];
          const unlock = pilots.find((v) => v.need === (saved.races || 0) + 1);
          ctx.save({
            [key]: Math.min(saved[key] || Infinity, k.best),
            races: (saved.races || 0) + 1,
            ...(cup
              ? {
                  ...standings,
                  cup: final ? 0 : track + 1,
                  points: final ? 0 : total,
                  cups: (saved.cups || 0) + +(final && place === 1),
                }
              : {}),
          });
          const summary =
            tracks[track].name +
            " · #" +
            k.rank +
            " · " +
            k.finish.toFixed(2) +
            " s" +
            (cup
              ? " · " + t("Cup", "Copa") + " #" + place + " · " + total + " pts"
              : "");
          const lap =
            t("Best lap", "Mejor vuelta") +
            " " +
            k.best.toFixed(2) +
            " s" +
            (record ? " ★" : "");
          ctx.finish(
            points * 100 + Math.max(0, 135 - Math.floor(k.finish)),
            summary +
              "<br>" +
              lap +
              (unlock
                ? " · " + t("Unlocked", "Nuevo") + " " + unlock.name
                : ""),
            final ? place === 1 : k.rank === 1,
          );
        }
        return;
      }
      const steer = clamp(
        (input.axisX || +input.down("right") - +input.down("left")) *
          (ctx.sensitivity || 1),
        -1,
        1,
      );
      const control = {
        steer,
        gas: input.trigger || +input.down("gas"),
        brake: input.brake || +input.down("brake"),
        drift: input.down("boost") || input.down("drift"),
        use: input.tap("use") || input.tap("secondary"),
      };
      if (link) link.step(control, dt);
      else r.step([control], dt);
      if (r.ended) finish = 1.5;
    },
    draw(dt) {
      stage.draw(dt);
      if (input.method !== method) {
        method = input.method;
        const touch = method === "touch",
          pad = method === "pad";
        q(".krHint").textContent = t(
          "Release drift to boost. Green lanes are shortcuts.",
          "Suelta el derrape para acelerar. El verde marca los atajos.",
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
      if (!active) return;
      const k = r.drivers[seat];
      cues.update(k, r.elapsed, dt, track);
      presentation.update(r);
      driftControl.classList.toggle("krCharged", k.drift >= driftBurst.charged);
      buttons.hidden = !!k.finish;
      map.hidden = r.ended;
      item.hidden = k.item < 0 || !!k.finish;
      if (!item.hidden)
        item.textContent =
          (method === "pad" ? "X · " : method === "keyboard" ? "E · " : "") +
          t(...(powers[k.item] as [string, string]));
      for (const d of r.drivers) {
        if (d.id === seat) continue;
        const p = r.road.at(d.pos);
        bots[d.id].setAttribute("cx", String(p.x));
        bots[d.id].setAttribute("cy", String(p.z));
      }
      const p = r.road.at(k.pos);
      dot.setAttribute("cx", String(p.x));
      dot.setAttribute("cy", String(p.z));
    },
    pause() {},
    resume() {},
    destroy() {
      link?.destroy();
      stage.destroy();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    snapshot: () => ({
      track,
      active,
      seat,
      pos: r.drivers[seat].pos,
      elapsed: r.elapsed,
      rank: r.drivers[seat].rank,
      lap: r.drivers[seat].lap,
      hits: r.drivers[seat].hits,
      items: r.drivers[seat].items,
      used: r.drivers[seat].used,
      boosts: r.drivers[seat].boosts,
      calls: renderer.info.render.calls,
    }),
  };
}
