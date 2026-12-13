import { Plume } from "./plume";
import { craft, mothership, crystal, hazard, nebula } from "./models";
import * as T from "three";
import { Model, dispose, light } from "../kit/scene";
import { q, svg, type GameContext, type Game } from "../kit/core";
import { Stick } from "../kit/stick";
import {
  Flight,
  survey,
  minerals,
  random,
  ships,
  upgrades,
  type Effect,
} from "./sim";
export async function create(ctx: GameContext): Promise<Game> {
  const { canvas, input, t, audio, hud } = ctx;
  const r = new T.WebGLRenderer({ canvas, antialias: true }),
    scene = new T.Scene(),
    cam = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 120);
  const lang = document.documentElement.lang === "es" ? 1 : 0;
  const stick = new Stick(canvas, 52 / ctx.sensitivity);
  scene.background = new T.Color(0x101132);
  light(scene, 0xd0dafa, 0xffb6c6);
  hud.innerHTML = `<div id="mining"><div id="cargo"><span></span><progress id="belt"></progress></div><div id="tip"></div><div class="dock"><button id="prev-part">${svg("left")}</button><button id="part"></button><button id="next-part">${svg("right")}</button></div><button id="return-base">${t("Return", "Volver")} ↗</button></div>`;
  const stats = q("#cargo span"),
    progress = q<HTMLProgressElement>("#belt"),
    tip = q("#tip"),
    dock = q(".dock"),
    back = q("#return-base"),
    part = q<HTMLButtonElement>("#part");
  const plume = new Plume();
  scene.add(plume.mesh);
  let announcedSurvey = false,
    kick = 0,
    trail = 0,
    timer = 0,
    yaw = 0,
    cx = 0,
    cz = 0;
  function message(s: string) {
    tip.textContent = s;
    timer = 2;
  }
  function effect(e: Effect, n: number) {
    if (e === "ore") {
      const a = flight.rocks[flight.target];
      plume.emit(a, minerals[n].color, ctx.reducedMotion ? 3 : 16);
      audio.noise(0.12, 0.12, 3600, (a.x - flight.x) / 3);
      audio.tone(440 + n * 70, 880, 0.16, 0.13, "triangle");
      if (flight.surveyBonus && !announcedSurvey) {
        announcedSurvey = true;
        message(
          t("Survey bonus", "Bono de estudio") +
            " +" +
            flight.surveyBonus +
            " cr",
        );
        audio.tone(660, 990, 0.28, 0.1, "sine", 0.13);
        audio.tone(990, 1320, 0.32, 0.08, "sine", 0.29);
      } else if (n === 3) {
        message(t("Prism discovered", "Prisma descubierto"));
        audio.tone(880, 1760, 0.4, 0.16, "sine", 0.08);
      }
      return;
    }
    if (e === "hit") {
      kick = ctx.reducedMotion ? 0 : 0.19;
      plume.emit(flight, 0xf04818, ctx.reducedMotion ? 3 : 22);
      audio.noise(0.36, 0.4, 800);
      audio.tone(158, 38, 0.29, 0.19, "triangle");
      message(t("Hull damaged", "Casco dañado"));
      return;
    }
    ctx.save({ ...flight.saved });
    if (e === "end" || e === "lost") {
      ctx.finish(
        n,
        flight.ship.name +
          " · " +
          flight.saved.delivered +
          " " +
          t("delivered", "entregados"),
        e === "end",
      );
      return;
    }
    audio.tone(320, 890, 0.4);
    if (e === "cache") {
      message(t("Lost relay · +36 cr", "Baliza perdida · +36 cr"));
      audio.tone(659, 1318, 0.49, 0.2, "sine", 0.17);
      plume.emit(flight, 0xffff9a, ctx.reducedMotion ? 3 : 18);
    }
    if (e === "advance") {
      field();
      message(flight.map.name[lang]);
    }
    if (e === "sell") {
      announcedSurvey = false;
      plume.emit(flight, 0x42fff1, ctx.reducedMotion ? 3 : 24);
      for (const [i, hz] of [440, 554, 660].entries())
        audio.tone(hz, hz, 0.38, 0.16, "sine", i * 0.085);
      const left = flight.map.target - flight.saved.earned;
      message(
        t("Sold", "Venta") +
          " +" +
          n +
          " cr" +
          (left > 0 ? " · " + left + t(" to next belt", " para avanzar") : ""),
      );
    }
    if (e === "purchase") {
      message(t("Upgraded", "Mejora lista"));
      scene.remove(ship);
      dispose(ship);
      ship = craft(flight.saved.hull);
      scene.add(ship);
    }
  }
  const flight = new Flight(ctx.seed, ctx.saved, effect);
  const relay = new T.Mesh(
    new T.TorusGeometry(0.83, 0.1, 6, 10),
    new T.MeshBasicMaterial({ color: 0xffff92 }),
  );
  scene.add(relay);
  const platform = mothership();
  const course = new T.Group();
  for (let j = 0; j < 3; j++) {
    const guide = new T.Mesh(
      new T.ConeGeometry(0.13, 0.32, 4).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0x99ffff }),
    );
    guide.position.set(0, 0.82, -1.68 - 0.54 * j);
    course.add(guide);
  }
  scene.add(course);
  const sky = nebula();
  scene.add(sky);
  let lastStats = "",
    lastLabel = "",
    lastHome = "";
  let ship = craft(flight.saved.hull);
  const rocks = new T.Group();
  const beam = new T.Mesh(
    new T.BoxGeometry(0.075, 0.075, 1),
    new T.MeshBasicMaterial({ color: 0x8bfffe }),
  );
  scene.add(platform, ship, rocks, beam);
  const stars = new Model(),
    rng = random(ctx.seed);
  for (let i = 0; i < 350; i++)
    stars.box(
      0xbbbaff,
      80 * rng() - 40,
      -6,
      80 * rng() - 40,
      0.085,
      0.051,
      0.084,
    );
  scene.add(stars.mesh());
  function field() {
    dispose(rocks);
    rocks.clear();
    for (const obj of flight.rocks) {
      const rock = crystal(
        rocks.children.length,
        minerals[obj.kind].color,
        obj.kind,
      );
      rock.position.set(obj.x, 0, obj.z);
      rocks.add(rock);
    }
    for (const f of flight.storms) rocks.add(hazard());
    sky.material.uniforms.sector.value = flight.saved.sector;
  }
  field();
  const rotate = (j: number) =>
    (flight.cursor = (flight.cursor + j + upgrades.length) % upgrades.length);
  q("#prev-part").setAttribute(
    "aria-label",
    t("Previous part", "Pieza anterior"),
  );
  q("#next-part").setAttribute("aria-label", t("Next part", "Pieza siguiente"));
  q("#prev-part").onclick = () => rotate(-1);
  q("#next-part").onclick = () => rotate(1);
  part.onclick = () => flight.purchase(upgrades[flight.cursor]);
  back.onclick = () => (flight.home = true);
  return {
    start() {
      message(
        input.method === "touch"
          ? t("Drag up to mine", "Arrastra hacia arriba para extraer")
          : t("Move up to mine · W / ↑", "Sube para extraer · W / ↑"),
      );
    },
    update(dt) {
      if (input.tap("boost")) flight.home = true;
      if (input.tap("ok") || input.tap("secondary")) part.click();
      if (input.tap("use") || input.tap("drift")) rotate(1);
      const x = stick.active
        ? stick.x
        : input.axisX || +input.down("right") - +input.down("left");
      const z = stick.active
        ? stick.y
        : input.axisY || +input.down("brake") - +input.down("gas");
      flight.update(x, z, dt);
      if (
        flight.target >= 0 &&
        tip.textContent ===
          t("Drag up to mine", "Arrastra hacia arriba para extraer")
      )
        timer = 0;
      trail -= dt;
      if (
        trail < 0 &&
        !ctx.reducedMotion &&
        Math.hypot(flight.vx, flight.vz) > 2
      ) {
        plume.emit(
          flight,
          flight.home ? 0xfab122 : 0x00fffe,
          2,
          -flight.vx * 0.37,
          -flight.vz * 0.37,
        );
        trail = 0.043;
      }
      timer -= dt;
      if (timer <= 0)
        tip.textContent =
          flight.cargo === flight.capacity
            ? flight.payout + " cr · " + t("Return to sell", "Vuelve a vender")
            : flight.signal < 7
              ? t("Lost signal nearby", "Señal cercana")
              : flight.cargo
                ? flight.payout +
                  " cr · " +
                  (flight.surveyBonus
                    ? t("Survey ✓", "Estudio ✓")
                    : t("Mix ores", "Mezcla minerales") +
                      " +" +
                      survey.rewardPerSector * (flight.saved.sector + 1))
                : "";
    },
    draw(dt) {
      const { x, z, target, saved } = flight;
      ship.position.set(x, 0.6, z);
      course.visible = !saved.delivered && flight.docked && !flight.cargo;
      if (course.visible && !ctx.reducedMotion)
        course.position.z = -0.18 * Math.sin(flight.timer * 4);
      if (Math.hypot(flight.vx, flight.vz) > 0.14)
        yaw = Math.atan2(-flight.vx, -flight.vz);
      const turn = yaw - ship.rotation.y;
      ship.rotation.y +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-16 * dt));
      const follow = ctx.reducedMotion ? 0 : 0.22;
      cx += (x + flight.vx * follow - cx) * (1 - Math.exp(-10 * dt));
      cz += (z + flight.vz * follow - cz) * (1 - Math.exp(-10 * dt));
      kick = Math.max(0, kick - dt);
      const jolt = kick * Math.sin(99 * flight.timer);
      cam.position.set(cx + jolt, 27, cz + 14);
      cam.lookAt(cx + jolt, 0, cz);
      plume.update(dt);
      rocks.children.forEach((m, i) => {
        const a = flight.rocks[i];
        if (a) {
          m.visible = a.rest <= 0;
          m.rotation.y = i * 2.39 + Math.sin(flight.timer + i) * 0.26;
          m.scale.setScalar(a.size);
        } else {
          const f = flight.storms[i - flight.rocks.length];
          m.position.set(f.x, 0, f.z);
          m.rotation.y += dt * 1.2;
        }
      });
      beam.visible = target >= 0;
      if (target >= 0) {
        beam.scale.x = 1.4 + Math.sin(flight.timer * 26) * 0.45;
        beam.material.depthTest = false;
        beam.renderOrder = 3;
        const a = flight.rocks[target];
        beam.position.set((x + a.x) / 2, 0.7, (z + a.z) / 2);
        beam.scale.z = Math.hypot(x - a.x, z - a.z);
        beam.rotation.y = Math.atan2(x - a.x, z - a.z);
      }
      relay.visible = flight.signal < 5;
      if (relay.visible) {
        relay.position.set(flight.vault.x, 0.6, flight.vault.z);
        relay.rotation.set(-1.02, 0, flight.timer);
      }
      const status = `<b>${flight.map.name[lang]}</b> · ${saved.earned}/${flight.map.target}<br>${flight.cargo}/${flight.capacity} · ${saved.bank} cr · ${"◆".repeat(flight.hp)}`;
      if (lastStats !== status) {
        stats.innerHTML = lastStats = status;
        progress.max = flight.map.target;
        progress.value = saved.earned;
        progress.setAttribute("aria-label", flight.map.name[lang]);
      }
      const route =
        (flight.home ? t("Docking", "En ruta") : t("Return", "Volver")) +
        " · " +
        Math.ceil(Math.hypot(x, z)) +
        " " +
        ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
          (Math.round((Math.atan2(-x, z) * 4) / Math.PI) + 8) % 8
        ];
      if (lastHome !== route) back.textContent = lastHome = route;
      dock.hidden = !flight.docked;
      back.hidden = flight.docked;
      const k = upgrades[flight.cursor],
        cost = flight.price(k);
      const label =
        (k === "hull"
          ? (ships[saved.hull + 1] ?? flight.ship).name
          : [t("Cargo", "Bodega"), t("Laser", "Láser"), t("Thruster", "Motor")][
              flight.cursor
            ] +
            " " +
            Math.min(saved[k] + 1, 3)) +
        " · " +
        (isFinite(cost) ? cost + " cr" : "MAX");
      if (lastLabel !== label) {
        part.textContent = lastLabel = label;
        if (timer <= 0 && flight.docked && saved.delivered)
          message(
            [
              t("+2 cargo slots", "+2 espacios"),
              t("Faster mining", "Extrae más rápido"),
              t("Higher speed", "Mayor velocidad"),
              t("New hull", "Nueva nave"),
            ][flight.cursor],
          );
      }
      part.disabled = saved.bank < cost;
      r.render(scene, cam);
    },
    resize(dpr) {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        y = Math.max(8, (8 * h) / w);
      cam.top = y;
      cam.bottom = -y;
      cam.right = (y * w) / h;
      cam.left = -cam.right;
      cam.updateProjectionMatrix();
      r.setPixelRatio(Math.min(devicePixelRatio, dpr));
      r.setSize(w, h, false);
    },
    pause() {
      stick.reset();
    },
    resume() {},
    destroy() {
      stick.destroy();
      plume.mesh.dispose();
      dispose(scene);
      r.dispose();
      r.forceContextLoss();
    },
    snapshot: () => ({
      x: flight.x,
      z: flight.z,
      hp: flight.hp,
      cargo: flight.cargo,
      ...flight.saved,
      calls: r.info.render.calls,
    }),
  };
}
