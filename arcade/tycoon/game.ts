import { lagoon, lantern } from "./lagoon";
import * as T from "three";
import { Shore } from "../kit/island";
import { dispose } from "../kit/scene";
import { q, svg, type GameContext, type Game } from "../kit/core";
import {
  cap,
  exportValue,
  plans,
  tick,
  restore,
  buy,
  canBuy,
  harvest,
} from "./sim";
import { land, boat, sailor, reefs } from "./model";
export async function create(ctx: GameContext): Promise<Game> {
  const { input, hud, canvas, t, save, audio } = ctx;
  const { town: s, away } = restore(ctx.saved, Date.now());
  const view = new Shore(canvas, 22, 21, 0.68, 0.48);
  view.foam.visible = false;
  view.waves.fragmentShader = lagoon;
  view.scene.add(reefs());
  function frame(dpr: number) {
    const wide = canvas.clientWidth / canvas.clientHeight > 1.25;
    view.span = wide ? 15 + s.land * 1.25 : 21 + s.land;
    view.width = 15.1 + s.land * 1.82;
    view.resize(dpr);
    // Reserve the right third for the dock on landscape phones.
    const c = view.camera;
    const shift = wide ? (c.right - c.left) * 0.104 : 0;
    c.left += shift;
    c.right += shift;
    if (!wide) {
      c.top -= 1.25;
      c.bottom -= 1.25;
    }
    c.updateProjectionMatrix();
  }
  let island = land(s),
    time = 0,
    flash = 0,
    cursor = 0;
  const boatModel = boat(),
    crew = Array.from({ length: 6 }, sailor);
  const lamp = new T.Mesh(
    new T.SphereGeometry(0.5),
    new T.MeshBasicMaterial({ color: 0xfff6a2 }),
  );
  lamp.position.set(4.4, 4, -1);
  const beam = lantern();
  view.scene.add(island, boatModel, lamp, beam, ...crew);
  const i = document.documentElement.lang === "es" ? 1 : 0;
  const names = {
    wood: t("Logs", "Troncos"),
    boards: t("Boards", "Tablas"),
    shells: t("Shells", "Conchas"),
  };
  hud.innerHTML = `<div class="islandBar"></div><div id="earned" aria-live="polite"></div>
 <div class="islandActions"><div id="mission"></div><div class="choices"><button id="prev" aria-label="${t("Previous", "Anterior")}">${svg("left")}</button><div id="plan"></div><button id="next" aria-label="${t("Next", "Siguiente")}">${svg("right")}</button></div>
 <div class="choices"><button id="gather"></button><button id="build"></button></div></div>`;
  const bar = q(".islandBar"),
    notice = q("#earned"),
    gather = q<HTMLButtonElement>("#gather"),
    build = q<HTMLButtonElement>("#build"),
    plan = q("#plan"),
    mission = q("#mission");
  const available = () => plans.filter((p) => p.unlock(s) && s[p.id] < p.limit);
  function select() {
    const list = available();
    cursor = Math.max(
      0,
      list.findIndex((p) => !s[p.id]),
    );
  }
  function show(label: string, seconds = 1.55) {
    notice.textContent = label;
    flash = seconds;
  }
  const route = plans.filter((p) => p.id !== "garden" && p.id !== "fleet");
  let celebration = 0;
  function refresh() {
    const list = available(),
      p = list[cursor];
    bar.innerHTML = Object.entries(names)
      .map(
        ([key, name]) =>
          `<span>${name}<b>${s[key as keyof typeof names]}</b></span>`,
      )
      .join("");
    gather.textContent = t("Gather", "Recolectar") + " +" + (2 + s.land * 2);
    for (const key of ["#prev", "#next"])
      q<HTMLButtonElement>(key).disabled = list.length <= 1;
    if (s.beacon) {
      mission.textContent =
        t("Lighthouse", "Faro") +
        " · " +
        exportValue(s) +
        " " +
        t("shells/trip", "conchas/viaje") +
        " · " +
        s.shipments +
        " " +
        t("shipments", "envíos");
    } else {
      const index = route.findIndex(
        (item) => s[item.id] < (item.id === "land" ? item.limit : 1),
      );
      const names = i
        ? ["Equipo", "Tablas", "Puerto", "Tierra", "Faro"]
        : ["Crew", "Mill", "Port", "Land", "Light"];
      mission.innerHTML =
        '<div class="flow">' +
        route
          .map(
            (item, j) =>
              '<span class="step ' +
              (j < index ? "built" : j === index ? "next" : "") +
              '">' +
              (j < index ? "✓ " : "") +
              names[j] +
              "</span>",
          )
          .join(" › ") +
        "</div>";
    }
    if (!p) {
      plan.textContent = t("All upgrades complete", "Todas las mejoras listas");
      build.hidden = true;
      return;
    }
    plan.innerHTML = `<b>${p.label[i]} · ${s[p.id] + 1}/${p.limit}</b><small>${p.effect[i]}</small>`;
    build.textContent =
      (canBuy(s, p) ? "✓ " : "") +
      Object.entries(p.cost(s))
        .map(([key, n]) => n + " " + names[key as keyof typeof names])
        .join(" + ");
    build.disabled = !canBuy(s, p);
    build.setAttribute("aria-label", p.label[i] + " · " + build.textContent);
  }
  function rotate(n: number) {
    const len = available().length;
    if (!len) return;
    cursor = (cursor + n + len) % len;
    refresh();
    audio.tone(390, 500, 0.08);
  }
  q("#prev").onclick = () => rotate(-1);
  q("#next").onclick = () => rotate(1);
  function collect() {
    harvest(s);
    refresh();
    save(s);
    audio.tone(240 + Math.min(s.wood, 45) * 6, 610, 0.14, 0.15, "triangle");
    show("+" + (2 + s.land * 2) + " " + names.wood, 0.62);
  }
  const scope = new AbortController();
  canvas.addEventListener("pointerdown", collect, { signal: scope.signal });
  gather.onclick = collect;
  build.onclick = () => {
    const p = available()[cursor];
    if (!p || !buy(s, p)) return;
    select();
    refresh();
    save(s);
    view.scene.remove(island);
    dispose(island);
    island = land(s);
    view.scene.add(island);
    frame(view.renderer.getPixelRatio());
    if (p.id === "beacon") {
      celebration = 4.5;
      notice.classList.add("celebrate");
      show(
        t("The bay is lit! Exports ×2", "¡Faro encendido! Ventas ×2"),
        celebration,
      );
      for (const [j, note] of [659, 830, 988, 1318].entries())
        audio.tone(note, note, 0.66, 0.13, "triangle", 0.43 + j * 0.13);
    } else if (p.id === "fleet") {
      show(
        t("Route open!", "¡Ruta abierta!") +
          " · " +
          exportValue(s) +
          " " +
          t("shells/trip", "conchas/viaje"),
      );
      audio.tone(390, 440, 0.4, 0.12, "triangle", 0.4);
      audio.tone(585, 660, 0.48, 0.12, "triangle", 0.45);
    } else show(p.label[i] + " ✓");
    for (let j = 0; j < 4; j++)
      audio.tone(
        290 * 1.26 ** j,
        315 * 1.26 ** j,
        0.27,
        0.2,
        "sine",
        j * 0.095,
      );
  };
  function advance() {
    const seconds = Math.floor((Date.now() - s.last) / 1000);
    if (seconds > 0) {
      const shipped = s.shipments;
      tick(s, Math.min(cap, seconds));
      const n = s.shipments - shipped;
      if (n > 0) {
        if (flash <= 0 && n < 20) {
          show("+" + exportValue(s) * n + " " + names.shells, 1.2);
          audio.tone(510, 710, 0.23, 0.09);
        }
        if (s.shipments > (ctx.saved.best || 0)) save({ best: s.shipments });
      }
      if (seconds > cap) s.last = Date.now();
      refresh();
      save(s);
    }
  }
  return {
    start() {
      if (s.shipments > (ctx.saved.best || 0)) save({ best: s.shipments });
      select();
      refresh();
      save(s);
      if (away > 30 && s.crew)
        show(
          t("Production while away", "Producción en tu ausencia") +
            " · " +
            (away > 60 ? Math.floor(away / 60) + " min" : away + " s"),
          4,
        );
      else if (!s.crew)
        show(
          t(
            "Tap the island to gather logs",
            "Toca la isla para juntar troncos",
          ),
          4,
        );
    },
    update(dt) {
      time += dt;
      flash -= dt;
      if (flash <= 0 && notice.textContent) notice.textContent = "";
      if (celebration > 0) {
        celebration -= dt;
        if (celebration <= 0) notice.classList.remove("celebrate");
      }
      advance();
      if (input.tap("left")) rotate(-1);
      if (input.tap("right")) rotate(1);
      if (input.tap("boost")) collect();
      if (input.tap("ok") || input.tap("secondary")) build.click();
    },
    draw() {
      const r = 4.65 + s.land * 0.91;
      boatModel.position.set(
        Math.cos(time * 0.13 + 1.43) * (r + 3.7),
        -1.67 + 0.11 * Math.sin(time * 2.2),
        Math.sin(time * 0.13 + 1.43) * (r + 3.7),
      );
      boatModel.rotation.y = -time * 0.13 + 0.14;
      boatModel.rotation.z = 0.08 * Math.sin(time * 1.23);
      beam.visible = lamp.visible = !!s.beacon;
      beam.rotation.y = ctx.reducedMotion ? 0.2 : time * 0.84;
      if (s.beacon) beam.material.opacity = celebration > 0 ? 0.38 : 0.17;
      lamp.scale.setScalar(1.03 + 0.09 * Math.cos(time * 4));
      for (let n = 0; n < crew.length; n++) {
        const person = crew[n];
        person.visible = n < s.crew;
        const phase = time * 0.72 + 1.8 * n;
        person.position.set(
          0.38 * Math.sin(phase * 2) + 0.27 * ((n % 3) - 1),
          0.09 + 0.07 * Math.abs(Math.sin(time * 7 + n)),
          0.6 + Math.sin(phase) * (r - 0.37),
        );
        person.rotation.y = Math.cos(phase) < 0 ? Math.PI : 0;
        person.rotation.z = 0.12 * Math.sin(time * 7 + n);
      }
      view.draw(ctx.reducedMotion ? 0 : time);
    },
    resize(dpr) {
      frame(dpr);
    },
    pause() {
      save(s);
    },
    resume() {
      advance();
    },
    destroy() {
      scope.abort();
      save(s);
      view.destroy();
    },
    snapshot: () => ({ ...s }),
  };
}
