import type { GameContext, Game } from "../kit/core";
import { challenge } from "../kit/daily";
import type { Listing } from "../kit/library";
import { ensureInteractiveStyle } from "../kit/game-style";
import { mount } from "../quick/runtime";
import type { Pen } from "../quick/art";
import { Courier } from "./rules";
import { paintCity } from "./view";
import {
  routes,
  scoreKey,
  stars,
  starTotal,
  suits,
  tuning,
  districts,
  warning,
} from "./city";
import { selected, loadPosition, record, storePosition } from "./storage";
import { menu } from "./menu";
import { adaptLegacyPause } from "../kit/pause";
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
  map.className = "tx-dialog";
  map.hidden = true;
  hud.append(map);
  await ensureInteractiveStyle(listing.id, map);
  map.classList.add("tx-map");
  const g = new Play(ctx.seed, t, "#ffda61");
  g.reduced = ctx.reducedMotion;
  g.legacy = !!variant && ctx.fixedLevel !== tuning.challengeEdition;
  const skin = saved.crossSuit;
  if (suits[skin]?.stars <= starTotal(saved)) g.suit = skin;
  g.select(variant ? undefined : selected(saved));
  loadPosition(g, saved, !!ctx.restart, !!variant);
  if (ctx.restart && !variant && g.delivery) ctx.save(record(g, saved));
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
  const home = document.createElement("button");
  home.className = "tx-main";
  home.textContent = "☰";
  home.setAttribute("aria-label", t("Main menu", "Menú principal"));
  bar.append(place, open, home);
  root.append(bar);
  const tip = document.createElement("div");
  tip.className = "tx-help";
  tip.innerHTML =
    "<i>↑</i> " +
    t("Clear landing", "Paso libre") +
    "<i>×</i> " +
    t("Danger", "Peligro");
  root.append(tip);
  // The shell passes only the seed for friend matches. Use its invitation
  // parser so the displayed target agrees with the results screen.
  function duelTarget() {
    if (variant !== "friend") return;
    const catalog: Listing[] = JSON.parse(document.body.dataset.games || "[]");
    const entry = catalog.find((item) => item.id === listing.id);
    const match = entry && challenge(entry, new URL(location.href));
    if (match?.kind === "friend" && match.seed === ctx.seed) return match.score;
  }
  const target = duelTarget();
  function heading() {
    title.textContent = g.delivery
      ? t("Delivery ", "Entrega ") + g.delivery + " / " + routes.length
      : t("Endless", "Infinito") +
        (target ? t(" · Beat ", " · Supera ") + target : "");
    place.textContent =
      t(districts[g.route.zone].name[0], districts[g.route.zone].name[1]) +
      (g.delivery
        ? "  " +
          "★".repeat(stars(saved, g.delivery)) +
          "☆".repeat(3 - stars(saved, g.delivery))
        : "  ·  " + g.meters + " m");
  }
  let tracked = g.changed,
    lastSection = g.section,
    elapsed = 0,
    grace = 0;
  const events = new AbortController(),
    opts = { signal: events.signal };
  ctx.canvas.tabIndex = -1;
  const ready = document.createElement("span");
  ready.className = "tx-ready";
  ready.hidden = true;
  ready.textContent = t("Get ready", "¡Prepárate!");
  place.after(ready);
  function save() {
    if (!variant && g.delivery && tracked !== g.changed)
      ctx.save(record(g, saved));
    tracked = g.changed;
    elapsed = 0;
    return storePosition(g, !!variant);
  }
  function select(id: number) {
    if (g.delivery === id) return;
    save();
    g.seed = ctx.seed;
    g.select(routes.find((r) => r.id === id));
    loadPosition(g, saved, false, false);
    ctx.save({ crossRoute: id });
    tracked = g.changed;
    lastSection = g.section;
    alarm = false;
    heading();
  }
  const nav = menu(
    ctx,
    g,
    map,
    root,
    () => {
      base.pause();
      return save();
    },
    () => {
      grace = g.active ? tuning.resumeGrace : 0;
      ctx.canvas.focus({ preventScroll: true });
    },
    select,
  );
  window.addEventListener("pagehide", save, opts);
  ctx.canvas.addEventListener(
    "pointerdown",
    () => {
      grace = 0;
    },
    opts,
  );
  for (const b of document.querySelectorAll<HTMLElement>(
    "#tools #audio,#tools #full",
  )) {
    b.addEventListener(
      "click",
      (e) => {
        if (e.detail && input.playing && !root.inert)
          ctx.canvas.focus({ preventScroll: true });
      },
      opts,
    );
  }
  const bonus = document.createElement("small");
  bonus.className = "tx-bonus";
  root.querySelector("header div")!.append(bonus);
  let prev = -1;
  let alarm = false;
  open.onclick = () => nav.show("routes");
  home.onclick = () => nav.show("home");
  heading();
  return {
    ...base,
    back: nav.back,
    start() {
      base.start();
      nav.start();
    },
    resume: nav.resume,
    replay: () => ({
      seed: g.seed,
      level: g.legacy ? 1 : tuning.challengeEdition,
    }),
    suspend() {
      if (!g.over) return false;
      save();
      ctx.finish(g.score, g.status, g.won);
      return true;
    },
    draw(dt) {
      const preparing = grace > 0 && !root.inert;
      if (preparing !== place.hidden) {
        place.hidden = preparing;
        ready.hidden = !preparing;
      }
      base.draw(dt);
    },
    recordKey: () => scoreKey(g.delivery),
    canChallenge: () => !g.delivery,
    update(dt) {
      if (nav.navigate()) return;
      if (!g.over) {
        const focused = document.activeElement;
        if (
          (focused === open || focused === home) &&
          (input.tap("ok") || input.tap("boost"))
        ) {
          (focused as HTMLButtonElement).click();
          return;
        }
        if (input.tap("secondary")) {
          nav.show(variant ? "home" : "routes");
          return;
        }
        if (grace > 0) {
          grace -= dt;
          if (!input.edges.size && !input.held.size) return;
          grace = 0;
        }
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
      const changed = g.changed !== tracked || g.section !== lastSection;
      elapsed += dt;
      if (changed || (!g.over && g.active && elapsed >= tuning.saveInterval))
        save();
      if (g.section !== lastSection || (!g.delivery && changed)) {
        lastSection = g.section;
        tracked = g.changed;
        heading();
      }
    },
    pause() {
      base.pause();
      save();
      if (!ctx.openGameMenu) adaptLegacyPause(hud, nav.panel);
    },
    destroy() {
      save();
      events.abort();
      nav.destroy();
      base.destroy();
    },
    panel(panel, kind, resume) {
      nav.panel(panel, kind, resume);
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
        if (ctx.openGameMenu) ctx.openGameMenu();
        else restart.click();
      };
      restart.before(button);
    },
  };
}
