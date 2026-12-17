import { rateButton } from "../kit/rate";
import type { GameContext, Game } from "../kit/core";
import { adaptLegacyPause, clearChallengeRoute } from "../kit/pause";
import { mount } from "../quick/runtime";
import { Play } from "./rules";
import { restore, save, slot } from "./storage";
import { stages, reef } from "./board";
export { Play };

// A cached 1.0 listing can still load the stylesheet shared with other games.
async function ensureStyle() {
  const link = document.querySelector<HTMLLinkElement>("#game-css");
  if (!link?.href.includes("/quick-")) return;
  const entries = await (await fetch("/games/bin/entries.json")).json();
  const url = entries["bubble-shooter.css"];
  if (
    !link.isConnected ||
    typeof url !== "string" ||
    !url.startsWith("/games/bin/")
  )
    return;
  await new Promise<void>((ok, fail) => {
    link.onload = () => ok();
    link.onerror = () => fail(Error("Bubble Shooter CSS"));
    link.href = url;
  });
}
// One-shot intent for the next launch by the arcade shell.
let returnToMenu = false;
export async function create(ctx: GameContext): Promise<Game> {
  await ensureStyle();
  const { input, t, hud, audio, variant } = ctx;
  const game = new Play(ctx.seed, t, "#76f7f3");
  const base = mount(ctx, game, () => ctx.saved[game.record] || 0);
  const root = hud.querySelector<HTMLElement>(".quick-play")!;
  root.classList.add("bs");
  const title = root.querySelector("h2")!;
  const menu = document.createElement("section");
  menu.className = "bsMenu";
  menu.hidden = true;
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-modal", "true");
  menu.setAttribute("aria-labelledby", "bubbleTitle");
  const modeName = () =>
    game.level ? t("Expedition", "Expedición") : t("Classic", "Clásico");
  const unlocked = () =>
    Math.min(stages.length, Math.max(1, Math.floor(ctx.saved.unlocked || 1)));
  const selected = () =>
    Math.min(unlocked(), Math.max(1, Math.floor(ctx.saved.reefLevel || 1)));
  const stars = (level: number) =>
    Math.min(3, Math.max(0, Math.floor(ctx.saved["stars" + level] || 0)));
  const total = () => stages.reduce((sum, _, i) => sum + stars(i + 1), 0);
  const challenge =
    variant === "daily"
      ? t("Daily challenge", "Reto diario")
      : variant === "friend"
        ? t("Friend challenge", "Duelo")
        : "";
  menu.innerHTML = `<div><small></small><h2 id="bubbleTitle">BUBBLE <em>SHOOTER</em></h2><p id="bubbleRun"></p><button id="bubbleContinue"></button><button id="bubbleMode"></button><button id="bubbleHelp">${t("How to play", "Cómo jugar")}</button>${rateButton(t)}<button id="bubbleExit">${t("Back to Arcade", "Volver al catálogo")}</button></div>`;
  hud.append(menu);
  const btn = (id: string) => menu.querySelector<HTMLButtonElement>("#" + id)!;
  const primary = btn("bubbleContinue"),
    mode = btn("bubbleMode"),
    help = btn("bubbleHelp"),
    vote = menu.querySelector<HTMLButtonElement>("[data-rate-game]")!,
    exit = btn("bubbleExit");
  const guide = document.createElement("div");
  guide.className = "bsGuide";
  guide.hidden = true;
  guide.innerHTML = `<p>${t("Aim and release or use arrows and Space. Match three symbols. Swap with X or tap the next bubble.", "Apunta y suelta o usa flechas y Espacio. Junta tres símbolos. Cambia con X o toca la siguiente burbuja.")}</p>
 <p>${t("Cut groups loose for double points. A miss fills the row meter. Stay above the red line.", "Los grupos que se sueltan valen el doble. Los fallos acercan otra fila. Evita la línea roja.")}</p>
 <p>${t("Expedition · Free white pearls by breaking their supports. Fill the meter for a blast. Clear without missing for three stars.", "Expedición · Suelta las perlas blancas rompiendo sus soportes. Llena la carga para explotar. Gana sin fallos para lograr tres estrellas.")}</p>`;
  const picker = document.createElement("div");
  picker.className = "bsPicker";
  picker.innerHTML = `<button aria-label="${t("Previous level", "Nivel anterior")}">‹</button><span></span><button aria-label="${t("Next level", "Nivel siguiente")}">›</button>`;
  primary.before(picker);
  const previous = picker.querySelector("button")!,
    next = picker.querySelectorAll("button")[1];
  help.before(guide);
  const toolbar = document.createElement("button");
  toolbar.id = "bsMenu";
  toolbar.textContent = t("Menu", "Menú");
  const status = document.createElement("span");
  status.className = "bsStage";
  root.querySelector("header")!.append(toolbar, status);
  const brand = document.createElement("div");
  brand.className = "bsBrand";
  brand.innerHTML = "BUBBLE <span>SHOOTER</span>";
  root.append(brand);
  let failed = false,
    armed: HTMLElement | undefined,
    resetLabel = "",
    credited = false,
    lastStage = -1;
  function initialize(level: number, restart = false) {
    const sound = game.sound;
    const seedKey = "reefSeed" + level;
    const seed = level ? (ctx.saved[seedKey] ?? ctx.seed) : ctx.seed;
    if (level && ctx.saved[seedKey] === undefined)
      ctx.save({ [seedKey]: seed });
    Object.assign(game, new Play(seed, t, "#76f7f3"), {
      sound,
      reduced: ctx.reducedMotion,
    });
    game.stage(level);
    credited = false;
    lastStage = -1;
    if (!variant)
      try {
        if (restart) localStorage.removeItem(slot(level));
        else restore(game, localStorage.getItem(slot(level)));
      } catch {
        failed = true;
      }
  }
  function checkpoint() {
    if (variant) return;
    failed = !save(game);
    if (game.won && game.level && !credited) {
      credited = true;
      const n = game.level;
      ctx.save({
        unlocked: Math.min(stages.length, Math.max(unlocked(), n + 1)),
        reefLevel: Math.min(stages.length, n + 1),
        ["stars" + n]: Math.max(game.stars, stars(n)),
      });
    }
  }
  function cancel() {
    if (armed) {
      armed.textContent = resetLabel;
      delete armed.dataset.sure;
      armed = undefined;
    }
  }
  function confirm(button: HTMLElement, callback: () => void) {
    if (armed === button) {
      cancel();
      callback();
      return;
    }
    cancel();
    armed = button;
    resetLabel = button.textContent || "";
    button.dataset.sure = "1";
    button.textContent = t("Discard run?", "¿Perder partida?");
  }
  const swap = root.querySelector<HTMLButtonElement>('[data-act="secondary"]')!;
  function shotCount() {
    return (
      game.shots +
      (game.shots === 1 ? t(" shot", " tiro") : t(" shots", " tiros"))
    );
  }
  function stageName() {
    return game.level
      ? game.zone + " " + game.level + " / " + stages.length
      : challenge || modeName();
  }
  function prepare() {
    if (lastStage !== game.level) {
      lastStage = game.level;
      root.style.setProperty(
        "--ink",
        game.level ? reef(game.level).leaf : "#76f7f3",
      );
      title.textContent = challenge || modeName();
      status.textContent = game.level
        ? stageName()
        : t("Free play", "Tiro libre");
    }
    const remaining = game.limit - game.misses;
    game.status = game.over
      ? (game.won
          ? game.level
            ? "★".repeat(game.stars) +
              " · " +
              (game.level === stages.length
                ? t("Expedition complete", "Expedición completada")
                : stageName())
            : t("Cleared!", "¡Despejado!")
          : t("Red line reached", "Límite alcanzado") + " · " + stageName()) +
        " · " +
        shotCount()
      : t("Row in ", "Fila en ") +
        remaining +
        (remaining === 1 ? t(" miss", " fallo") : t(" misses", " fallos"));
    game.hint = failed
      ? t("Save unavailable", "No se pudo guardar")
      : game.charged
        ? t(
            "Blast ready · Aim at a group",
            "Explosión lista · Apunta a un grupo",
          )
        : game.goal
          ? t("Free the white pearls", "Libera las perlas blancas") +
            " · " +
            (game.goal - game.left) +
            "/" +
            game.goal
          : !game.shots
            ? t(
                "Match 3 · Aim and release or press Space",
                "Junta 3 · Apunta y suelta o pulsa Espacio",
              )
            : t("Clear the reef", "Despeja el arrecife") +
              " · " +
              game.left +
              (game.combo > 1 ? "  ×" + Math.min(4, game.combo) : "");
    if (swap.disabled !== game.charged) swap.disabled = game.charged;
    root.classList.toggle("warning", remaining === 1);
  }
  function describe() {
    menu.querySelector("small")!.textContent =
      challenge ||
      modeName() +
        (game.level ? " · ★ " + total() + "/" + 3 * stages.length : "");
    picker.querySelector("span")!.textContent =
      stageName() + " " + "★".repeat(stars(game.level));
    previous.disabled = game.level <= 1;
    next.disabled = game.level >= unlocked();
    btn("bubbleRun").textContent =
      game.score +
      " pts · " +
      shotCount() +
      " · " +
      (game.goal
        ? t("Free pearls", "Libera perlas")
        : t("Clear all", "Despeja todo"));
    primary.textContent = game.active
      ? t("Continue", "Continuar")
      : t("Play", "Jugar");
    mode.textContent = variant
      ? t("Leave challenge", "Salir del reto")
      : game.level
        ? t("Switch to Classic", "Cambiar a Clásico")
        : t("Switch to Expedition", "Cambiar a Expedición");
  }
  function showHelp(on: boolean) {
    guide.hidden = !on;
    picker.hidden = on || !game.level;
    for (const el of [primary, mode, vote, exit, btn("bubbleRun")]) el.hidden = on;
    help.textContent = on
      ? t("Back", "Volver")
      : t("How to play", "Cómo jugar");
  }
  function home(open: boolean) {
    cancel();
    input.reset();
    game.pointer("cancel", 0, 0);
    game.locked = open;
    menu.hidden = !open;
    root.inert = open;
    hud.classList.toggle("bsHome", open);
    showHelp(false);
    if (open) {
      base.pause();
      checkpoint();
      describe();
      primary.focus({ preventScroll: true });
    } else {
      ctx.canvas.tabIndex = -1;
      ctx.canvas.focus({ preventScroll: true });
    }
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
  toolbar.onclick = () => {
    if (!game.over) home(true);
  };
  mode.onclick = () => {
    if (variant) {
      confirm(mode, leave);
      return;
    }
    checkpoint();
    initialize(game.level ? 0 : selected());
    ctx.save({ classic: +!game.level });
    home(true);
  };
  function browse(delta: number) {
    const n = game.level + delta;
    if (n < 1 || n > unlocked()) return;
    checkpoint();
    initialize(n);
    ctx.save({ reefLevel: n });
    home(true);
  }
  previous.onclick = () => browse(-1);
  next.onclick = () => browse(1);
  const choices = () =>
    [previous, next, primary, mode, help, vote, exit].filter(
      (b) => !b.hidden && !b.disabled && !b.closest("[hidden]"),
    );
  help.onclick = () => {
    cancel();
    showHelp(guide.hidden);
    help.focus();
  };
  exit.onclick = () => {
    if (variant) confirm(exit, () => ctx.quit?.());
    else ctx.quit?.();
  };
  function menuInput() {
    const buttons = choices();
    const step =
      +(input.tap("down") || input.tap("brake") || input.tap("right")) -
      +(input.tap("gas") || input.tap("up") || input.tap("left"));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (step) buttons[(index + step + buttons.length) % buttons.length].focus();
    if (input.tap("ok") || input.tap("boost"))
      (buttons[index] || buttons[0]).click();
    if (input.tap("secondary")) back();
  }
  menu.onkeydown = (e) => {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const items = choices();
    items[
      (items.indexOf(document.activeElement as HTMLButtonElement) +
        (e.shiftKey ? -1 : 1) +
        items.length) %
        items.length
    ].focus();
  };
  function back() {
    if (menu.hidden) return false;
    if (armed) cancel();
    else if (!guide.hidden) showHelp(false);
    else home(false);
    return true;
  }
  function panel(el: HTMLElement, kind: "paused" | "end", resume: () => void) {
    const restart = el.querySelector<HTMLButtonElement>("#restart")!;
    if (el.querySelector("#bubbleHome")) return;
    const section = el.querySelector("section")!;
    section.classList.add("bsPause");
    const button = document.createElement("button");
    button.id = "bubbleHome";
    button.textContent = t("Main menu", "Menú principal");
    button.onclick = () => {
      if (kind === "end") {
        leave();
        return;
      }
      resume();
      home(true);
    };
    if (kind === "paused") {
      restart.before(button);
      section.querySelector("p")!.textContent =
        stageName() + " · " + game.score + " pts · " + shotCount();
      if (game.active || variant)
        for (const b of variant
          ? [restart, el.querySelector<HTMLButtonElement>("#exit")!]
          : [restart]) {
          const original = b.onclick!;
          b.onclick = (e) => confirm(b, () => original.call(b, e));
        }
    } else {
      restart.after(button);
      // A previously unlocked next level can have its own saved run.
      // Navigate through the host without raising its destructive restart flag.
      if (game.won && game.level && game.level < stages.length) {
        restart.onclick = () =>
          ctx.openGameMenu ? ctx.openGameMenu() : location.reload();
      }
      restart.textContent =
        game.won && game.level && game.level < stages.length
          ? t("Next level", "Siguiente nivel")
          : game.won
            ? t("Play again", "Jugar de nuevo")
            : t("Retry", "Reintentar");
    }
  }
  initialize(variant || ctx.saved.classic ? 0 : selected(), ctx.restart);
  const events = new AbortController();
  ctx.canvas.tabIndex = -1;
  // After a pointer activation of an arcade tool, return play keys to the game.
  document.querySelector("#tools")?.addEventListener(
    "click",
    (e) => {
      if (
        (e as MouseEvent).detail &&
        !(e.target as Element).closest("#pause") &&
        menu.hidden
      )
        ctx.canvas.focus({ preventScroll: true });
    },
    { signal: events.signal },
  );

  window.addEventListener("pagehide", checkpoint, { signal: events.signal });
  const playTone = game.sound;
  game.sound = (pitch) => {
    playTone(pitch);
    if (pitch === 145) audio.noise(0.16, 0.1, 910);
    else if (pitch === 795 || pitch === 950)
      audio.tone(pitch * 0.8, pitch * 1.4, 0.19, 0.08, "sine", 0.07);
  };
  return {
    ...base,
    panel,
    back,
    suspend() {
      if (!game.over) return false;
      prepare();
      ctx.finish(game.score, game.status, game.won);
      return true;
    },
    start() {
      prepare();
      base.start();
      if (game.active || returnToMenu) home(true);
      returnToMenu = false;
    },
    pause() {
      cancel();
      base.pause();
      checkpoint();
      if (!ctx.openGameMenu) adaptLegacyPause(hud, panel);
    },
    resume() {
      cancel();

      if (menu.hidden) ctx.canvas.focus({ preventScroll: true });
      else (guide.hidden ? primary : help).focus({ preventScroll: true });
    },
    update(dt) {
      if (!menu.hidden) {
        menuInput();
        return;
      }
      if (game.over) {
        game.animate(dt);
        base.update(dt);
        return;
      }
      if (document.activeElement === toolbar && input.tap("ok")) {
        home(true);
        return;
      }
      const shots = game.shots;
      base.update(dt);
      if (game.shots !== shots || game.over) checkpoint();
    },
    draw(dt) {
      prepare();
      base.draw(dt);
    },
    destroy() {
      checkpoint();
      events.abort();
      menu.remove();
      hud.classList.remove("bsHome");
      base.destroy();
    },
    recordKey: () => game.record,
    canChallenge: () => !game.level,
    replay: () => ({ seed: game.seed, level: 1 }),
  };
}
