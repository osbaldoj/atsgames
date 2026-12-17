import { rateButton } from "../kit/rate";
import type { GameContext } from "../kit/core";
import { clearChallengeRoute } from "../kit/pause";
import { checkpoints, waves, rules, cityX } from "./balance";
import { colony } from "./sky";
import type { Play } from "./game";

let returnToMenu = false;
export function navigation(
  ctx: GameContext,
  root: HTMLElement,
  current: () => Play,
  park: () => boolean,
  switchMode: () => void,
  ready: () => void,
) {
  const { t, hud, input, variant } = ctx;
  const menu = document.createElement("section");
  menu.className = "lunaMenu";
  menu.hidden = true;
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-modal", "true");
  menu.setAttribute("aria-labelledby", "lunaTitle");
  menu.innerHTML = `<div><canvas width="640" height="160" aria-hidden="true"></canvas><small></small><h2 id="lunaTitle"></h2>
  <p id="lunaRun"></p><article hidden></article>
  <button id="lunaContinue"></button><button id="lunaMode"></button>
  <button id="lunaHelp"></button>${rateButton(t)}<button id="lunaExit">${t("Back to Arcade", "Volver al catálogo")}</button></div>`;
  hud.append(menu);
  const button = (id: string) =>
    menu.querySelector<HTMLButtonElement>("#luna" + id)!;
  const primary = button("Continue"),
    mode = button("Mode"),
    help = button("Help"),
    vote = menu.querySelector<HTMLButtonElement>("[data-rate-game]")!,
    exit = button("Exit");
  const guide = menu.querySelector("article")!,
    summary = menu.querySelector("p")!;
  const controls = [primary, mode, help, vote, exit];
  let reset: (() => void) | undefined;
  function confirmAction(b: HTMLButtonElement, action: () => void) {
    if (b.hasAttribute("data-sure")) {
      reset?.();
      action();
      return;
    }
    reset?.();
    const text = b.textContent;
    b.dataset.sure = "";
    b.textContent = t("Confirm", "Confirmar") + " · " + text;
    const timer = setTimeout(() => reset?.(), checkpoints.confirmMs);
    reset = () => {
      clearTimeout(timer);
      b.removeAttribute("data-sure");
      b.textContent = text;
      reset = undefined;
    };
  }
  function modeName(endless: boolean) {
    return endless ? t("Survival", "Supervivencia") : t("Campaign", "Campaña");
  }
  function state() {
    const g = current();
    return (
      g.progress +
      "  ·  " +
      g.score +
      " pts  ·  " +
      g.alive +
      "/" +
      rules.cities +
      " " +
      t("cities", "ciudades")
    );
  }
  function showHelp(on: boolean) {
    reset?.();
    guide.hidden = !on;
    for (const item of [primary, mode, vote, exit, summary]) item.hidden = on;
    help.textContent = on
      ? t("Back", "Volver")
      : t("How to play", "Cómo jugar");
  }
  function home(open: boolean) {
    input.reset();
    menu.hidden = !open;
    root.inert = open;
    hud.classList.toggle("lunaHome", open);
    showHelp(false);
    if (!open) {
      ready();
      return;
    }
    const g = current(),
      saved = park();
    menu.classList.toggle("survival", g.endless);
    const art = menu.querySelector("canvas")!,
      pen = art.getContext("2d")!;
    pen.setTransform(
      art.width / 360,
      0,
      0,
      art.height / 90,
      0,
      (-300 * art.height) / 90,
    );
    pen.drawImage(g.backdrop(), 0, 0, 360, 408);
    g.cities.forEach((hp, i) => colony(pen, cityX(i), i, hp, 0));
    menu.querySelector("small")!.textContent = variant
      ? t("Friend challenge", "Reto de amigos")
      : "MISSILE DEFENSE · " +
        t("Best ", "Récord ") +
        (ctx.saved[g.record] || 0) +
        (g.endless && ctx.saved.survivalWave
          ? t(" · Wave ", " · Oleada ") + ctx.saved.survivalWave
          : "");
    menu.querySelector("h2")!.textContent = modeName(g.endless);
    summary.textContent =
      (!saved ? t("Storage unavailable · ", "Sin guardado · ") : "") + state();
    primary.textContent = g.started
      ? t("Continue", "Continuar")
      : t("Play", "Jugar");
    mode.textContent = variant
      ? t("Leave challenge", "Salir del reto")
      : t("Switch to ", "Cambiar a ") + modeName(!g.endless);
    mode.disabled = !saved && g.started;
    guide.innerHTML = `<p><b>${t("Shield", "Escudo")}</b> · ${t("Tap a group or aim with arrows and press Space. On a controller use the stick and A.", "Toca un grupo o apunta con flechas y pulsa Espacio. Con mando usa la palanca y A.")}</p>
    <p><b>×2</b> · ${t("Catch several spheres in one pulse. Catch purple pairs before they split.", "Atrapa varias esferas en una onda. Recoge las parejas moradas antes de que se separen.")}</p>
    <p><b>❄</b> · ${t("Blue crystals slow the rain.", "Los cristales azules frenan la lluvia.")}</p>
    <p><b>${modeName(g.endless)}</b> · ${g.endless ? t("Stars repair a city or refill your shields. Last as long as you can.", "Las estrellas reparan una ciudad o recargan los escudos. Resiste todo lo que puedas.") : t("Choose a perk after each wave. Save one city through wave ", "Elige una mejora tras cada oleada. Salva una ciudad hasta la oleada ") + waves.length + "."}</p>`;
    primary.focus({ preventScroll: true });
  }
  function leave() {
    returnToMenu = true;
    if (ctx.openGameMenu) ctx.openGameMenu();
    else {
      clearChallengeRoute();
      location.reload();
    }
  }
  primary.onclick = () => home(false);
  mode.onclick = () => {
    if (variant) {
      confirmAction(mode, leave);
      return;
    }
    switchMode();
    home(true);
  };
  exit.onclick = () =>
    variant ? confirmAction(exit, () => ctx.quit?.()) : ctx.quit?.();
  help.onclick = () => {
    showHelp(guide.hidden);
    help.focus();
  };
  function back() {
    if (menu.hidden) return false;
    if (reset) reset();
    else if (!guide.hidden) showHelp(false);
    else home(false);
    return true;
  }
  function move(items: HTMLButtonElement[], step: number) {
    const available = items.filter(
      (b) => !b.hidden && !b.disabled && b.offsetWidth,
    );
    const index = available.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    const item =
      available[
        (Math.max(0, index) + step + available.length) % available.length
      ];
    if (step) item?.focus();
    return item;
  }
  menu.onkeydown = (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      move(controls, e.shiftKey ? -1 : 1);
    }
  };
  function handle() {
    if (menu.hidden) return false;
    const step =
      +(input.tap("down") || input.tap("brake") || input.tap("right")) -
      +(input.tap("up") || input.tap("gas") || input.tap("left"));
    if (step) move(controls, step);
    if (input.tap("ok") || input.tap("boost")) move(controls, 0)?.click();
    else if (input.tap("secondary")) back();
    return true;
  }
  function panel(el: HTMLElement, kind: "paused" | "end", resume: () => void) {
    if (el.querySelector("#lunaHome")) return;
    const section = el.querySelector("section")!;
    section.classList.add("lunaPause");
    const restart = el.querySelector<HTMLButtonElement>("#restart")!;
    const main = document.createElement("button");
    main.id = "lunaHome";
    main.textContent = t("Main menu", "Menú principal");
    main.onclick = () => {
      if (kind === "end") leave();
      else {
        resume();
        home(true);
      }
    };
    section.onkeydown = (e) => {
      const step =
        +(e.key === "ArrowDown" || e.key === "ArrowRight") -
        +(e.key === "ArrowUp" || e.key === "ArrowLeft");
      if (step) {
        e.preventDefault();
        move(
          Array.from(
            section.querySelectorAll<HTMLButtonElement>(
              ".panel-actions button",
            ),
          ),
          step,
        );
      }
    };
    if (kind === "end") {
      restart.after(main);
      return;
    }
    restart.before(main);
    section.querySelector("p")!.textContent =
      (variant ? t("Challenge", "Reto") : modeName(current().endless)) +
      " · " +
      state();
    if (current().started || variant) {
      for (const b of variant
        ? [restart, el.querySelector<HTMLButtonElement>("#exit")!]
        : [restart]) {
        const action = b.onclick!;
        b.onclick = (e) => confirmAction(b, () => action.call(b, e));
      }
    }
  }
  return {
    home,
    panel,
    handle,
    back,
    start() {
      if (returnToMenu || current().started) home(true);
      returnToMenu = false;
    },
    resume() {
      reset?.();
      if (menu.hidden) ready();
      else (guide.hidden ? primary : help).focus();
    },
    destroy() {
      reset?.();
      menu.remove();
      hud.classList.remove("lunaHome");
    },
  };
}
