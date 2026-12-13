import { Guide } from "./guide";
import { ribbon, medal, worldEnd } from "./round";
import { courseName } from "./worlds";
declare const __QA__: boolean;
import * as T from "three";
import { Shore } from "../kit/island";
import { q, type GameContext, type Game } from "../kit/core";
import { dispose } from "../kit/scene";
import { course } from "./course";
import {
  holes,
  shotLimit,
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
          mode === 1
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
  let index = single
      ? (ctx.seed - 1 + holes.length) % holes.length
      : __QA__ && !ctx.room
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
  let h = holes[index],
    b = ball(h.start),
    origin: Point = h.start,
    level = course(h, index);
  const totals = [0, 0],
    stars = [0, 0];
  view.scene.add(level.root);
  hud.innerHTML = `<div class="course"><div class="tag" id="stroke"></div><div class="tee"><button id="players"></button><button id="golfSkin"></button><button id="checkpoint"></button></div><div class="courseName"></div><span id="gmsg" role="status"></span><div class="putt"><div id="advice"><div id="shotCue"></div><div id="help"></div></div><progress max="15"></progress><button id="swing">${t("Putt", "Golpear")}</button></div></div>`;
  const label = q("#stroke"),
    players = q<HTMLButtonElement>("#players"),
    msg = q("#gmsg"),
    controls = q(".putt"),
    help = q("#help"),
    cue = q("#shotCue"),
    bar = q<HTMLProgressElement>(".putt progress"),
    swing = q<HTMLButtonElement>("#swing");
  bar.setAttribute("aria-label", t("Shot power", "Fuerza del tiro"));
  const instructions = t("Drag back to aim", "Arrastra para apuntar");
  const skins = [0xfffdf3, 0xff7042, 0xffc519, 0xef51e2, 0x39eaff];
  const skin = q<HTMLButtonElement>("#golfSkin"),
    checkpoint = q<HTMLButtonElement>("#checkpoint");
  let paint = ctx.saved.skin || 0;
  const unlocked = () => {
    const cleared = holes.filter((_, i) => !!ctx.saved["hole" + i]).length;
    const parTour = holes.every(
      (h, i) => ctx.saved["hole" + i] > 0 && ctx.saved["hole" + i] <= h.par,
    );
    return 1 + [1, 6, 12].filter((n) => cleared >= n).length + Number(parTour);
  };
  skin.onclick = () => {
    paint = (paint + 1) % unlocked();
    ctx.save({ skin: paint });
    ui();
  };
  let resumed = false;
  checkpoint.onclick = () => {
    if (ctx.saved.resume > 0 && ctx.saved.resume < holes.length) {
      resumed = true;
      index = ctx.saved.resume - 1;
      stars[0] = ctx.saved.stars || 0;
      totals[0] = ctx.saved.strokes || 0;
      next();
    }
  };
  function ui() {
    label.innerHTML = `${t("Hole", "Hoyo")} ${index + 1}/${holes.length} · Par ${h.par}<br>${count === 2 ? "P" + (player + 1) + " · " : ""}${strokes} ${strokes === 1 ? t("stroke", "golpe") : t("strokes", "golpes")} · ★ ${stars[player]}`;
    const record = ctx.saved["hole" + index];
    const info = h.portal
      ? t("Purple → gold", "Morado → dorado")
      : h.ferry
        ? t("Time the ferry", "Cruza en la balsa")
        : h.fan
          ? t("Arrows push the ball", "El viento desvía la bola")
          : h.ramp
            ? t("Uphill • add power", "Pendiente • más potencia")
            : "";
    q(".courseName").innerHTML =
      courseName(index, t) +
      (record
        ? "<small>" + t("Best", "Récord") + " " + record + "</small>"
        : info
          ? "<small>" + info + "</small>"
          : "");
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
      count !== 1 ||
      index !== 0 ||
      !!strokes ||
      !ctx.saved.resume;
    checkpoint.textContent =
      t("Resume", "Seguir") + " · " + (1 + (ctx.saved.resume || 0));
    players.hidden =
      !!ctx.variant || !!ctx.room || index > 0 || strokes > 0 || player > 0;
  }
  players.onclick = () => {
    count = 3 - count;
    ui();
  };
  function aim() {
    angle = Math.atan2(h.goal[0] - b.x, b.z - h.goal[1]);
    power = limit(
      Math.sqrt(8.6 * Math.hypot(h.goal[0] - b.x, h.goal[1] - b.z)),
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
    if (!mine() || pending || rolling || wait || power < 0.6) return;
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
    hit(b, angle, power);
    rolling = true;
    shotTime = time;
    strokes++;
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
        !mine() ||
        pending ||
        rolling ||
        wait ||
        !e.isPrimary ||
        e.button !== 0
      )
        return;
      if (drag) return;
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
        if (power < 0.6) aim();
        else launch();
      }
    },
    opts,
  );
  function cancelAim(event: PointerEvent) {
    if (!drag || event.pointerId !== dragID) return;
    aim();
    drag = undefined;
  }
  canvas.addEventListener("pointercancel", cancelAim, opts);
  canvas.addEventListener("lostpointercapture", cancelAim, opts);
  function complete(sunk: boolean) {
    const award = sunk ? limit(h.par - strokes + 3, 1, 3) : 0;
    stars[player] += award;
    totals[player] += strokes;
    const key = "hole" + index;
    const before = unlocked();
    const improved = mine() && !!ctx.saved[key] && strokes < ctx.saved[key];
    if (mine() && sunk && strokes < (ctx.saved[key] || 99))
      ctx.save({ [key]: strokes });
    if (sunk) {
      burst(b.x, b.z, 0);
      audio.noise(0.09, 0.13, 900, b.x / 4);
    }
    const reward = unlocked() > before;
    msg.classList.toggle("gold", sunk);
    msg.classList.toggle("animate", sunk && !ctx.reducedMotion);
    if (sunk) {
      msg.innerHTML = ribbon(t, index, strokes, award, reward, improved);
      const flourish = worldEnd(index) || strokes === 1;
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
      msg.textContent = t("Stroke limit", "Límite de golpes");
      audio.tone(311, 155, 0.34, 0.11, "triangle");
    }
    if (ctx.room && mine()) ctx.room.send({ type: "turn", player: 1 - player });
    wait = 1.35;
    rolling = false;
    ui();
  }
  function next() {
    if (single) {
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
    player = (player + 1) % count;
    if (!player) index++;
    if (count === 1 && !ctx.variant)
      ctx.save({
        resume: index % holes.length,
        stars: stars[0],
        strokes: totals[0],
      });
    if (index === holes.length) {
      const summary = totals
        .slice(0, count)
        .map(
          (n, i) =>
            (count === 2 ? "P" + (i + 1) + " · " : "") + medal(t, n, stars[i]),
        )
        .join("<br>");
      msg.textContent = "";
      ctx.finish(
        ctx.room ? stars[ctx.room.seat] : Math.max(...stars),
        summary,
        true,
      );
      return;
    }
    view.scene.remove(level.root);
    dispose(level.root);
    msg.classList.remove("gold", "animate");
    h = holes[index];
    level = course(h, index);
    view.scene.add(level.root);
    b = ball(h.start);
    strokes = 0;
    msg.textContent = "";
    aim();
    ui();
  }
  return {
    replay: () => ({ seed: ctx.seed, level: single ? 2 : 1 }),
    recordKey: () => (single ? "dailyHole" + index : "best"),
    canChallenge: () => count === 1 && !resumed && !ctx.room,
    start() {
      aim();
      ui();
    },
    update(dt) {
      time += dt;
      fx = Math.max(0, fx - dt * (fxMode === 0 ? 1 : 2.2));
      if (rolling || wait) {
        input.tap("boost");
        input.tap("ok");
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
      const before = b.warp;
      const result = advance(h, b, time);
      if (before !== b.warp) {
        burst(b.x, b.z, 2);
        audio.noise(0.27, 0.23, 1280);
        audio.tone(223, 1190, 0.39, 0.2, "triangle");
      }
      if (result === "water") {
        burst(b.x, b.z, 1);
        audio.noise(0.39, 0.33, 1440, b.x / 4);
      }
      if (result === "bounce") audio.noise(0.09, 0.13, 1870, b.x / 4);
      if (result === "bounce")
        audio.tone(240 + 12 * Math.hypot(b.vx, b.vz), 90, 0.09, 0.13);
      if (result === "cup") {
        b = ball(h.goal);
        complete(true);
      } else if (
        result === "water" ||
        time - shotTime > shotLimit ||
        result === "rest"
      ) {
        if (result !== "rest") {
          b = ball(origin);
          msg.textContent =
            result === "water"
              ? t("Splash!", "¡Al agua!")
              : t("Try again", "Otra vez");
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
      sphere.visible = shadow.visible = !wait;
      sphere.position.set(b.x, y + 0.245, b.z);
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
      const advice = !mine()
        ? t("Other player’s turn", "Turno del rival")
        : drag
          ? power < 0.6
            ? t("Drag farther", "Estira un poco más")
            : t("Release to hit", "Suelta para golpear")
          : input.method === "keyboard"
            ? t(
                "← → Aim · ↑ ↓ Power · Space",
                "← → Apunta · ↑ ↓ Fuerza · Espacio",
              )
            : input.method === "pad"
              ? t("Stick · A to hit", "Stick · A para tirar")
              : instructions;
      const hint = !guide.group.visible
        ? ""
        : power < 0.6
          ? ""
          : guide.landing === "water"
            ? t("Water ahead", "Riesgo de agua")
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
      if (bar.value !== power) bar.value = power;
      const face =
        t("Putt", "Golpear") + " " + Math.round((power / 15) * 100) + "%";
      if (swing.textContent !== face) swing.textContent = face;
      const disabled = pending || !mine() || rolling || !!wait || power < 0.6;
      if (swing.disabled !== disabled) swing.disabled = disabled;
      level.rotor.rotation.z = time * 0.74;
      view.draw(time);
    },
    resize(dpr) {
      view.resize(dpr);
    },
    pause() {
      if (drag) aim();
      drag = undefined;
      turning = 0;
    },
    resume() {},
    destroy() {
      leave?.();
      scope.abort();
      guide.dots.dispose();
      flecks.dispose();
      view.destroy();
    },
    snapshot: () => ({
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
