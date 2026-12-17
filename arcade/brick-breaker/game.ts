import { rateButton } from "../kit/rate";
import type { GameContext, Game } from "../kit/core";
import { adaptLegacyPause, clearChallengeRoute } from "../kit/pause";
import { mount } from "../quick/runtime";
import { Play, powers } from "./rules";
import { restore, save, slot } from "./storage";
import { region } from "./walls";
export { Play };

// A cached 1.0 listing can still load the stylesheet shared with other games.
async function ensureStyle() {
  const link = document.querySelector<HTMLLinkElement>("#game-css");
  if (!link?.href.includes("/quick-")) return;
  const entries = await (await fetch("/games/bin/entries.json")).json();
  const url = entries["brick-breaker.css"];
  if (
    !link.isConnected ||
    typeof url !== "string" ||
    !url.startsWith("/games/bin/")
  )
    return;
  await new Promise<void>((ok, fail) => {
    link.onload = () => ok();
    link.onerror = () => fail(Error("Brick Breaker CSS"));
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
  root.classList.add("bb");
  const title = root.querySelector("h2")!;
  const menu = document.createElement("section");
  menu.className = "bbMenu";
  menu.hidden = true;
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-modal", "true");
  menu.setAttribute("aria-labelledby", "brickTitle");
  const modeName = (rush: boolean) =>
    rush ? t("Rush · 90 s", "Reloj · 90 s") : t("Classic", "Clásico");
  const challenge =
    variant === "daily"
      ? t("Daily challenge", "Reto diario")
      : variant === "friend"
        ? t("Friend challenge", "Duelo")
        : "";
  menu.innerHTML = `<div><small></small><h2 id="brickTitle">BRICK <em>BREAKER</em></h2><p id="brickRun"></p><button id="brickContinue"></button><button id="brickMode"></button><button id="brickHelp">${t("How to play", "Cómo jugar")}</button>${rateButton(t)}<button id="brickExit">${t("Back to Arcade", "Volver al catálogo")}</button></div>`;
  hud.append(menu);
  const btn = (id: string) => menu.querySelector<HTMLButtonElement>("#" + id)!;
  const primary = btn("brickContinue"),
    mode = btn("brickMode"),
    help = btn("brickHelp"),
    vote = menu.querySelector<HTMLButtonElement>("[data-rate-game]")!,
    exit = btn("brickExit");
  const guide = document.createElement("div");
  guide.className = "bbGuide";
  guide.hidden = true;
  guide.innerHTML = `<p>${t("Move before launch to aim. Hit with the edges to steer. Centre hits target the last four bricks.", "Mueve la pala para apuntar. Los bordes dirigen el rebote. El centro apunta a los últimos cuatro bloques.")}</p>
 <p>${t("✳ Blast nearby blocks · II Hit twice", "✳ Explosión cercana · II Doble golpe")}</p>
 <div>${powers.map((p) => `<span><i>${p.icon}</i>${t(p.name[0], p.name[1])}</span>`).join("")}</div>
 <p>${t("Rush starts on serve. Miss −4 s · Clear +6 s.", "El reloj arranca al lanzar. Falla −4 s · Muro +6 s.")}</p>`;
  guide
    .querySelectorAll("i")
    .forEach((el, index) => (el.style.color = powers[index].color));
  help.before(guide);
  const toolbar = document.createElement("button");
  toolbar.id = "bbMenu";
  toolbar.textContent = t("Menu", "Menú");
  const status = document.createElement("span");
  status.className = "bbStage";
  root.querySelector("header")!.append(toolbar, status);
  const brand = document.createElement("div");
  brand.className = "bbBrand";
  brand.innerHTML = "BRICK <span>BREAKER</span>";
  root.append(brand);
  const meter = document.createElement("div");
  meter.className = "bbMeter";
  root.append(meter);
  let delay = 0,
    clock = 0,
    failed = false,
    armed: HTMLElement | undefined,
    resetLabel = "",
    lastStage = -1;
  function initialize(rush: boolean, restart = false) {
    const sound = game.sound;
    Object.assign(game, new Play(ctx.seed, t, "#76f7f3"), {
      rush,
      sound,
      reduced: ctx.reducedMotion,
    });
    lastStage = -1;
    clock = delay = 0;
    if (!variant)
      try {
        if (restart) localStorage.removeItem(slot(rush));
        else restore(game, localStorage.getItem(slot(rush)));
      } catch {
        failed = true;
      }
  }
  function checkpoint() {
    if (variant) return;
    failed = !save(game);
    if (game.level > (ctx.saved.waveBest || 1))
      ctx.save({ waveBest: game.level });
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
  function updateHUD() {
    if (lastStage !== game.level) {
      lastStage = game.level;
      root.style.setProperty("--ink", region(game.level).rail);
      title.textContent = challenge || modeName(game.rush);
      status.textContent =
        game.zone + " / " + String(game.level).padStart(2, "0");
    }
    const info = game.rush
      ? Math.ceil(game.seconds) + " s"
      : "♥".repeat(game.life);
    game.status = info + "  ·  " + game.remaining + " ▦";
    const playing = game.active;
    game.hint = game.over
      ? game.rush
        ? t("Time up", "Tiempo agotado")
        : t("Out of balls", "Sin bolas")
      : failed
        ? t("Save unavailable", "No se pudo guardar")
        : delay > 0
          ? t("Ready…", "Prepárate…")
          : !playing
            ? game.started
              ? t("Serve again", "Vuelve a lanzar")
              : t(
                  "Move to aim · Tap or Space to launch",
                  "Apunta al mover · Toca o pulsa Espacio",
                )
            : game.remaining <= 4
              ? t(
                  "Centre hits aim at the last bricks",
                  "Usa el centro para apuntar al final",
                )
              : game.level === 1 && game.broken < 4
                ? t(
                    "Hit ✳ to detonate nearby bricks",
                    "Golpea ✳ para romper los bloques cercanos",
                  )
                : game.level === 2 && game.broken < 42
                  ? t(
                      "II bricks take two hits",
                      "Los bloques II necesitan dos golpes",
                    )
                  : t(
                      "Catch power-ups · Use the edges to steer",
                      "Atrapa cápsulas · Dirige con los bordes",
                    );
    root.classList.toggle("inFlight", playing);
    const message = game.fire
      ? "↑ " + Math.ceil(game.fire) + " s"
      : game.wide
        ? "↔ " + Math.ceil(game.wide) + " s"
        : game.shield
          ? "◇ " + t("Shield", "Escudo")
          : game.balls.length > 1
            ? "×" + game.balls.length
            : game.chain > 1
              ? "×" + Math.min(5, game.chain)
              : t("Drag to move", "Arrastra");
    if (meter.textContent !== message) meter.textContent = message;
  }
  function describe() {
    menu.querySelector("small")!.textContent =
      challenge ||
      modeName(game.rush) +
        (ctx.saved.waveBest
          ? "  ·  " + t("Top wall ", "Mejor muro ") + ctx.saved.waveBest
          : "");
    btn("brickRun").textContent =
      game.zone +
      " " +
      game.level +
      " · " +
      game.score +
      " pts · " +
      (game.rush ? Math.ceil(game.seconds) + " s" : "♥".repeat(game.life));
    primary.textContent = game.started
      ? t("Continue", "Continuar")
      : t("Play", "Jugar");
    mode.textContent = variant
      ? t("Leave challenge", "Salir del reto")
      : t("Switch to ", "Cambiar a ") + modeName(!game.rush);
  }
  function showHelp(on: boolean) {
    guide.hidden = !on;
    for (const el of [primary, mode, vote, exit, btn("brickRun")]) el.hidden = on;
    help.textContent = on
      ? t("Back", "Volver")
      : t("How to play", "Cómo jugar");
  }
  function home(open: boolean) {
    cancel();
    input.reset();
    game.pointer("cancel", 0);
    game.locked = open;
    menu.hidden = !open;
    root.inert = open;
    hud.classList.toggle("bbHome", open);
    showHelp(false);
    if (open) {
      base.pause();
      checkpoint();
      describe();
      primary.focus({ preventScroll: true });
    } else {
      delay = game.active ? 0.57 : 0;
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
    initialize(!game.rush);
    ctx.save({ rush: +game.rush });
    home(true);
  };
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
    const buttons = [primary, mode, help, vote, exit].filter((b) => !b.hidden);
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
    const items = [primary, mode, help, vote, exit].filter((b) => !b.hidden);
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
    if (el.querySelector("#brickHome")) return;
    const section = el.querySelector("section")!;
    section.classList.add("bbPause");
    const button = document.createElement("button");
    button.id = "brickHome";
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
        (challenge || modeName(game.rush)) +
        " · " +
        game.zone +
        " " +
        game.level +
        " · " +
        game.score +
        " pts";
      if (game.started || variant)
        for (const b of variant
          ? [restart, el.querySelector<HTMLButtonElement>("#exit")!]
          : [restart]) {
          const original = b.onclick!;
          b.onclick = (e) => confirm(b, () => original.call(b, e));
        }
    } else {
      restart.after(button);
      restart.textContent = t("Play again", "Jugar de nuevo");
    }
  }
  initialize(!variant && !!ctx.saved.rush, ctx.restart);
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
    if (pitch === 128) audio.noise(0.145, 0.085, 1400);
    else if (pitch >= 850)
      audio.tone(pitch * 0.84, pitch * 1.2, 0.18, 0.08, "sine", 0.065);
  };
  function prepare() {
    updateHUD();
    if (game.over)
      game.status =
        game.hint +
        " · " +
        game.zone +
        " " +
        game.level +
        " · " +
        game.broken +
        " " +
        (game.broken === 1 ? t("brick", "bloque") : t("bricks", "bloques"));
  }
  return {
    ...base,
    panel,
    back,
    suspend() {
      if (!game.over) return false;
      prepare();
      ctx.finish(game.score, game.status);
      return true;
    },
    start() {
      prepare();
      base.start();
      if (game.started || returnToMenu) home(true);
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
      delay = game.active ? 0.57 : 0;
      if (menu.hidden) ctx.canvas.focus({ preventScroll: true });
      else (guide.hidden ? primary : help).focus({ preventScroll: true });
    },
    update(dt) {
      if (!menu.hidden) {
        menuInput();
        return;
      }
      if (game.over) {
        base.update(dt);
        return;
      }
      if (
        input.tap("secondary") ||
        (document.activeElement === toolbar && input.tap("ok"))
      ) {
        home(true);
        return;
      }
      if (delay > 0) {
        delay -= dt;
        if (!input.edges.size && !input.held.size) return;
        delay = 0;
      }
      const level = game.level,
        life = game.life;
      base.update(dt);
      clock += dt;
      if (
        game.over ||
        game.level !== level ||
        life !== game.life ||
        clock >= 4
      ) {
        checkpoint();
        clock = 0;
      }
    },
    draw(dt) {
      prepare();
      base.draw(dt);
    },
    destroy() {
      checkpoint();
      events.abort();
      menu.remove();
      hud.classList.remove("bbHome");
      base.destroy();
    },
    recordKey: () => game.record,
    canChallenge: () => !game.rush,
    replay: () => ({ seed: game.seed, level: 1 }),
  };
}
