import * as T from "three";
import { Shore } from "../kit/island";
import { q, type GameContext, type Game } from "../kit/core";
import { dispose } from "../kit/scene";
import { course } from "./course";
import {
  holes,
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
  const path = new T.InstancedMesh(
    new T.SphereGeometry(0.085, 8, 6),
    new T.MeshBasicMaterial({ color: 0xfff7cc }),
    38,
  );
  path.frustumCulled = false;
  view.scene.add(sphere, shadow, path);
  let index = 0,
    player = 0,
    count = 1,
    strokes = 0,
    time = 0,
    wait = 0,
    power = 9,
    angle = 0,
    rolling = false,
    drag: Point | undefined,
    shotTime = 0;
  let h = holes[index],
    b = ball(h.start),
    origin: Point = h.start,
    level = course(h, index);
  const totals = [0, 0],
    stars = [0, 0];
  view.scene.add(level.root);
  hud.innerHTML = `<div class="course"><div class="tag" id="stroke"></div><button id="players"></button><span id="gmsg"></span><div class="putt"><div id="help"></div><progress max="15"></progress><button id="swing">${t("Putt", "Golpear")}</button></div></div>`;
  const label = q("#stroke"),
    players = q<HTMLButtonElement>("#players"),
    msg = q("#gmsg"),
    help = q("#help"),
    bar = q<HTMLProgressElement>(".putt progress"),
    swing = q<HTMLButtonElement>("#swing");
  const instructions = t(
    "Pull back to aim · Release to hit",
    "Arrastra hacia atrás y suelta",
  );
  function ui() {
    label.innerHTML = `${t("Hole", "Hoyo")} ${index + 1}/9 · Par ${h.par}<br>${count === 2 ? "P" + (player + 1) + " · " : ""}${strokes} ${t("strokes", "golpes")} · ★ ${stars[player]}`;
    players.textContent =
      count === 1
        ? t("+ Add player", "+ Otro jugador")
        : t("2 players · Undo", "2 jugadores · Quitar");
    players.hidden = index > 0 || strokes > 0 || player > 0;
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
  function launch() {
    if (rolling || wait || power < 0.6) return;
    origin = [b.x, b.z];
    hit(b, angle, power);
    rolling = true;
    shotTime = time;
    strokes++;
    msg.textContent = "";
    ui();
    audio.tone(590, 88, 0.13, 0.3, "triangle");
  }
  swing.onclick = launch;
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (rolling || wait) return;
      canvas.setPointerCapture(e.pointerId);
      drag = [e.clientX, e.clientY];
      power = 0;
    },
    opts,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!drag) return;
      const horizontal = drag[0] - e.clientX,
        vertical = e.clientY - drag[1];
      angle = Math.atan2(horizontal, vertical / Math.sin(view.tilt));
      power = limit(
        (Math.hypot(horizontal, vertical) * 15) /
          Math.min(166, innerWidth * 0.34, innerHeight * 0.25),
        0,
        15,
      );
    },
    opts,
  );
  canvas.addEventListener(
    "pointerup",
    () => {
      if (drag) {
        drag = undefined;
        if (power < 0.6) aim();
        else launch();
      }
    },
    opts,
  );
  canvas.addEventListener(
    "pointercancel",
    () => {
      drag = undefined;
    },
    opts,
  );
  function complete(sunk: boolean) {
    const award = sunk ? limit(h.par - strokes + 3, 1, 3) : 0;
    stars[player] += award;
    totals[player] += strokes;
    const key = "hole" + index;
    if (sunk && strokes < (ctx.saved[key] || 99)) ctx.save({ [key]: strokes });
    msg.textContent = sunk
      ? "★".repeat(award) + " · " + strokes + " " + t("strokes", "golpes")
      : t("Stroke limit", "Límite de golpes");
    for (let i = 0; i <= award; i++)
      audio.tone(
        392 * 1.26 ** i,
        392 * 1.26 ** i,
        0.35,
        0.26,
        "sine",
        i * 0.105,
      );
    wait = 1.65;
    rolling = false;
    ui();
  }
  function next() {
    player = (player + 1) % count;
    if (!player) index++;
    if (index === holes.length) {
      const summary = totals
        .slice(0, count)
        .map(
          (n, i) =>
            "P" +
            (i + 1) +
            " · " +
            n +
            " " +
            t("strokes", "golpes") +
            " · ★ " +
            stars[i],
        )
        .join("<br>");
      ctx.finish(Math.max(...stars), summary);
      return;
    }
    view.scene.remove(level.root);
    dispose(level.root);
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
    start() {
      aim();
      ui();
    },
    update(dt) {
      time += dt;
      if (rolling || wait) {
        input.tap("boost");
        input.tap("ok");
      }
      if (wait) {
        wait = Math.max(0, wait - dt);
        if (!wait) next();
        return;
      }
      if (!rolling) {
        if (input.tap("secondary") && !players.hidden) players.click();
        angle += dt * 1.45 * (+input.down("right") - +input.down("left"));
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
      const result = advance(h, b, time);
      if (result === "bounce") audio.tone(310, 90, 0.09, 0.16);
      if (result === "cup") {
        b = ball(h.goal);
        complete(true);
      } else if (
        result === "water" ||
        time - shotTime > 8 ||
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
      path.count = 0;
      if (!rolling && !wait) {
        const preview = { ...b };
        hit(preview, angle, power);
        const m = new T.Matrix4();
        for (let i = 1; i <= 114; i++) {
          const result = advance(h, preview, time + i / 60);
          if (result === "water" || result === "cup" || result === "rest")
            break;
          if (i % 3 === 0)
            path.setMatrixAt(
              path.count++,
              m.makeTranslation(
                preview.x,
                height(h, preview.z) + 0.14,
                preview.z,
              ),
            );
        }
        path.instanceMatrix.needsUpdate = true;
      }
      help.textContent =
        input.method === "keyboard"
          ? t(
              "← → Aim · ↑ ↓ Power · Space",
              "← → Apunta · ↑ ↓ Fuerza · Espacio",
            )
          : input.method === "pad"
            ? t("Stick · A to hit", "Stick · A para tirar")
            : instructions;
      bar.value = power;
      swing.disabled = rolling || !!wait;
      level.rotor.rotation.z = time * 0.74;
      view.draw(time);
    },
    resize(dpr) {
      view.resize(dpr);
    },
    pause() {
      drag = undefined;
    },
    resume() {},
    destroy() {
      scope.abort();
      path.dispose();
      view.destroy();
    },
    snapshot: () => ({ index, strokes, stars, b, angle, power }),
  };
}
