import type { GameContext, Game } from "../kit/core";
import { ensureInteractiveStyle } from "../kit/game-style";
import { mount } from "../quick/runtime";
import type { Pen } from "../quick/art";
import { Courier } from "./rules";
import { paintCity } from "./view";
import {
  routes,
  scoreKey,
  stars,
  available,
  districts,
  warning,
  type Route,
} from "./city";
import { selected, restore, record } from "./storage";
import listing from "./listing.json";

export class Play extends Courier {
  reduced = false;
  paint(c: Pen) {
    paintCity(c, this, this.reduced);
  }
}
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, t, saved, input, variant } = ctx;
  const map = document.createElement("section");
  map.className = "tx-map";
  map.hidden = true;
  hud.append(map);
  await ensureInteractiveStyle(listing.id, map);
  const g = new Play(ctx.seed, t, "#ffda61");
  g.reduced = ctx.reducedMotion;
  g.select(variant ? undefined : selected(saved));
  if (!ctx.restart) restore(g, saved);
  else if (!variant && g.delivery) ctx.save(record(g, saved));
  const base = mount(ctx, g, () => saved[scoreKey(g.delivery)] || 0);
  const root = hud.querySelector<HTMLElement>(".quick-play")!;
  root.classList.add("tx");
  const title = root.querySelector("h2")!;
  const bar = document.createElement("div");
  bar.className = "tx-bar";
  const open = document.createElement("button");
  open.className = "tx-open";
  open.textContent = t("Routes", "Rutas") + "  ›";
  open.hidden = !!variant;
  const place = document.createElement("span");
  bar.append(place, open);
  root.append(bar);
  const tip = document.createElement("div");
  tip.className = "tx-help";
  tip.innerHTML =
    "<i>↑</i> " +
    t("Clear landing", "Paso libre") +
    "<i>×</i> " +
    t("Danger", "Peligro");
  root.append(tip);
  function heading() {
    title.textContent = g.delivery
      ? t("Delivery ", "Entrega ") + g.delivery + " / " + routes.length
      : t("Endless", "Infinito");
    place.textContent =
      t(districts[g.route.zone].name[0], districts[g.route.zone].name[1]) +
      (g.delivery
        ? "  " +
          "★".repeat(stars(saved, g.delivery)) +
          "☆".repeat(3 - stars(saved, g.delivery))
        : "  ·  " + g.meters + " m");
  }
  let tracked = g.changed,
    lastSection = g.section;
  function save() {
    if (!variant && g.delivery && tracked !== g.changed) {
      tracked = g.changed;
      ctx.save(record(g, saved));
    }
  }
  function close() {
    if (map.hidden) return false;
    input.reset();
    map.hidden = true;
    root.inert = false;
    open.focus({ preventScroll: true });
    return true;
  }
  function select(route?: Route) {
    close();
    if (g.delivery === (route?.id ?? 0)) return;
    save();
    g.select(route);
    restore(g, saved);
    ctx.save({ crossRoute: g.delivery });
    tracked = g.changed;
    lastSection = 0;
    heading();
  }
  function show() {
    if (variant || g.over || !map.hidden || !input.playing) return;
    base.pause();
    input.reset();
    map.hidden = false;
    root.inert = true;
    const total = routes.reduce((n, r) => n + stars(saved, r.id), 0);
    map.innerHTML = `<div class="tx-card"><h3>${t("Delivery map", "Mapa de entregas")} <small>${total}/${routes.length * 3} ★</small></h3>
   <p>${t("Earn a star for delivery, both stamps and a flawless trip.", "Gana una estrella por entregar, otra por los dos sellos y otra por llegar sin golpes.")}</p>
   <div class="tx-routes"></div><div class="tx-actions"><button class="tx-endless">∞ ${t("Endless", "Infinito")}</button><button class="tx-close">${t("Back", "Volver")}</button></div></div>`;
    const grid = map.querySelector(".tx-routes")!;
    districts.forEach((zone, j) => {
      const label = document.createElement("span");
      label.textContent = t(zone.name[0], zone.name[1]);
      grid.append(label);
      routes.forEach((r, i) => {
        if (r.zone !== j) return;
        const btn = document.createElement("button");
        btn.dataset.route = String(r.id);
        btn.disabled = !available(saved, i);
        btn.setAttribute("aria-pressed", String(g.delivery === r.id));
        const n = stars(saved, r.id);
        btn.innerHTML =
          r.id +
          "<small>" +
          (btn.disabled ? "—" : "★".repeat(n) + "☆".repeat(3 - n)) +
          "</small>";
        btn.onclick = () => select(r);
        grid.append(btn);
      });
    });
    const endless = map.querySelector<HTMLButtonElement>(".tx-endless")!;
    endless.setAttribute("aria-pressed", String(!g.delivery));
    endless.onclick = () => select();
    map.querySelector<HTMLButtonElement>(".tx-close")!.onclick = close;
    map
      .querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      ?.focus({ preventScroll: true });
  }
  function navigate() {
    if (input.tap("secondary")) {
      close();
      return;
    }
    const d =
      input.tap("left") || input.tap("up") || input.tap("gas")
        ? -1
        : input.tap("right") || input.tap("down") || input.tap("brake")
          ? 1
          : 0;
    const confirm = input.tap("ok") || input.tap("boost");
    if (!d && !confirm) return;
    const buttons = Array.from(
      map.querySelectorAll<HTMLButtonElement>("button:enabled"),
    );
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (confirm) {
      buttons[i]?.click();
      return;
    }
    if (d) buttons[(i + d + buttons.length) % buttons.length]?.focus();
  }
  const bonus = document.createElement("small");
  bonus.className = "tx-bonus";
  root.querySelector("header div")!.append(bonus);
  let prev = -1;
  let alarm = false;
  open.onclick = show;
  heading();
  return {
    ...base,
    back: close,
    recordKey: () => scoreKey(g.delivery),
    canChallenge: () => !g.delivery,
    update(dt) {
      if (!map.hidden) {
        navigate();
        return;
      }
      if (!variant && input.tap("secondary")) {
        show();
        return;
      }
      base.update(dt);
      if (prev !== g.express) {
        prev = g.express;
        bonus.textContent = prev ? t("Express +", "Exprés +") + prev : "";
      }
      const approaching = g.lanes[g.row + 1];
      const alert = !!approaching && warning(approaching, g.clock);
      if (alert && !alarm && g.active && !g.over) {
        ctx.audio.tone(700, 700, 0.11, 0.085, "triangle");
        ctx.audio.tone(550, 550, 0.16, 0.08, "triangle", 0.14);
      }
      alarm = alert;
      save();
      if (g.section !== lastSection || (!g.delivery && g.changed !== tracked)) {
        lastSection = g.section;
        tracked = g.changed;
        heading();
      }
    },
    pause() {
      base.pause();
      save();
    },
    destroy() {
      save();
      map.remove();
      base.destroy();
    },
    panel(panel, kind) {
      if (!g.delivery || kind !== "end") return;
      const restart = panel.querySelector<HTMLButtonElement>("#restart")!;
      restart.textContent = t("Retry delivery", "Repetir entrega");
      if (!g.won) return;
      const next = routes[routes.indexOf(g.route) + 1];
      const button = document.createElement("button");
      button.className = "primary";
      button.id = "tx-next";
      restart.classList.remove("primary");
      button.textContent = next
        ? t("Next delivery", "Siguiente entrega") + " · " + next.id
        : t("Play endless", "Jugar sin fin");
      button.onclick = () => {
        ctx.save({ crossRoute: next?.id ?? 0 });
        restart.click();
      };
      restart.before(button);
    },
  };
}
