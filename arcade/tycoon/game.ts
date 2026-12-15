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
import { navigation } from "./navigation";
import { names as resourceNames, stock, icon, flag, earned } from "./journal";
import { voyages } from "./voyages";
import { land, boat, sailor, reefs, machinery } from "./model";
export async function create(ctx: GameContext): Promise<Game> {
  const { input, hud, canvas, t, save, audio } = ctx;
  const { town: s, away } = restore(ctx.saved, Date.now());
  const view = new Shore(canvas, 22, 21, 0.68, 0.48);
  view.foam.visible = false;
  view.waves.fragmentShader = lagoon;
  view.scene.add(reefs());
  function frame(dpr: number) {
    const wide = canvas.clientWidth / canvas.clientHeight >= 1.25;
    const narrow = wide && canvas.clientWidth < 760;
    view.span = wide ? 15 + s.land * 1.25 : 21 + s.land;
    const islandWidth = 15.1 + s.land * 1.82;
    view.width = islandWidth;
    if (narrow) {
      const space =
        canvas.clientWidth -
        hud.querySelector(".islandActions")!.getBoundingClientRect().width -
        16;
      view.width *= canvas.clientWidth / Math.max(1, space);
    }
    view.resize(dpr);
    // Reserve the right third for the dock on landscape phones.
    const c = view.camera;
    const shift = wide
      ? (c.right - c.left) *
        (narrow ? 0.5 * (1 - islandWidth / view.width) : 0.125)
      : 0;
    c.left += shift;
    c.right += shift;
    if (narrow) {
      const offset = (c.top - c.bottom) * 0.095;
      c.top += offset;
      c.bottom += offset;
    }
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
  const i = t("en", "es") === "es" ? 1 : 0;
  const labels = resourceNames(t);
  const compact = Intl.NumberFormat(i ? "es-MX" : "en", {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const names = { wood: labels[0], boards: labels[1], shells: labels[2] };
  const machines = machinery(view.scene);
  hud.innerHTML = `<div class="itDock">
 <button class="itMenu" data-do="Home" aria-label="${t("Main menu", "Menú principal")}">☰ <b>${t("My island", "Mi isla")}</b></button>
 <div class="islandBar">${stock.map((key, i) => `<span>${icon(i)}<small>${names[key]}</small><b>0</b></span>`).join("")}</div>
 <div id="earned" aria-live="polite"></div>
 <div class="islandActions">
 <div class="itTools"><button id="mission" data-do="Projects"></button><button id="itTrips" data-do="Charts">${flag}${t("Voyages", "Travesías")}</button></div>
 <div class="choices"><button id="prev" aria-label="${t("Previous", "Anterior")}">${svg("left")}</button><button id="plan" data-do="Projects"></button><button id="next" aria-label="${t("Next", "Siguiente")}">${svg("right")}</button></div>
 <div class="choices"><button id="gather"></button><button id="build"></button></div>
 </div></div><div class="itVeil" hidden></div>`;
  const bar = q(".islandBar"),
    notice = q("#earned"),
    gather = q<HTMLButtonElement>("#gather"),
    build = q<HTMLButtonElement>("#build"),
    plan = q("#plan"),
    mission = q("#mission");
  const available = () => plans.filter((p) => p.unlock(s) && s[p.id] < p.limit);
  const fields = Array.from(bar.querySelectorAll("b"));
  function remember() {
    save({ itProject: plans.indexOf(available()[cursor]) });
  }
  function select(preferred?: number) {
    const list = available();
    const wanted = preferred !== undefined ? plans[preferred] : undefined;
    const found = wanted ? list.indexOf(wanted) : -1;
    cursor =
      found >= 0
        ? found
        : Math.max(
            0,
            list.findIndex((p) => !s[p.id]),
          );
    remember();
  }
  function show(label: string, seconds = 1.55) {
    notice.classList.toggle("celebrate", celebration > 0);
    notice.textContent = label;
    flash = seconds;
  }
  const route = plans.filter((p) => p.id !== "garden" && p.id !== "fleet");
  let celebration = 0;
  function refresh() {
    const list = available(),
      p = list[cursor];
    fields.forEach((el, j) => {
      const value = s[stock[j]],
        label =
          value < 10000
            ? String(value)
            : compact.format(value).replace(/\s/g, "");
      if (el.textContent !== label) {
        el.textContent = label;
        el.title = String(value);
      }
    });
    gather.textContent = t("Gather", "Recolectar") + " +" + (2 + s.land * 2);
    for (const key of ["#prev", "#next"])
      q<HTMLButtonElement>(key).disabled = list.length <= 1;
    const step = route.findIndex(
      (x) => s[x.id] < (x.id === "land" ? x.limit : 1),
    );
    mission.textContent =
      step < 0
        ? "✓ " + t("Lighthouse", "Faro") + " · " + s.shipments
        : t("Projects", "Proyectos") + " · " + step + "/" + route.length;
    q("#itTrips").classList.toggle(
      "ready",
      Boolean(s.port) &&
        voyages.some((v) => s[v.gate] && !earned(ctx.saved, v)),
    );
    if (!p) {
      plan.innerHTML = `<b>${t("All upgrades complete", "Todas las mejoras listas")}</b><small>${exportValue(s)} ${t("shells per trip", "conchas por viaje")}</small>`;
      build.hidden = true;
      return;
    }
    build.hidden = false;
    const effect =
      p.id === "garden" && s.beacon
        ? t("Flowers and +2 shells per export", "Flores y +2 conchas por envío")
        : p.id === "port" && s.port
          ? t("Keeps 16 boards in reserve", "Reserva 16 tablas")
          : p.effect[i];
    const markup = `<b>${p.label[i]} · ${s[p.id] + 1}/${p.limit}</b><small>${effect}</small>`;
    if (plan.innerHTML !== markup) plan.innerHTML = markup;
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
    remember();
    refresh();
    audio.tone(390, 500, 0.08);
  }
  q("#prev").onclick = () => rotate(-1);
  q("#next").onclick = () => rotate(1);
  function collect() {
    if (!nav.inGame() || !input.playing) return;
    audio.noise(0.055, 0.062, 930);
    machines.chop();
    harvest(s);
    refresh();
    save(s);
    audio.tone(240 + Math.min(s.wood, 45) * 6, 610, 0.14, 0.15, "triangle");
    show("+" + (2 + s.land * 2) + " " + names.wood, 0.62);
  }
  const scope = new AbortController();
  canvas.addEventListener("click", collect, { signal: scope.signal });
  gather.onclick = collect;
  function rebuild() {
    celebration = flash = 0;
    notice.textContent = "";
    refresh();
    view.scene.remove(island);
    dispose(island);
    island = land(s);
    view.scene.add(island);
    frame(view.renderer.getPixelRatio());
  }
  const nav = navigation(
    ctx,
    s,
    (index) => {
      select(index);
      refresh();
    },
    rebuild,
  );
  build.onclick = () => {
    const p = available()[cursor];
    if (!nav.inGame() || !p || !buy(s, p)) return;
    select();
    save(s);
    rebuild();
    machines.build();
    audio.noise(0.14, 0.075, 620);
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
        if (flash <= 0 && n < 20 && nav.inGame()) {
          show("+" + exportValue(s) * n + " " + names.shells, 1.2);
          audio.tone(510, 710, 0.23, 0.09);
        }
        if (s.shipments > (ctx.saved.best || 0)) save({ best: s.shipments });
      }
      if (seconds > cap) s.last = Date.now();
      refresh();
      nav.syncStock();
      save(s);
    }
  }
  return {
    start() {
      if (s.shipments > (ctx.saved.best || 0)) save({ best: s.shipments });
      select(ctx.saved.itProject);
      nav.start();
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
      if (!ctx.reducedMotion) time += dt;
      machines.update(s, dt, time, ctx.reducedMotion, island);
      flash -= dt;
      if (flash <= 0 && notice.textContent) notice.textContent = "";
      if (celebration > 0) {
        celebration -= dt;
        if (celebration <= 0) notice.classList.remove("celebrate");
      }
      advance();
      if (nav.key()) return;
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
    panel: nav.panel,
    back: nav.back,
    pause() {
      nav.pause();
      save(s);
    },
    resume() {
      advance();
    },
    destroy() {
      scope.abort();
      nav.destroy();
      save(s);
      view.destroy();
    },
    snapshot: () => ({ ...s }),
  };
}
