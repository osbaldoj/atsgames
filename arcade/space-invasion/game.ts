import { rateButton } from "../kit/rate";
import type { GameContext, Game } from "../kit/core";
import { adaptLegacyPause, clearChallengeRoute } from "../kit/pause";
import { mount } from "../quick/runtime";
import { Play } from "./rules";
import { restore, save, slot } from "./storage";
import { sectors, stages, tuning } from "./fleet";
import { craft, cosmos, capsule } from "./view";
export { Play };

// A cached 1.0 listing can still load the stylesheet shared with other games.
async function ensureStyle() {
  const link = document.querySelector<HTMLLinkElement>("#game-css");
  if (!link?.href.includes("/quick-")) return;
  const entries = await (await fetch("/games/bin/entries.json")).json();
  const url = entries["space-invasion.css"];
  if (
    !link.isConnected ||
    typeof url !== "string" ||
    !url.startsWith("/games/bin/")
  )
    return;
  await new Promise<void>((ok, fail) => {
    link.onload = () => ok();
    link.onerror = () => fail(Error("Space Invasion CSS"));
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
  root.classList.add("si");
  const title = root.querySelector("h2")!;
  const menu = document.createElement("section");
  menu.className = "siMenu";
  menu.hidden = true;
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-modal", "true");
  menu.setAttribute("aria-labelledby", "invasionTitle");
  const modeName = (rush: boolean) =>
    rush ? t("Boss Rush", "Jefes") : t("Endless", "Infinito");
  const challenge =
    variant === "daily"
      ? t("Daily challenge", "Reto diario")
      : variant === "friend"
        ? t("Friend challenge", "Duelo")
        : "";
  menu.innerHTML = `<div><canvas aria-hidden="true" width="680" height="152"></canvas><small></small><h2 id="invasionTitle">SPACE <em>INVASION</em></h2><p id="invasionRun"></p><button id="invasionContinue"></button><button id="invasionMode"></button><button id="invasionHelp">${t("How to play", "Cómo jugar")}</button>${rateButton(t)}<button id="invasionExit">${t("Back to Arcade", "Volver al catálogo")}</button></div>`;
  hud.append(menu);
  const btn = (id: string) => menu.querySelector<HTMLButtonElement>("#" + id)!;
  const primary = btn("invasionContinue"),
    mode = btn("invasionMode"),
    help = btn("invasionHelp"),
    vote = menu.querySelector<HTMLButtonElement>("[data-rate-game]")!,
    exit = btn("invasionExit");
  const guide = document.createElement("div");
  guide.className = "siGuide";
  guide.hidden = true;
  guide.innerHTML = `<p>${t("Drag or steer with arrows or stick. Fire is automatic. Dodge red sparks.", "Arrastra o usa flechas o stick. Disparo automático. Evita las chispas rojas.")}</p>
  <p>${t("Burst · Space or gamepad A. A breach costs one life. Beat a guardian to recover one.", "Ráfaga con Espacio o A del mando. Si cruzan, pierdes una vida. Vence al jefe para recuperar una.")}</p>
  <p>${t("Boss Rush · Beat all four guardians. Faster wins earn more.", "Jefes · Vence a los cuatro. Gana más puntos por rapidez.")}</p>`;
  for (const [kind, text] of [
    ["shield", t("Block one hit", "Bloquea un golpe")],
    ["split", t("Triple fire", "Disparo triple")],
    ["pulse", t("Clear sparks and recharge", "Limpia chispas y recarga")],
  ] as const) {
    const row = document.createElement("span"),
      icon = document.createElement("canvas");
    icon.width = icon.height = 52;
    const pen = icon.getContext("2d")!;
    pen.scale(2, 2);
    capsule(pen, { kind, x: 13, y: 13 });
    row.append(icon, text);
    guide.append(row);
  }
  help.before(guide);
  const toolbar = document.createElement("button");
  toolbar.id = "siMenu";
  toolbar.textContent = t("Menu", "Menú");
  const status = document.createElement("span");
  status.className = "siStage";
  root.querySelector("header")!.append(toolbar, status);
  const brand = document.createElement("div");
  brand.className = "siBrand";
  brand.innerHTML = "SPACE <span>INVASION</span>";
  root.append(brand);
  const meter = root.querySelector<HTMLButtonElement>('[data-act="boost"]')!;
  const route = document.createElement("div");
  route.className = "siRoute";
  root.append(route);
  function chart() {
    route.replaceChildren();
    const count = game.rush ? sectors.length : stages,
      current = (game.wave - 1) % count;
    for (let i = 0; i < count; i++) {
      const node = document.createElement("span");
      node.className = i < current ? "past" : i === current ? "here" : "";
      if (i === current) node.setAttribute("aria-current", "step");
      const boss = game.rush || i === count - 1;
      const icon = document.createElement("canvas");
      icon.width = 84;
      icon.height = 52;
      craft(
        icon.getContext("2d")!,
        boss ? 5 : [1, 3, 2][i],
        42,
        26,
        boss ? 1.8 : 3,
        game.rush ? i : game.zone,
      );
      node.append(
        icon,
        game.rush
          ? sectors[i].boss
          : boss
            ? game.sector.boss
            : String(game.wave - current + i).padStart(2, "0"),
      );
      route.append(node);
    }
  }
  const progress = document.createElement("progress");
  progress.setAttribute("aria-label", t("Burst ready", "Carga de ráfaga"));
  progress.max = tuning.charge;
  root.querySelector("footer")!.after(progress);
  const set = (el: HTMLElement, value: string) => {
    if (el.textContent !== value) el.textContent = value;
  };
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
    game.begin(1, rush);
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
    if (!game.rush && game.wave > (ctx.saved.topWave || 1))
      ctx.save({ topWave: game.wave });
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
  const legend = () => (game.boss ? game.sector.boss : game.sector.name);
  const number = () => String(game.wave).padStart(2, "0");
  function updateHUD() {
    if (lastStage !== game.wave) {
      lastStage = game.wave;
      chart();
      root.style.setProperty("--ink", game.sector.planet[0]);
      title.textContent = challenge || modeName(game.rush);
      status.textContent =
        (game.boss ? t("Boss", "Jefe") : t("Wave", "Oleada")) +
        " " +
        number() +
        " · " +
        legend();
    }
    const life = "♥".repeat(game.life) + "♡".repeat(tuning.life - game.life);
    game.status = (game.shield ? "◈ " : "") + life;
    const ready = game.charge === 0;
    game.controls[1][1] = !game.active
      ? t("Launch", "Despegar")
      : game.firing
        ? t("Firing", "Activa")
        : ready
          ? t("Burst", "Ráfaga")
          : Math.ceil(game.charge) + " s";
    meter.classList.toggle("siHot", game.firing);
    meter.classList.toggle("siCooling", !ready && !game.firing);
    const value = tuning.charge - game.charge;
    if (progress.value !== value) progress.value = value;
    game.hint =
      game.feedbackTime > 0
        ? game.feedback
        : failed
          ? t("Save unavailable", "No se pudo guardar")
          : delay > 0
            ? t("Ready…", "Prepárate…")
            : !game.active
              ? t(
                  "Drag or use ← → to move · Auto-fire",
                  "Arrastra o usa ← → para moverte · Disparo automático",
                )
              : game.cleared
                ? t("Sector secured", "Zona despejada")
                : game.safe > 1
                  ? t("Hit · Brief protection", "Impacto · Protección breve")
                  : game.split > 0
                    ? t("Triple fire", "Disparo triple") +
                      " · " +
                      Math.ceil(game.split) +
                      " s"
                    : game.chain > 1
                      ? t("Chain ×", "Racha ×") + game.chain
                      : game.boss
                        ? t(
                            "Dodge the marked paths",
                            "Evita las trayectorias marcadas",
                          )
                        : game.wave === 1 && game.kills < 4
                          ? t(
                              "Dodge red sparks · Tap Burst",
                              "Evita las chispas rojas · Toca Ráfaga",
                            )
                          : game.drops.length
                            ? t(
                                "Catch the glowing capsules",
                                "Atrapa las cápsulas brillantes",
                              )
                            : game.drop > 85
                              ? t("Hold the line!", "¡Defiende la línea!")
                              : t("Remaining ", "Quedan ") + game.foes.length;
  }
  function describe() {
    const canvas = menu.querySelector("canvas")!,
      pen = canvas.getContext("2d")!;
    pen.setTransform(2, 0, 0, 2, 0, -445);
    cosmos(pen, game.zone);
    pen.setTransform(2, 0, 0, 2, 0, 0);
    craft(pen, 0, 106, 39, 3);
    craft(pen, 5, 230, 41, 2.8, game.zone);
    set(
      menu.querySelector("small")!,
      challenge ||
        modeName(game.rush) +
          " · " +
          t("Best ", "Récord ") +
          (ctx.saved[game.record] || 0),
    );
    set(
      btn("invasionRun"),
      legend() +
        " " +
        game.wave +
        " · " +
        game.score +
        " pts · " +
        "♥".repeat(game.life),
    );
    set(
      primary,
      game.started ? t("Continue", "Continuar") : t("Play", "Jugar"),
    );
    set(
      mode,
      variant
        ? t("Leave challenge", "Salir del reto")
        : t("Switch to ", "Cambiar a ") + modeName(!game.rush),
    );
  }
  function showHelp(on: boolean) {
    guide.hidden = !on;
    for (const el of [primary, mode, vote, exit, btn("invasionRun")]) el.hidden = on;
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
    hud.classList.toggle("siHome", open);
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
  primary.onclick = () => {
    home(false);
    if (!game.active) game.key("ok");
  };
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
    ctx.save({ bossMode: +game.rush });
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
    if (el.querySelector("#invasionHome")) return;
    const section = el.querySelector("section")!;
    section.classList.add("siPause");
    const button = document.createElement("button");
    button.id = "invasionHome";
    button.textContent = t("Main menu", "Menú principal");
    button.onclick = () => {
      if (kind === "end") {
        leave();
        return;
      }
      resume();
      home(true);
    };
    section.addEventListener("keydown", (e) => {
      const step =
        Number(e.key === "ArrowDown" || e.key === "ArrowRight") -
        Number(e.key === "ArrowUp" || e.key === "ArrowLeft");
      if (!step) return;
      const items = Array.from(
        section.querySelectorAll<HTMLButtonElement>(
          ".panel-actions button:enabled",
        ),
      ).filter((b) => b.offsetWidth);
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(i + step + items.length) % items.length]?.focus();
      e.preventDefault();
    });
    if (kind === "paused") {
      restart.before(button);
      section.querySelector("p")!.textContent =
        (challenge || modeName(game.rush)) +
        " · " +
        legend() +
        " " +
        game.wave +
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
  initialize(!variant && !!ctx.saved.bossMode, ctx.restart);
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
    if (pitch === 220) audio.noise(0.19, 0.14, 650);
    if (pitch === 790) audio.tone(310, 1350, 0.24, 0.09, "triangle");
    if (pitch === 680) audio.tone(890, 1220, 0.14, 0.08, "sine", 0.08);
    if (pitch === 930 || pitch === 950)
      for (const [i, n] of [523, 659, 784, 1046].entries())
        audio.tone(n, n, 0.18, 0.08, "sine", i * 0.095);
  };
  function prepare() {
    updateHUD();
    if (game.over)
      game.status =
        (game.won
          ? t("Four guardians defeated", "Cuatro guardianes vencidos")
          : t("Out of lives", "Sin vidas")) +
        " · " +
        (game.rush ? t("Boss ", "Jefe ") : t("Wave ", "Oleada ")) +
        game.wave +
        " · " +
        game.kills +
        " " +
        t("defeated", "derribados");
  }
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
      const level = game.wave,
        life = game.life;
      base.update(dt);
      clock += dt;
      if (
        game.over ||
        game.wave !== level ||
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
      hud.classList.remove("siHome");
      base.destroy();
    },
    recordKey: () => game.record,
    canChallenge: () => !game.rush,
    replay: () => ({ seed: game.seed, level: 1 }),
  };
}
