import { clubhouse, type Page } from "./club";
import { adaptLegacyPause, clearChallengeRoute } from "../kit/pause";
import { GolfCamera } from "./camera";
import {
  modeName,
  modeOf,
  collection,
  readRun,
  encode,
  starsFor,
  trails,
  trioRecord,
  type Slot,
  type Run,
} from "./progress";
import { icon } from "./pictures";
import {
  courses,
  holeNumber,
  dayUTC,
  personalKey,
  route,
  totalPar,
  type Mode,
} from "./tours";

import { tide } from "./islands";
import { Roll, contact } from "./motion";
import { Guide } from "./guide";
import { ribbon, medal, worldEnd } from "./round";
import { theme, courseName } from "./worlds";

import * as T from "three";
import { Shore } from "../kit/island";
import { q, type GameContext, type Game } from "../kit/core";
import { dispose } from "../kit/scene";
import { course } from "./course";
import {
  holes,
  shotLimit,
  surface,
  ferryX,
  turnRate,
  shotPower,
  height,
  limit,
  advance,
  position,
  ball,
  hit,
  type Point,
} from "./sim";
export async function create(ctx: GameContext): Promise<Game> {
  const { audio, input, canvas, t, hud } = ctx;
  const view = new Shore(canvas, 15, 12.6, 0.91);
  const camera = new GolfCamera(view, ctx);
  const s = ctx.saved;
  const reduced = () => ctx.reducedMotion || !!s.golfQuiet;
  const sensitivity = () =>
    (ctx.sensitivity * (s.golfSensitivity ?? 100)) / 100;
  const music = audio.musicVolume,
    sfx = audio.sfxVolume;
  const sphere = new T.Mesh(
    new T.SphereGeometry(0.24, 18, 12),
    new T.MeshLambertMaterial({ color: 0xffffff }),
  );
  const roll = new Roll();
  sphere.add(roll.stripe);
  view.scene.add(roll.path);
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.32, 14),
    new T.MeshBasicMaterial({
      color: 0x203b45,
      transparent: true,
      opacity: 0.34,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  const guide = new Guide(reduced());
  const flecks = new T.InstancedMesh(
    new T.BoxGeometry(0.11, 0.11, 0.17),
    new T.MeshBasicMaterial(),
    42,
  );
  flecks.frustumCulled = false;
  flecks.count = 0;
  const transform = new T.Matrix4(),
    scale = new T.Vector3(),
    color = new T.Color();
  const palette = [0xfeb82d, 0xf7446b, 0x18e5fa, 0xffffff];
  let fx = 0,
    fxX = 0,
    fxZ = 0,
    fxY = 0,
    fxMode = 0;
  function burst(x: number, z: number, mode: number) {
    fx = reduced() ? 0 : 1;
    fxX = x;
    fxZ = z;
    fxY = height(h, z);
    fxMode = mode;
    for (let j = 0; j < 42; j++)
      flecks.setColorAt(
        j,
        color.setHex(
          mode === 3
            ? 0xffe590
            : mode === 4
              ? 0xafefff
              : mode === 1
                ? 0x84f8ff
                : mode === 2
                  ? 0xce66ff
                  : palette[j % palette.length],
        ),
      );
    if (flecks.instanceColor) flecks.instanceColor.needsUpdate = true;
  }
  view.scene.add(sphere, shadow, guide.group, guide.pulse, flecks);
  const single = !!ctx.variant && ctx.fixedLevel === 2 && !ctx.room;
  const free = !ctx.variant && !ctx.room;
  let slot: Slot = "classic",
    active = !free,
    finished = false,
    prior = 0;
  let mode: Mode = "classic",
    day = dayUTC(),
    list = route(mode),
    index = single ? (ctx.seed - 1 + holes.length) % holes.length : 0,
    player = 0,
    count = ctx.room ? 2 : 1,
    strokes = 0,
    time = 0,
    wait = 0,
    power = 9,
    angle = 0,
    rolling = false,
    drag: Point | undefined,
    dragID = -1,
    turning = 0,
    shotTime = 0;
  let id = list[index],
    h = courses[id],
    b = ball(h.start),
    origin: Point = h.start,
    level = course(h, id);
  let notice = "",
    noticeUntil = 0;
  let won = false,
    resultTime = 0,
    lastImpact = -1;
  const totals = [0, 0],
    stars = [0, 0];
  tide(view, theme(id));
  view.scene.add(level.root);
  hud.innerHTML = `<div class="course"><div class="vgTop"><div class="tag" id="stroke"></div><button id="courses" aria-label="${t("Practice map", "Mapa de práctica")}">${icon("map")}</button><button id="aerial" aria-label="${t("Aerial view", "Vista aérea")}">${icon("view")}</button></div><div class="courseName"></div><div id="gmsg" aria-live="polite" hidden></div><div class="putt"><div id="advice"><span id="shotCue"></span><span id="help"></span></div><div class="fine"><button id="lock"></button><input id="force" type="range" min="0" max="15" step="0.01" aria-label="${t("Power", "Fuerza")}"></div><button id="swing"></button></div></div>`;
  const label = q("#stroke"),
    msg = q("#gmsg"),
    controls = q(".putt"),
    help = q("#help"),
    cue = q("#shotCue"),
    menu = q<HTMLButtonElement>("#courses"),
    aerial = q<HTMLButtonElement>("#aerial"),
    lock = q<HTMLButtonElement>("#lock"),
    bar = q<HTMLInputElement>("#force"),
    swing = q<HTMLButtonElement>("#swing");
  let lesson = false;
  let precision = !!s.precision,
    oldPower = 0,
    oldAngle = 0;
  const club = clubhouse(ctx, {
    play: (target, hole, reset, teach) => {
      lesson = !!teach;
      choose(target, hole, reset);
    },
    apply,
    resume: () => {
      input.reset();
      ui();
    },
    active: () => active,
    current: () => slot,
  });
  function browse(page: Page) {
    if (!free || drag) return;
    persist();
    club.open(page);
  }
  menu.onclick = () => browse("map");
  aerial.onclick = () => {
    aerial.blur();
    camera.top = !camera.top;
    camera.zoom = 1;
    ui();
  };
  hud.onkeydown = (e) => {
    if (
      e.code.startsWith("Arrow") &&
      (e.target as HTMLElement).closest("#courses,#aerial,#lock")
    )
      (e.target as HTMLElement).blur();
    if (e.target === bar && e.code === "Space") {
      e.preventDefault();
      bar.blur();
      launch();
      e.stopPropagation();
      return;
    }
    if (
      (e.target as HTMLElement).closest("#courses,#aerial,#lock,#gmsg") &&
      ["Space", "Enter"].includes(e.code)
    )
      e.stopPropagation();
  };
  lock.onclick = () => {
    lock.blur();
    precision = !precision;
    ctx.save({ precision: +precision });
    ui();
  };
  bar.oninput = () => {
    if (!rolling && !wait && !pending && mine() && !drag)
      power = bar.valueAsNumber;
  };
  bar.onpointerup = () => bar.blur();
  function cosmetics() {
    const items = collection(s, t);
    let n = s.skin || 0;
    if (!items[n]?.unlocked) n = 0;
    const item = items[n];
    sphere.material.color.setHex(item.color);
    roll.stripe.material.color.setHex(item.band);
    roll.path.material.color.setHex(trails[s.trail || 0] || trails[0]);
  }
  function apply() {
    audio.set(
      audio.volume,
      (music * (s.golfMusic ?? 100)) / 100,
      (sfx * (s.golfSfx ?? 100)) / 100,
    );
    precision = !!s.precision;
    hud.classList.toggle("vgQuiet", reduced());
    guide.reduced = reduced();
    cosmetics();
    ui();
  }
  const unlocked = () => collection(s, t).filter((i) => i.unlocked).length;
  let resumed = false;
  function persist() {
    if (!free || !active || finished || lesson) return;
    ctx.save(
      encode(slot, {
        index,
        id,
        day,
        player,
        strokes,
        totals,
        stars,
        b,
        time,
        angle: drag ? oldAngle : angle,
        power: drag ? oldPower : power,
        origin,
        rolling,
        elapsed: time - shotTime,
        outcome: wait ? (won ? 1 : 2) : 0,
        prior,
      }),
    );
  }
  function choose(target: Slot, hole: number, reset: boolean) {
    if (!free) return;
    const run = reset
      ? target === "practice" && !lesson
        ? readRun(s, target, dayUTC(), hole)
        : undefined
      : readRun(s, target);
    slot = target;
    mode = modeOf(slot);
    day = dayUTC();
    active = true;
    list = route(mode, run?.id ?? hole, day);
    count = slot === "duo" ? 2 : 1;
    player = run?.player ?? 0;
    index = run?.index ?? 0;
    time = run?.time ?? 0;
    resumed = !!run;
    stars.fill(0);
    totals.fill(0);
    if (run) {
      stars.splice(0, 2, ...run.stars);
      totals.splice(0, 2, ...run.totals);
    }
    if (reset && (slot === "masters" || slot === "classic"))
      ctx.save(
        slot === "masters"
          ? { expertResume: 0, expertStars: 0, expertStrokes: 0 }
          : { resume: 0, stars: 0, strokes: 0 },
      );
    loadHole(run);
  }
  function retry() {
    if (!free || !active) return;
    if (wait) {
      totals[player] -= strokes;
      if (won) stars[player] -= starsFor(id, strokes);
    }
    resumed = true;
    loadHole();
  }
  function ui() {
    const caption = lesson
      ? t("Tutorial", "Tutorial")
      : mode === "classic"
        ? t("Hole", "Hoyo")
        : modeName(mode, t);
    label.innerHTML = `<b>${caption} ${mode === "practice" ? holeNumber(id, list) : index + 1 + "/" + list.length} · Par ${h.par}</b><small>${count === 2 ? "P" + (player + 1) + " · " : ""}${strokes} ${strokes === 1 ? t("stroke", "golpe") : t("strokes", "golpes")} · ★ ${stars[player]}</small><progress max="${list.length}" value="${index + (wait ? 1 : 0)}"></progress>`;
    const record = ctx.saved[personalKey(id)];
    const info = h.lantern
      ? b.lit
        ? t("Lit ✓ Aim for the cup", "Encendido ✓ Al hoyo")
        : t("Hit the lantern first", "Toca primero el farol")
      : h.sand
        ? t("Sand slows the ball", "La arena frena")
        : h.ice
          ? t("Ice extends the roll", "El hielo desliza")
          : h.portal
            ? t("Purple → gold", "Morado → dorado")
            : h.ferry
              ? t("Time the ferry", "Cruza en la balsa")
              : h.fan
                ? t("Arrows push the ball", "El viento desvía la bola")
                : h.ramp
                  ? t("Uphill • add power", "Pendiente • más potencia")
                  : "";
    q(".courseName").innerHTML =
      courseName(id, t) +
      (record && !info
        ? "<small>" + t("Best", "Récord") + " " + record + "</small>"
        : info
          ? "<small>" + info + "</small>"
          : "");
    lock.textContent = precision ? t("Hold", "Fijar") : t("Quick", "Rápido");
    lock.setAttribute("aria-pressed", String(precision));
    lock.title = t(
      "Switch between release to hit and hold to adjust",
      "Alterna entre tirar al soltar y fijar para ajustar",
    );
    menu.hidden = !free || !!wait || rolling;
    aerial.hidden = !!wait || rolling;
    aerial.setAttribute("aria-pressed", String(camera.top));
    hud.classList.toggle("vgResult", !!wait);
  }
  function aim() {
    const target = h.lantern && !b.lit ? h.lantern : h.goal;
    angle = Math.atan2(target[0] - b.x, b.z - target[1]);
    power = limit(
      Math.sqrt(8.6 * Math.hypot(target[0] - b.x, b.z - target[1])),
      2,
      14,
    );
  }
  const scope = new AbortController(),
    opts = { signal: scope.signal };
  const remoteShots: Record<string, unknown>[] = [];
  let pending = false;
  const mine = () => !ctx.room || ctx.room.seat === player;
  const leave = ctx.room?.on((data) => {
    if (data.type === "shot") remoteShots.push(data);
    if (data.type === "reject") pending = false;
  });
  function launch() {
    if (
      !input.playing ||
      drag ||
      club.visible ||
      !mine() ||
      pending ||
      rolling ||
      wait ||
      power < 0.6
    )
      return;
    if (ctx.room) {
      pending = true;
      ctx.room.send({ type: "shot", angle, power, time, player, index });
      return;
    }
    simulateShot();
  }
  function simulateShot() {
    if (rolling || wait || power < 0.6) return;
    origin = [b.x, b.z];
    noticeUntil = 0;
    hit(b, angle, power);
    rolling = true;
    shotTime = time;
    strokes++;
    msg.hidden = true;
    msg.textContent = "";
    ui();
    persist();
    if (s.golfHaptics) navigator.vibrate?.(16);
    audio.noise(0.075, 0.12, 2900, b.x / 4);
    audio.tone(124, 61, 0.11, 0.19, "triangle");
    audio.tone(590, 88, 0.13, 0.3, "triangle");
  }
  swing.onclick = launch;
  const fingers = new Map<number, Point>();
  let pinch = 0,
    scaleAtPinch = 1;
  function distance() {
    const [a, b] = [...fingers.values()];
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (
        e.pointerType !== "touch" ||
        !input.playing ||
        club.visible ||
        wait ||
        rolling
      )
        return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        if (drag) {
          angle = oldAngle;
          power = oldPower;
          drag = undefined;
        }
        pinch = distance();
        scaleAtPinch = camera.zoom;
      }
    },
    opts,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (fingers.has(e.pointerId))
        fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2 && pinch)
        camera.magnify((scaleAtPinch * distance()) / pinch);
    },
    opts,
  );
  const release = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    if (fingers.size < 2) pinch = 0;
  };
  canvas.addEventListener("pointerup", release, opts);
  canvas.addEventListener("pointercancel", release, opts);
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!club.visible && !rolling && !wait)
        camera.magnify(camera.zoom - e.deltaY * 0.001);
    },
    { ...opts, passive: true },
  );
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (
        !input.playing ||
        club.visible ||
        !mine() ||
        pending ||
        rolling ||
        wait ||
        !e.isPrimary ||
        e.button !== 0
      )
        return;
      if (drag) return;
      oldPower = power;
      oldAngle = angle;
      dragID = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
      drag = [e.clientX, e.clientY];
      power = 0;
    },
    opts,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!drag || e.pointerId !== dragID) return;
      const horizontal = drag[0] - e.clientX,
        vertical = e.clientY - drag[1];
      angle = Math.atan2(horizontal, vertical / Math.sin(view.tilt));
      power = shotPower(
        Math.hypot(horizontal, vertical) * sensitivity(),
        Math.min(166, innerWidth * 0.34, innerHeight * 0.25),
      );
    },
    opts,
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (drag && e.pointerId === dragID) {
        drag = undefined;
        if (power < 0.6) {
          power = oldPower;
          angle = oldAngle;
        } else if (!precision) launch();
      }
    },
    opts,
  );
  function cancelAim(event: PointerEvent) {
    if (!drag || event.pointerId !== dragID) return;
    power = oldPower;
    angle = oldAngle;
    drag = undefined;
  }
  canvas.addEventListener("pointercancel", cancelAim, opts);
  canvas.addEventListener("lostpointercapture", cancelAim, opts);
  function complete(sunk: boolean) {
    won = sunk;
    resultTime = time;
    const award = sunk ? limit(h.par - strokes + 3, 1, 3) : 0;
    stars[player] += award;
    totals[player] += strokes;
    const key = personalKey(id);
    prior = s[key] || 0;
    const before = unlocked();
    const improved =
      sunk &&
      mode !== "practice" &&
      mine() &&
      !!ctx.saved[key] &&
      strokes < ctx.saved[key];
    if (
      mode !== "practice" &&
      mine() &&
      sunk &&
      strokes < (ctx.saved[key] || 99)
    )
      ctx.save({ [key]: strokes });
    if (sunk) {
      burst(h.goal[0], h.goal[1], 0);
      audio.tone(206, 99, 0.084, 0.135, "triangle", 0.11);
      audio.tone(365, 243, 0.11, 0.08, "sine", 0.18);
      audio.noise(0.09, 0.13, 900, b.x / 4);
    }
    const reward = unlocked() > before;
    if (sunk) {
      const flourish = worldEnd(id) || strokes === 1;
      const notes = flourish
        ? [392, 494, 587, 784, 988]
        : [392, 494, 587, 784].slice(0, award + 1);
      for (const [j, note] of notes.entries()) {
        const at = j * 0.105;
        audio.tone(note, note, 0.34, 0.19, "sine", at);
        audio.tone(note * 2.01, note * 2, 0.095, 0.045, "triangle", at);
      }
      if (flourish) {
        audio.tone(196, 196, 0.63, 0.16, "triangle", 0.32);
        audio.tone(1174, 1174, 0.45, 0.09, "sine", 0.565);
      }
    } else {
      audio.tone(311, 155, 0.34, 0.11, "triangle");
    }
    if (ctx.room && mine()) ctx.room.send({ type: "turn", player: 1 - player });
    rolling = false;
    result(reward, improved);
    persist();
  }
  function result(reward = false, improved = false) {
    const award = won ? starsFor(id, strokes) : 0;
    const auto = ctx.room || ctx.variant || (s.autoNext && !lesson);
    wait = ctx.room ? 1.35 : auto ? 2 : Infinity;
    msg.hidden = false;
    msg.classList.toggle("gold", won);
    msg.classList.toggle("animate", won && !reduced());
    const final = index === list.length - 1 && player === count - 1;
    const label = lesson
      ? t("Main menu", "Menú principal")
      : mode === "practice"
        ? t("Retry", "Repetir")
        : count === 2 && player === 0
          ? t("Player 2", "Jugador 2")
          : final || single
            ? t("Results", "Resultados")
            : t("Next hole", "Siguiente hoyo");
    msg.innerHTML =
      (won
        ? ribbon(t, id, strokes, award, reward, improved, list)
        : `<strong>${t("9 strokes · No stars", "9 golpes · Sin estrellas")}</strong>`) +
      `<div class="vgResultLine">${strokes} ${strokes === 1 ? t("stroke", "golpe") : t("strokes", "golpes")} · Par ${h.par} · ${t("Previous best", "Récord anterior")} ${prior || "—"}</div>
      ${list.length > 1 && !single ? `<progress class="vgStarProgress" max="${list.length}" value="${index + 1}" aria-label="${modeName(slot, t)}"></progress>` : ""}
      ${improved ? "<b>" + t("New best!", "¡Nuevo récord!") + "</b>" : ""}
      ${!ctx.room ? `<button id="golfNext">${label} ${icon("play")}</button>` : ""}
      ${free ? `<div class="vgResultButtons">${mode !== "practice" ? `<button id="golfRetry">${icon("retry")}${t("Retry", "Repetir")}</button>` : ""}<button id="golfMap">${icon("map")}${t("Map", "Mapa")}</button></div>` : ""}`;
    if (!ctx.room)
      q("#golfNext").onclick = () => {
        if (wait) wait = 0.001;
      };
    if (free) {
      const parent = s.lastTour === 1 ? "masters" : "classic";
      if (slot === "practice" && readRun(s, parent)) {
        msg.insertAdjacentHTML(
          "beforeend",
          `<button class="vgReturn">${t("Return to ", "Volver a ")}${modeName(parent, t)}</button>`,
        );
        q(".vgReturn").onclick = () => {
          lesson = false;
          choose(parent, 0, false);
        };
      }
      q("#golfMap").onclick = () => browse("map");
      if (mode !== "practice") q("#golfRetry").onclick = retry;
    }
    ui();
  }
  function next() {
    if (lesson) {
      active = false;
      lesson = false;
      wait = 0;
      msg.hidden = true;
      won = false;
      ui();
      club.open("home");
      return;
    }
    if (single) {
      msg.hidden = true;
      const sunk = stars[0] > 0;
      msg.textContent = "";
      ctx.finish(
        sunk ? 10 - strokes : 0,
        t("Hole ", "Hoyo ") +
          (index + 1) +
          " · " +
          strokes +
          t(" strokes", " golpes"),
        sunk,
      );
      return;
    }
    if (mode === "practice") {
      stars.fill(0);
      totals.fill(0);
      loadHole();
      return;
    }
    player = (player + 1) % count;
    if (!player) index++;
    const end = index === list.length;
    if (end && free) {
      finished = true;
      ctx.save({ [slot + "_active"]: 0 });
    }
    if (count === 1 && free) {
      const progress = {
        resume: end ? 0 : index,
        stars: stars[0],
        strokes: totals[0],
      };
      if (mode === "classic") ctx.save(progress);
      if (mode === "masters")
        ctx.save({
          expertResume: progress.resume,
          expertStars: progress.stars,
          expertStrokes: progress.strokes,
        });
    }
    if (end) {
      const summary = totals
        .slice(0, count)
        .map(
          (n, i) =>
            (count === 2 ? "P" + (i + 1) + " · " : "") +
            medal(t, n, stars[i], list),
        )
        .join("<br>");
      msg.textContent = "";
      msg.hidden = true;
      const score = ctx.room ? stars[ctx.room.seat] : Math.max(...stars);
      if (mode === "trio")
        ctx.save(trioRecord(s, day, score, totals[0] <= totalPar(list)));
      ctx.finish(
        score,
        summary,
        score > 0 && (mode !== "trio" || totals[0] <= totalPar(list)),
      );
      return;
    }
    loadHole();
  }
  function arrange() {
    const [pitch, tempo, tone] = [
      [0, 1, 1],
      [2, 1.04, 1.1],
      [-3, 0.94, 0.8],
      [5, 1.08, 1.12],
      [-2, 0.96, 1.25],
      [-5, 0.91, 0.84],
    ][theme(id)];
    audio.arrange(pitch, tempo, tone);
  }
  function loadHole(run?: Run) {
    wait = 0;
    rolling = false;
    drag = undefined;
    turning = 0;
    lastImpact = -1;
    camera.reset();
    input.reset();
    const priorTheme = theme(id);
    id = list[index];
    if (theme(id) !== priorTheme) {
      audio.play("voxel-golf");
      arrange();
    }
    noticeUntil = 0;
    fx = 0;
    msg.hidden = true;
    won = false;
    roll.path.count = 0;
    view.scene.remove(level.root);
    dispose(level.root);
    msg.classList.remove("gold", "animate");
    h = courses[id];
    level = course(h, id);
    tide(view, theme(id));
    view.scene.add(level.root);
    b = run?.b ?? ball(h.start);
    origin = run?.origin ?? h.start;
    strokes = run?.strokes ?? 0;
    prior = run?.prior ?? 0;
    rolling = !!run?.rolling;
    shotTime = time - (run?.elapsed ?? 0);
    msg.textContent = "";
    aim();
    if (run && run.power >= 0) {
      angle = run.angle;
      power = run.power;
    }
    if (run?.outcome) {
      won = run.outcome === 1;
      resultTime = time - 2;
      result();
    } else ui();
    persist();
  }
  const showPanel: NonNullable<Game["panel"]> = (panel, kind, resume) => {
    // A cached intermediate shell can also invoke the panel hook directly.
    if (panel.querySelector(".vgPause") || (kind === "end" && !free)) return;
    const restart = panel.querySelector<HTMLButtonElement>("#restart")!;
    panel.querySelector("section")?.classList.add("vgPause");
    if (kind === "end") {
      restart.textContent = t("Main menu", "Menú principal");
      return;
    }
    const add = (
      page: Page,
      label: string,
      glyph: Parameters<typeof icon>[0],
      before: HTMLElement,
    ) => {
      const el = document.createElement("button");
      el.innerHTML = icon(glyph) + label;
      el.dataset.golf = page;
      el.onclick = () => {
        if (!free) {
          if (ctx.openGameMenu) ctx.openGameMenu();
          else {
            // The old shell reads the route again when restarting.
            clearChallengeRoute();
            restart.click();
          }
          return;
        }
        resume();
        browse(page);
      };
      before.before(el);
    };
    if (!club.home)
      add("home", t("Main menu", "Menú principal"), "home", restart);
    if (!free) {
      if (ctx.variant)
        restart.textContent = t("Retry challenge", "Reintentar reto");
      return;
    }
    panel.querySelector("p")!.textContent = club.visible
      ? "Voxel Golf"
      : modeName(slot, t) + " · " + courseName(id, t) + " · ★ " + stars[player];
    if (club.visible) {
      restart.hidden = true;
      return;
    }
    restart.innerHTML = icon("retry") + t("Retry hole", "Reintentar hoyo");
    restart.onclick = () => {
      resume();
      retry();
    };
    const exit = panel.querySelector<HTMLElement>("#exit")!;
    add("map", t("Select a hole", "Seleccionar hoyo"), "map", exit);
    add("settings", t("Settings", "Ajustes"), "gear", exit);
    if (slot !== "practice")
      add("reset", t("Restart tour", "Reiniciar circuito"), "retry", exit);
  };
  return {
    back() {
      if (!club.visible) return false;
      club.back();
      return true;
    },
    panel: showPanel,
    music: arrange,
    replay: () => ({ seed: ctx.seed, level: single ? 2 : 1 }),
    recordKey: () =>
      single
        ? "dailyHole" + index
        : mode === "masters"
          ? "mastersBest"
          : mode === "trio"
            ? "trioBest"
            : "best",
    canChallenge: () =>
      mode === "classic" && count === 1 && !resumed && !ctx.room,
    start() {
      aim();
      apply();
      if (free) club.open("home");
    },
    update(dt) {
      if (club.visible) {
        club.navigate();
        return;
      }
      if (input.tap("use") && !menu.hidden && !drag) {
        browse("map");
        return;
      }
      time += dt;
      fx = Math.max(0, fx - dt * (fxMode === 0 ? 1 : 2.2));
      if (rolling || wait) {
        const hit = input.tap("boost"),
          ok = input.tap("ok");
        if (wait && !ctx.room && (hit || ok)) wait = dt;
      }
      if (wait) {
        wait = Math.max(0, wait - dt);
        if (!wait) next();
        return;
      }
      if (!rolling && remoteShots.length) {
        const data = remoteShots.shift()!;
        if (
          data.index === index &&
          data.player === player &&
          [data.angle, data.power, data.time].every(Number.isFinite)
        ) {
          angle = Number(data.angle);
          power = limit(Number(data.power), 0.6, 15);
          time = Number(data.time);
          pending = false;
          simulateShot();
        }
        return;
      }
      if (!mine() && !rolling) {
        input.tap("boost");
        input.tap("ok");
        return;
      }
      if (!rolling) {
        if (drag) {
          input.tap("boost");
          input.tap("ok");
          input.tap("secondary");
          return;
        }
        if (input.tap("secondary")) aerial.click();
        const steer =
          input.method === "pad" && input.axisX
            ? input.axisX
            : +input.down("right") - +input.down("left");
        if (steer) {
          turning += dt;
          angle += dt * turnRate(turning) * steer * sensitivity();
        } else turning = 0;
        power = limit(
          power +
            dt *
              7 *
              (+(input.down("gas") || input.down("up")) -
                +(input.down("brake") || input.down("down"))),
          0,
          15,
        );
        if (input.tap("boost") || input.tap("ok")) launch();
        return;
      }
      const before = b.warp,
        wasLit = b.lit,
        lastX = b.x,
        lastZ = b.z,
        under = surface(h, b);
      const result = advance(h, b, time);
      const material = surface(h, b);
      if (!reduced() && b.warp === before)
        roll.sample(sphere, h, b, lastX, lastZ);
      else roll.path.count = 0;
      if (material !== under && material !== "grass") {
        contact(audio, material, b);
        burst(b.x, b.z, material === "sand" ? 3 : 4);
      }
      if (!wasLit && b.lit) {
        burst(b.x, b.z, 0);
        audio.tone(740, 740, 0.28);
        audio.tone(1109, 1109, 0.34, 0.14, "sine", 0.1);
        ui();
      }
      if (before !== b.warp) {
        burst(b.x, b.z, 2);
        audio.noise(0.27, 0.23, 1280);
        audio.tone(223, 1190, 0.39, 0.2, "triangle");
      }
      if (result === "water") {
        burst(b.x, b.z, 1);
        audio.noise(0.39, 0.33, 1440, b.x / 4);
      }
      if (result === "bounce" && time - lastImpact > 0.085) {
        lastImpact = time;
        contact(audio, b.contact, b);
        burst(b.x, b.z, b.contact === "metal" ? 4 : 3);
      }
      if (result === "cup") {
        b.vx = b.vz = 0;
        complete(true);
      } else if (
        result === "water" ||
        time - shotTime > shotLimit ||
        result === "rest"
      ) {
        if (result !== "rest") {
          b = { ...ball(origin), lit: b.lit };
          notice =
            result === "water"
              ? t("Splash · Try another line", "Agua · Cambia el ángulo")
              : t("Try again", "Otra vez");
          noticeUntil = time + 1.6;
          audio.tone(520, 60, 0.31);
        }
        rolling = false;
        ui();
        aim();
        if (strokes >= 9) complete(false);
        else persist();
      }
    },
    draw(dt) {
      const y = height(h, b.z);
      const sink = won && wait ? limit((time - resultTime) / 0.29, 0, 1) : 0;
      const drop = reduced() && sink ? 1 : sink * sink;
      sphere.visible = drop < 1;
      shadow.visible = !wait;
      roll.path.visible = rolling && s.trail !== 4;
      sphere.scale.setScalar(1 - drop * 0.86);
      sphere.position.set(
        b.x + (h.goal[0] - b.x) * sink,
        y + 0.245 - drop * 0.29,
        b.z + (h.goal[1] - b.z) * sink,
      );
      const zoom =
        won && wait && !reduced()
          ? Math.sin(Math.PI * limit((time - resultTime) / 0.95, 0, 1)) ** 2 *
            0.082
          : 0;
      camera.frame(dt, club.home, reduced(), zoom);
      shadow.position.set(b.x - 0.075, y + 0.024, b.z + 0.095);
      level.walls.forEach((wall, j) => {
        const p = position(h.barriers[j], time);
        wall.position.x = p.x;
        wall.rotation.y = p.angle;
      });
      if (level.ferry) level.ferry.position.x = ferryX(time);
      flecks.count = fx ? (fxMode === 0 ? 42 : 18) : 0;
      if (fx) {
        const k = 1 - fx;
        for (let j = 0; j < flecks.count; j++) {
          const distance = (1 + (j % 7) * 0.27) * k;
          transform.makeRotationX(k * 13 + j).scale(scale.setScalar(fx));
          transform.setPosition(
            fxX + Math.cos(2.4 * j) * distance,
            fxY + 0.18 + k * fx * (fxMode ? 3 : 8 + (j % 6)),
            fxZ + Math.sin(2.4 * j) * distance,
          );
          flecks.setMatrixAt(j, transform);
        }
        flecks.instanceMatrix.needsUpdate = true;
      }
      guide.group.visible =
        !club.visible && !rolling && !wait && mine() && !pending;
      if (guide.group.visible) guide.show(h, b, angle, power, time);
      guide.showWin(fxX, fxY, fxZ, fxMode === 0 ? 1 - fx : 0);
      const instructions = precision
        ? t("Drag to aim · Tap Putt", "Apunta y pulsa Golpear")
        : t("Pull back · Release to hit", "Arrastra y suelta para tirar");
      const advice = !mine()
        ? t("Other player’s turn", "Turno del rival")
        : drag
          ? power < 0.6
            ? t("Drag farther", "Estira un poco más")
            : precision
              ? t("Release to adjust", "Suelta y ajusta")
              : t("Release to hit", "Suelta para golpear")
          : document.documentElement.dataset.input === "keyboard" &&
              input.method === "keyboard"
            ? t(
                "← → Aim · ↑ ↓ Power · Space",
                "← → Apunta · ↑ ↓ Fuerza · Espacio",
              )
            : input.method === "pad"
              ? t("Stick · A to hit", "Stick · A para tirar")
              : instructions;
      const hint = rolling
        ? surface(h, b) === "ice"
          ? t("Gliding", "Deslizamiento")
          : surface(h, b) === "sand"
            ? t("Sand · Slowing", "Arena · Frenando")
            : t("Rolling…", "En juego…")
        : time < noticeUntil && !drag
          ? notice
          : !guide.group.visible
            ? ""
            : power < 0.6
              ? ""
              : guide.landing === "water"
                ? t("Water ahead", "Riesgo de agua")
                : guide.lights
                  ? t("Lights lantern", "Enciende el farol")
                  : guide.landing === "cup"
                    ? t("On target", "En línea")
                    : guide.landing === "unknown"
                      ? t("Long roll", "Trayectoria larga")
                      : guide.banks
                        ? t("Bank shot", "Rebote") + " ×" + guide.banks
                        : "";
      controls.classList.toggle("aiming", !!drag);
      if (cue.textContent !== hint) cue.textContent = hint;
      const warning = guide.group.visible && guide.landing === "water";
      cue.classList.toggle("risk", warning);
      const instruction =
        lesson && !rolling && !wait
          ? drag
            ? t("Match the ring to the cup", "Alinea el aro con el hoyo")
            : precision
              ? t(
                  "Adjust power, then tap Putt",
                  "Ajusta la fuerza y pulsa Golpear",
                )
              : t(
                  "Pull down • Release on target",
                  "Arrastra hacia abajo y suelta al alinear",
                )
          : strokes || index || wait || rolling || (s.hole0 && !drag)
            ? ""
            : advice;
      if (help.textContent !== instruction) help.textContent = instruction;

      if (Math.abs(bar.valueAsNumber - power) > 0.005)
        bar.value = String(power);
      const busy = !!drag || pending || !mine() || rolling || !!wait;
      if (bar.disabled !== busy) bar.disabled = lock.disabled = busy;
      if (menu.disabled !== !!drag) menu.disabled = aerial.disabled = !!drag;
      const face =
        t("Putt", "Golpear") + " " + Math.round((power / 15) * 100) + "%";
      if (swing.textContent !== face) swing.textContent = face;
      const disabled = busy || power < 0.6;
      if (swing.disabled !== disabled) swing.disabled = disabled;
      const motion = reduced() ? 0 : club.home ? camera.clock : time;
      level.animate(motion, b.lit);
      camera.renderBall(club.preview, reduced());
      view.draw(motion);
    },
    resize(dpr) {
      const portrait = canvas.clientWidth <= canvas.clientHeight;
      // Maintain a clear strip for the controls, even on a short phone or 4:3 tablet.
      const h = canvas.clientHeight;
      view.width = portrait
        ? 11.35
        : canvas.clientWidth / h >= 1.2
          ? 20.4
          : 12.6;
      view.span = portrait
        ? Math.max(17.6, (10 * h) / Math.max(120, h - 323))
        : 15;
      view.resize(dpr);
    },
    pause() {
      if (!ctx.openGameMenu) adaptLegacyPause(hud, showPanel);
      fingers.clear();
      pinch = 0;
      persist();
      if (drag) {
        power = oldPower;
        angle = oldAngle;
      }
      drag = undefined;
      turning = 0;
    },
    resume() {},
    destroy() {
      persist();
      camera.destroy();
      audio.set(audio.volume, music, sfx);
      hud.onkeydown = null;
      club.panel.remove();
      leave?.();
      scope.abort();
      guide.dots.dispose();
      flecks.dispose();
      roll.path.dispose();
      view.destroy();
    },
    snapshot: () => ({
      id,
      slot,
      menu: club.visible,
      mode,
      precision,
      index,
      strokes,
      stars,
      b,
      angle,
      power,
      player,
      time,
      rolling,
      wait,
    }),
  };
}
