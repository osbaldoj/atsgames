import { rateLabel } from "../kit/rate";
import type { GameContext } from "../kit/core";
import { clearChallengeRoute } from "../kit/pause";
import {
  routes,
  stars,
  starTotal,
  suits,
  available,
  districts,
  tuning,
} from "./city";
import type { Courier } from "./rules";
import { bot } from "./view";

let returning = false;
export function menu(
  ctx: GameContext,
  g: Courier,
  layer: HTMLElement,
  root: HTMLElement,
  park: () => boolean,
  ready: () => void,
  select: (id: number) => void,
) {
  const { t, input, variant, saved } = ctx;
  type Screen = "home" | "routes" | "suits" | "help";
  let page: Screen = "home",
    origin: Screen | undefined;
  let cancel: (() => void) | undefined;
  function confirm(b: HTMLButtonElement, action: () => void) {
    if (b.hasAttribute("data-sure")) {
      cancel?.();
      action();
      return;
    }
    cancel?.();
    const label = b.textContent;
    b.dataset.sure = "";
    b.textContent = t("Confirm", "Confirmar") + " · " + label;
    const timer = setTimeout(() => cancel?.(), tuning.confirmMs);
    cancel = () => {
      clearTimeout(timer);
      b.textContent = label;
      b.removeAttribute("data-sure");
      cancel = undefined;
    };
  }
  function leave() {
    returning = true;
    if (ctx.openGameMenu) ctx.openGameMenu();
    else {
      clearChallengeRoute();
      location.reload();
    }
  }
  const card = document.createElement("div");
  card.className = "tx-card";
  layer.append(card);
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-modal", "true");
  layer.setAttribute("aria-labelledby", "txTitle");
  const title = () =>
    variant
      ? t("Duel", "Duelo")
      : g.delivery
        ? t("Delivery ", "Entrega ") + g.delivery
        : t("Endless", "Infinito");
  const progress = () =>
    g.score +
    " pts · " +
    (g.delivery
      ? "♥".repeat(g.lives) +
        " · " +
        t("Stamps ", "Sellos ") +
        g.count +
        "/" +
        g.route.stamps.length
      : g.meters + " m");
  const drawBot = (parent: HTMLElement, id: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    canvas.setAttribute("aria-hidden", "true");
    const c = canvas.getContext("2d")!;
    c.scale(2, 2);
    bot(c, 24, 27, 0, 0, false, id);
    parent.prepend(canvas);
  };
  function button(
    parent: HTMLElement,
    id: string,
    text: string,
    onClick: () => void,
  ) {
    const b = document.createElement("button");
    b.id = id;
    b.textContent = text;
    b.onclick = onClick;
    parent.append(b);
    return b;
  }
  function close() {
    if (layer.hidden) return false;
    cancel?.();
    input.reset();
    layer.hidden = true;
    card.replaceChildren();
    root.inert = false;
    ctx.hud.classList.remove("tx-dialog-open");
    origin = undefined;
    ready();
    return true;
  }
  function back() {
    if (layer.hidden) return false;
    if (cancel) cancel();
    else if (origin) show("home");
    else close();
    return true;
  }
  function show(screen: Screen, fromHome = false) {
    if (g.over) return;
    cancel?.();
    input.reset();
    const stored = park();
    page = screen;
    origin = fromHome ? "home" : undefined;
    layer.hidden = false;
    root.inert = true;
    ctx.hud.classList.add("tx-dialog-open");
    card.dataset.page = page;
    const total = starTotal(saved);
    const name =
      page === "home"
        ? title()
        : page === "routes"
          ? t("Delivery map", "Mapa de entregas")
          : page === "suits"
            ? t("My robot", "Mi robot")
            : t("How to play", "Cómo jugar");
    card.innerHTML = `<h3 id="txTitle">${name}<small>${total}/${routes.length * 3} ★</small></h3>`;
    const info = document.createElement("p");
    card.append(info);
    const actions = document.createElement("div");
    actions.className = "tx-actions";
    let focus: HTMLButtonElement | undefined;
    if (page === "home") {
      const badge = document.createElement("div");
      badge.className = "tx-badge";
      drawBot(badge, g.suit);
      badge.append(
        t(districts[g.route.zone].name[0], districts[g.route.zone].name[1]),
      );
      card.insertBefore(badge, info);
      info.textContent =
        (stored ? "" : t("Storage unavailable · ", "Sin guardado · ")) +
        progress();
      focus = button(
        actions,
        "txContinue",
        g.active || g.highest ? t("Continue", "Continuar") : t("Play", "Jugar"),
        close,
      );
      if (variant) {
        const leaveButton = button(
          actions,
          "txLeave",
          t("Leave duel", "Salir del duelo"),
          () => confirm(leaveButton, leave),
        );
      } else {
        button(actions, "txRoutes", t("Delivery map", "Mapa de entregas"), () =>
          show("routes", true),
        );
        button(actions, "txSuits", t("My robot", "Mi robot"), () =>
          show("suits", true),
        );
      }
      button(actions, "txHelp", t("How to play", "Cómo jugar"), () =>
        show("help", true),
      );
      if (ctx.rate) button(actions, "txRate", rateLabel(t), ctx.rate);
      const exit = button(
        actions,
        "txExit",
        t("Back to Arcade", "Volver al catálogo"),
        () => (variant ? confirm(exit, () => ctx.quit?.()) : ctx.quit?.()),
      );
    } else {
      if (page === "routes") {
        info.textContent = t(
          "One star each for delivery, both stamps and a flawless trip.",
          "Una estrella por entregar, otra por los dos sellos y otra por llegar sin golpes.",
        );
        const grid = document.createElement("div");
        grid.className = "tx-routes";
        card.append(grid);
        districts.forEach((zone, j) => {
          const label = document.createElement("span");
          label.textContent = t(zone.name[0], zone.name[1]);
          grid.append(label);
          routes.forEach((r, i) => {
            if (r.zone !== j) return;
            const btn = button(grid, "txRoute" + r.id, String(r.id), () => {
              select(r.id);
              close();
            });
            btn.dataset.route = String(r.id);
            btn.disabled = !available(saved, i);
            btn.setAttribute("aria-pressed", String(g.delivery === r.id));
            const n = stars(saved, r.id);
            const stamp = document.createElement("small");
            stamp.textContent = btn.disabled
              ? "—"
              : "★".repeat(n) + "☆".repeat(3 - n);
            btn.append(stamp);
            if (g.delivery === r.id) focus = btn;
          });
        });
        const endless = button(
          actions,
          "txEndless",
          "∞ " + t("Endless", "Infinito"),
          () => {
            select(0);
            close();
          },
        );
        endless.className = "tx-endless";
        endless.setAttribute("aria-pressed", String(!g.delivery));
        if (!g.delivery) focus = endless;
      } else if (page === "suits") {
        info.textContent = t(
          "Collect stars on deliveries. Designs unlock automatically.",
          "Gana estrellas al entregar. Los diseños se desbloquean automáticamente.",
        );
        const grid = document.createElement("div");
        grid.className = "tx-suits";
        card.append(grid);
        suits.forEach((s, i) => {
          const b = button(grid, "txSuit" + i, t(s.name[0], s.name[1]), () => {
            if (g.suit !== i) ctx.audio.tone(580, 880, 0.15, 0.08, "triangle");
            g.suit = i;
            ctx.save({ crossSuit: i });
            show("suits", true);
          });
          drawBot(b, i);
          b.disabled = s.stars > total;
          b.setAttribute("aria-pressed", String(i === g.suit));
          const reward = document.createElement("small");
          reward.textContent = b.disabled
            ? s.stars + " ★"
            : g.suit === i
              ? t("Equipped", "En uso")
              : t("Select", "Elegir");
          b.append(reward);
          if (i === g.suit) focus = b;
        });
      } else {
        info.innerHTML = `<b>↑</b> ${t("Tap or press Space to hop. Swipe or use arrows to move in any direction.", "Toca o pulsa Espacio para saltar. Desliza o usa las flechas para moverte.")}<br><br><b>×</b> ${t("Wait for the green arrow. Hop off rafts and belts before the edge.", "Espera la flecha verde. Sal de las balsas y cintas antes del borde.")}<br><br><b>${g.delivery ? "★" : "∞"}</b> ${g.delivery ? t("Collect both stamps and reach the red mailbox. Quick hops earn express points.", "Recoge los dos sellos y llega al buzón rojo. Encadena saltos para ganar puntos exprés.") : t("One life. Each new row earns " + tuning.rowPoints + " points. Traffic gets faster as you go.", "Una vida. Cada fila nueva suma " + tuning.rowPoints + " puntos. El tráfico se acelera al avanzar.")}`;
      }
      const done = button(actions, "txBack", t("Back", "Volver"), back);
      done.className = "tx-close";
      focus ??= done;
    }
    card.append(actions);
    card.scrollTop = 0;
    focus?.focus({ preventScroll: true });
    focus?.scrollIntoView({ block: "nearest" });
  }
  const buttons = () =>
    Array.from(card.querySelectorAll<HTMLButtonElement>("button:enabled"));
  function move(items: HTMLButtonElement[], d: number) {
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = items[(Math.max(index, 0) + d + items.length) % items.length];
    if (d) next?.focus();
    return next;
  }
  layer.onkeydown = (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      move(buttons(), e.shiftKey ? -1 : 1);
    }
  };
  function navigate() {
    if (layer.hidden) return false;
    if (input.tap("secondary")) return back();
    const d =
      +(input.tap("right") || input.tap("down") || input.tap("brake")) -
      +(input.tap("left") || input.tap("up") || input.tap("gas"));
    const ok = input.tap("ok") || input.tap("boost");
    if (d || ok) {
      const next = move(buttons(), d);
      if (ok) next?.click();
    }
    return true;
  }
  function panel(el: HTMLElement, kind: "paused" | "end", resume: () => void) {
    if (el.querySelector("#txHome")) return;
    const section = el.querySelector("section")!;
    section.classList.add("tx-pause");
    const restart = el.querySelector<HTMLButtonElement>("#restart")!;
    const main = document.createElement("button");
    main.id = "txHome";
    main.textContent = t("Main menu", "Menú principal");
    main.onclick = () => {
      if (kind === "end") leave();
      else {
        resume();
        show("home");
      }
    };
    section.onkeydown = (e) => {
      const d =
        +(e.key === "ArrowDown" || e.key === "ArrowRight") -
        +(e.key === "ArrowUp" || e.key === "ArrowLeft");
      if (d) {
        e.preventDefault();
        move(
          Array.from(
            section.querySelectorAll<HTMLButtonElement>(
              ".panel-actions button:enabled",
            ),
          ).filter((b) => b.offsetWidth),
          d,
        );
      }
    };
    if (kind === "end") {
      restart.after(main);
      return;
    }
    restart.before(main);
    section.querySelector("p")!.textContent = title() + " · " + progress();
    if (g.active || g.highest || variant)
      for (const b of variant
        ? [restart, el.querySelector<HTMLButtonElement>("#exit")!]
        : [restart]) {
        const click = b.onclick!;
        b.onclick = (e) => confirm(b, () => click.call(b, e));
      }
  }
  return {
    show,
    back,
    navigate,
    panel,
    start() {
      if (g.active || returning) show("home");
      returning = false;
    },
    resume() {
      cancel?.();
      if (layer.hidden) ready();
      else buttons()[0]?.focus();
    },
    destroy() {
      cancel?.();
      layer.remove();
      ctx.hud.classList.remove("tx-dialog-open");
    },
  };
}
