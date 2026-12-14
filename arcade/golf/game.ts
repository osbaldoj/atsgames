import { clubhouse, modeName, launches } from "./club";
import {
  courses,
  holeNumber,
  expert as masterIds,
  isPar,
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
declare const __QA__: boolean;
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
  const guide = new Guide(ctx.reducedMotion);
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
    fx = ctx.reducedMotion ? 0 : 1;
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
  const previous = free && ctx.restart ? launches.get(ctx.saved) : undefined;
  let mode: Mode = previous?.mode ?? "classic",
    day = dayUTC(),
    list = route(mode, previous?.id, day),
    index = single
      ? (ctx.seed - 1 + holes.length) % holes.length
      : __QA__ && free && !previous
        ? limit(
            Math.floor(Number(localStorage.getItem("ats.lab.golf")) || 0),
            0,
            holes.length - 1,
          )
        : 0,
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
  hud.innerHTML = `<div class="course"><div class="tag" id="stroke"></div><div class="tee"><button id="courses">${t("Courses", "Campos")}</button><button id="players"></button><button id="golfSkin"></button><button id="checkpoint"></button></div><div class="courseName"></div><button id="gmsg" aria-live="polite" hidden></button><div class="putt"><div id="advice"><div id="shotCue"></div><div id="help"></div></div><div class="fine"><button id="lock"></button><input id="force" aria-label="${t("Power", "Fuerza")}" type="range" min="0" max="15" step="0.01"></div><button id="swing">${t("Putt", "Golpear")}</button></div></div>`;
  const label = q("#stroke"),
    players = q<HTMLButtonElement>("#players"),
    msg = q("#gmsg"),
    controls = q(".putt"),
    help = q("#help"),
    cue = q("#shotCue"),
    menu = q<HTMLButtonElement>("#courses"),
    lock = q<HTMLButtonElement>("#lock"),
    bar = q<HTMLInputElement>("#force"),
    swing = q<HTMLButtonElement>("#swing");
  bar.setAttribute("aria-label", t("Shot power", "Fuerza del tiro"));
  let precision = !!ctx.saved.precision,
    oldPower = 0,
    oldAngle = 0;
  const club = clubhouse(ctx, choose);
  menu.onclick = club.open;
  hud.onkeydown = (e) => {
    if (
      e.code.startsWith("Arrow") &&
      (e.target as HTMLElement).closest(".tee button,#lock")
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
      (e.target as HTMLElement).closest(".tee button,#lock,#gmsg") &&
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
  const skins = [
    0xfffdf3, 0xff7042, 0xffc519, 0xef51e2, 0x39eaff, 0x98ff64, 0xbaa6ff,
  ];
  const skin = q<HTMLButtonElement>("#golfSkin"),
    checkpoint = q<HTMLButtonElement>("#checkpoint");
  let paint = ctx.saved.skin || 0;
  const unlocked = () => {
    const cleared = holes.filter((_, i) => !!ctx.saved["hole" + i]).length;
    const parTour = holes.every(
      (h, i) => ctx.saved["hole" + i] > 0 && ctx.saved["hole" + i] <= h.par,
    );
    const parMasters = masterIds.filter((i) => isPar(ctx.saved, i)).length;
    return (
      1 +
      [1, 6, 12].filter((n) => cleared >= n).length +
      Number(parTour) +
      [6, masterIds.length].filter((n) => parMasters >= n).length
    );
  };
  skin.onclick = () => {
    paint = (paint + 1) % unlocked();
    ctx.save({ skin: paint });
    ui();
  };
  let resumed = false;
  checkpoint.onclick = () => choose("classic", 0, true);
  function choose(nextMode: Mode, hole: number, resume: boolean) {
    if (!free || rolling || wait) return;
    mode = nextMode;
    launches.set(ctx.saved, { mode, id: hole });
    day = dayUTC();
    list = route(mode, hole, day);
    const expert = mode === "masters";
    resumed = resume;
    count = 1;
    player = 0;
    index = resume ? ctx.saved[expert ? "expertResume" : "resume"] : 0;
    stars.fill(0);
    totals.fill(0);
    if (resume) {
      stars[0] = ctx.saved[expert ? "expertStars" : "stars"] || 0;
      totals[0] = ctx.saved[expert ? "expertStrokes" : "strokes"] || 0;
    }
    loadHole();
  }
  function ui() {
    const caption = mode === "classic" ? t("Hole", "Hoyo") : modeName(mode, t);
    label.innerHTML = `${caption} ${mode === "practice" ? holeNumber(id, list) : index + 1 + "/" + list.length} · Par ${h.par}<br>${count === 2 ? "P" + (player + 1) + " · " : ""}${strokes} ${strokes === 1 ? t("stroke", "golpe") : t("strokes", "golpes")} · ★ ${stars[player]}`;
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
    menu.hidden = !free || !!wait || rolling || count > 1;
    players.toggleAttribute("data-pair", count === 2);
    players.textContent =
      count === 1
        ? t("+ Add player", "+ Otro jugador")
        : t("2 players · Undo", "2 jugadores · Quitar");
    sphere.material.color.setHex(skins[paint % unlocked()]);
    skin.textContent = t("Ball", "Bola") + " " + (paint + 1) + "/" + unlocked();
    skin.hidden = unlocked() === 1 || !!wait || rolling;
    checkpoint.hidden =
      !!ctx.variant ||
      !!ctx.room ||
      mode !== "classic" ||
      count !== 1 ||
      index !== 0 ||
      !!strokes ||
      !Number.isInteger(ctx.saved.resume) ||
      ctx.saved.resume <= 0 ||
      ctx.saved.resume >= holes.length;
    checkpoint.textContent =
      t("Resume", "Seguir") + " · " + (1 + (ctx.saved.resume || 0));
    players.hidden =
      !free || mode !== "classic" || index > 0 || strokes > 0 || player > 0;
  }
  players.onclick = () => {
    count = 3 - count;
    ui();
  };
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
      club.panel.open ||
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
    audio.noise(0.075, 0.12, 2900, b.x / 4);
    audio.tone(124, 61, 0.11, 0.19, "triangle");
    audio.tone(590, 88, 0.13, 0.3, "triangle");
  }
  swing.onclick = launch;
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (
        !input.playing ||
        club.panel.open ||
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
        Math.hypot(horizontal, vertical) * (ctx.sensitivity ?? 1),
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
    const before = unlocked();
    const improved =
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
    msg.hidden = false;
    msg.classList.toggle("gold", sunk);
    msg.classList.toggle("animate", sunk && !ctx.reducedMotion);
    if (sunk) {
      msg.innerHTML = ribbon(t, id, strokes, award, reward, improved, list);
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
      msg.textContent = t("9 strokes · No stars", "9 golpes · Sin estrellas");
      audio.tone(311, 155, 0.34, 0.11, "triangle");
    }
    if (ctx.room && mine()) ctx.room.send({ type: "turn", player: 1 - player });
    if (!ctx.room)
      msg.insertAdjacentHTML(
        "beforeend",
        "<small>" +
          (mode === "practice"
            ? t("Retry", "Repetir")
            : t("Continue", "Continuar")) +
          " ›</small>",
      );
    wait = ctx.room ? 1.35 : 1.75;
    rolling = false;
    ui();
  }
  function next() {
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
      if (mode === "trio" && (ctx.saved.trioDay || 0) <= day)
        ctx.save({
          trioDay: day,
          trioScore: Math.max(
            ctx.saved.trioDay === day ? ctx.saved.trioScore || 0 : 0,
            score,
          ),
        });
      ctx.finish(
        score,
        summary,
        score > 0 && (mode !== "trio" || totals[0] <= totalPar(list)),
      );
      return;
    }
    loadHole();
  }
  msg.onclick = () => {
    if (wait && !ctx.room) wait = 0.001;
  };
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
  function loadHole() {
    const prior = theme(id);
    id = list[index];
    if (theme(id) !== prior) {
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
    b = ball(h.start);
    strokes = 0;
    msg.textContent = "";
    aim();
    ui();
  }
  return {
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
      ui();
    },
    update(dt) {
      if (club.panel.open) {
        club.navigate();
        return;
      }
      if (input.tap("use") && !menu.hidden && !drag) {
        club.open();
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
        if (input.tap("secondary") && !players.hidden) players.click();
        const steer =
          input.method === "pad" && input.axisX
            ? input.axisX
            : +input.down("right") - +input.down("left");
        if (steer) {
          turning += dt;
          angle += dt * turnRate(turning) * steer * (ctx.sensitivity ?? 1);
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
      if (!ctx.reducedMotion && b.warp === before)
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
      }
    },
    draw() {
      const y = height(h, b.z);
      const sink = won && wait ? limit((time - resultTime) / 0.29, 0, 1) : 0;
      const drop = ctx.reducedMotion && sink ? 1 : sink * sink;
      sphere.visible = drop < 1;
      shadow.visible = !wait;
      roll.path.visible = rolling;
      sphere.scale.setScalar(1 - drop * 0.86);
      sphere.position.set(
        b.x + (h.goal[0] - b.x) * sink,
        y + 0.245 - drop * 0.29,
        b.z + (h.goal[1] - b.z) * sink,
      );
      const zoom =
        won && wait && !ctx.reducedMotion
          ? Math.sin(Math.PI * limit((time - resultTime) / 0.95, 0, 1)) ** 2 *
            0.082
          : 0;
      if (view.camera.zoom !== 1 + zoom) {
        view.camera.zoom = 1 + zoom;
        view.camera.updateProjectionMatrix();
      }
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
      guide.group.visible = !rolling && !wait && mine() && !pending;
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
      if (help.textContent !== advice) help.textContent = advice;
      if (Math.abs(bar.valueAsNumber - power) > 0.005)
        bar.value = String(power);
      const busy = !!drag || pending || !mine() || rolling || !!wait;
      if (bar.disabled !== busy) bar.disabled = lock.disabled = busy;
      if (menu.disabled !== !!drag)
        menu.disabled = players.disabled = checkpoint.disabled = !!drag;
      const face =
        t("Putt", "Golpear") + " " + Math.round((power / 15) * 100) + "%";
      if (swing.textContent !== face) swing.textContent = face;
      const disabled = busy || power < 0.6;
      if (swing.disabled !== disabled) swing.disabled = disabled;
      const motion = ctx.reducedMotion ? 0 : time;
      level.animate(motion, b.lit);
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
      if (club.panel.open) club.close();
      if (drag) {
        power = oldPower;
        angle = oldAngle;
      }
      drag = undefined;
      turning = 0;
    },
    resume() {},
    destroy() {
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
