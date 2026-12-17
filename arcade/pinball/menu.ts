import { rateButton } from "../kit/rate";
import type { GameContext } from "../kit/core";
import { clearChallengeRoute } from "../kit/pause";
import { checkpoints, eclipse, rules } from "./table";
import { landscape } from "./view";
import type { Play } from "./rules";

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
  menu.className = "novaMenu";
  menu.hidden = true;
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-modal", "true");
  menu.setAttribute("aria-labelledby", "novaTitle");
  menu.innerHTML = `<div><canvas width="640" height="160" aria-hidden="true"></canvas><small></small><h2 id="novaTitle"></h2>
  <p id="novaRun"></p><article hidden></article>
  <button id="novaContinue"></button><button id="novaMode"></button>
  <button id="novaHelp"></button>${rateButton(t)}<button id="novaExit">${t("Back to Arcade", "Volver al catálogo")}</button></div>`;
  hud.append(menu);
  const button = (id: string) =>
    menu.querySelector<HTMLButtonElement>("#nova" + id)!;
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
  function state() {
    const g = current();
    return (
      g.score +
      " pts  ·  " +
      (g.rush
        ? Math.ceil(g.remaining) + " s  ·  ★ " + g.stars
        : "● ".repeat(g.balls) + " ×" + g.mult)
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
    hud.classList.toggle("novaHome", open);
    showHelp(false);
    if (!open) {
      ready();
      return;
    }
    const g = current(),
      saved = park();
    menu.classList.toggle("eclipse", g.rush);
    const art = menu.querySelector("canvas")!;
    const pen = art.getContext("2d")!;
    pen.setTransform(2.2, 0, 0, 2.2, -32, -550);
    landscape(pen, g.rush);
    menu.querySelector("small")!.textContent = variant
      ? t("Friend challenge", "Reto de amigos")
      : "PINBALL  ·  " + t("Best ", "Récord ") + (ctx.saved[g.record] || 0);
    menu.querySelector("h2")!.textContent = g.rush ? "ECLIPSE" : "SUPERNOVA";
    summary.textContent =
      (!saved ? t("Storage unavailable · ", "Sin guardado · ") : "") + state();
    primary.textContent = g.started
      ? t("Continue", "Continuar")
      : t("Play", "Jugar");
    mode.textContent = variant
      ? t("Leave challenge", "Salir del reto")
      : g.rush
        ? "Supernova · " + rules.lives + t(" balls", " bolas")
        : "Eclipse · " + eclipse.seconds + " s";
    mode.disabled = !saved && g.started;
    guide.innerHTML = `<p><b>${t("Launch", "Saque")} +${rules.points.skill}</b> ${t("Hold Space or Launch. Release in gold.", "Mantén Espacio o Lanzar. Suelta en dorado.")}</p>
    <p><b>← → · A D · LT RT</b> ${t("Tap either side to flip. Hold to catch. Space nudges.", "Toca un lado para golpear. Mantén para atrapar. Espacio da un empujón.")}</p>
    <p><b>A B C → ◆</b> ${t("Light all three, then hit a diamond. Flip a ball and hit gold for the jackpot.", "Ilumina las tres letras y acierta en un rombo. Devuelve una bola y golpea el dorado para ganar el premio.")}</p>
    <p><b>${g.rush ? "★ +" + eclipse.bonus : t("Extra ball", "Bola extra")}</b> ${g.rush ? t("Follow the star. Each unprotected drain costs ", "Sigue la estrella. Perder la bola sin seguro resta ") + eclipse.penalty + " s." : t("Win your first jackpot for an extra ball.", "Consigue tu primer premio mayor para ganar otra bola.")}</p>`;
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
    if (el.querySelector("#novaHome")) return;
    const section = el.querySelector("section")!;
    section.classList.add("novaPause");
    const restart = el.querySelector<HTMLButtonElement>("#restart")!;
    const main = document.createElement("button");
    main.id = "novaHome";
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
      (variant
        ? t("Challenge", "Reto")
        : current().rush
          ? "Eclipse"
          : "Supernova") +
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
      hud.classList.remove("novaHome");
    },
  };
}
