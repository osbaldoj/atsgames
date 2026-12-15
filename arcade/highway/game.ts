import { steering } from "./steering";
import {
  loadDrive,
  saveDrive,
  clearDrive,
  openMenu,
  takeMenu,
} from "./session";
import { adaptLegacyPause, clearChallengeRoute } from "../kit/pause";
import { footprints } from "./collision";
declare const __QA__: boolean;
import { cars, available, paints, paintCount, closeCalls } from "./garage";
import { WebGLRenderer } from "three";
import { Race, ready, tune, pursuit, type Signal } from "./sim";
import { DriveView } from "./render";
import { q, svg, type GameContext, type Game } from "../kit/core";
export async function create(ctx: GameContext): Promise<Game> {
  await ready;
  const { hud, canvas, seed, audio, input, t } = ctx;
  const challenge =
    ctx.variant === "daily"
      ? t("Daily challenge", "Reto diario")
      : ctx.variant === "friend"
        ? t("Friend challenge", "Duelo")
        : "";
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const view = new DriveView(renderer, ctx.reducedMotion);
  const debug =
    typeof __QA__ !== "undefined" &&
    __QA__ &&
    new URLSearchParams(location.search).has("collisions")
      ? footprints(view.scene)
      : null;
  hud.innerHTML = `<div class="drive"><div class="score"><small>${t("SCORE", "PUNTOS")}</small><strong id="score">000000</strong><b id="chain"></b><div id="health"></div></div>
 <div class="speed"><strong id="speed"></strong> km/h <span id="dist"></span><div class="lanes" role="img"><i></i><i></i><i></i></div></div>
 <div class="notice" aria-live="polite"></div><div id="alert"></div>
 <div class="controls"><div class="turns"><button data-act="left" aria-label="${t("Left", "Izquierda")}">${svg("left")}</button><button data-act="right" aria-label="${t("Right", "Derecha")}">${svg("right")}</button></div>
 <div><button data-act="brake">${t("Brake", "Freno")}</button><button data-act="boost">${svg("boost")}Nitro<progress max="100"></progress></button></div></div>
 <div class="hint"></div>
 <button id="garage" aria-label="${t("Garage", "Taller")}"><svg viewBox="0 0 24 24"><path d="M2 11L5 5H19L22 11V18H2ZM3 11H21M6 14H8M16 14H18M5 18V20M19 18V20"/></svg><progress id="garageMeter" aria-hidden="true"></progress></button>
 <div id="shop" role="dialog" aria-modal="true" aria-labelledby="garageTitle" hidden><div class="pit"><svg class="carBadge" viewBox="0 0 100 72" aria-hidden="true">
 <ellipse fill="#080c1b" cx="50" cy="62" rx="49" ry="6"/>
 <path fill="#0a1024" d="M7 44h17v17H7zM76 44h17v17H76z"/>
 <path fill="var(--paint)" d="M6 53V34l10-6 9-16h50l9 16 10 6v19z"/>
 <path fill="#0b1531" d="M21 28l7-12h44l7 12zM9 38h82v12H9z"/>
 <path fill="#f7e4ae" d="M42 41h16v6H42zM42 12h6v4h-6zM52 12h6v4h-6z"/>
 <path fill="#fc4932" d="M13 40h20v6H13zM67 40h20v6H67z"/>
 <path class="wing" fill="#98adc9" d="M5 29h90v4H5z"/>
 <path class="rack" fill="var(--paint)" d="M22 13V5h56v8z"/></svg>
 <small>${challenge || "HIGHWAY OUTLAWS"}</small><h2 id="garageTitle">${t("Garage", "Taller")}</h2><b id="currentRun"></b></div><div class="custom"><strong id="nextCar"></strong><progress id="garageGoal" aria-labelledby="nextCar"></progress><p></p><button id="swap"></button><button id="respray"></button></div><div class="garageActions"><button id="goDrive">${t("Drive", "Conducir")}</button>${challenge ? `<button id="leaveRace">${t("Leave challenge", "Salir del reto")}</button>` : ""}<button id="backArcade">${t("Back to Arcade", "Volver al catálogo")}</button></div></div></div>`;
  let highlightUntil = 0;
  let msg = 0,
    delay = 0;
  const notice = q(".notice"),
    speed = q("#speed"),
    score = q("#score"),
    health = q("#health"),
    lanes = q(".lanes"),
    dist = q("#dist"),
    alert = q("#alert"),
    chain = q("#chain"),
    hint = q(".hint");
  const boost = q("[data-act=boost]"),
    bar = q<HTMLProgressElement>("[data-act=boost] progress");
  const controls = {
    touch: t(
      "Tap an arrow or swipe to change lanes",
      "Toca una flecha o desliza para cambiar de carril",
    ),
    pad: t("Stick · LT brake · A nitro", "Stick · LT freno · A nitro"),
    keyboard: t(
      "← → steer · S brake · Space nitro",
      "← → girar · S frenar · Espacio nitro",
    ),
  };
  const show = (text: string, time = 1.1) => {
    if (r.time < highlightUntil) return;
    notice.textContent = text;
    msg = time;
  };
  const emit = (s: Signal) => {
    switch (s) {
      case "coin":
        audio.tone(890 + (r.coins % 3) * 130, 1510, 0.14);
        audio.tone(1350, 1840, 0.21, 0.06, "triangle", 0.06);
        break;
      case "near":
        if (
          r.near === closeCalls.target &&
          (ctx.saved.closeCalls || 0) < closeCalls.target
        ) {
          ctx.save({ closeCalls: r.near });
          earned.push(t("Neon paint", "Pintura neón"));
          show(t("Neon paint unlocked!", "¡Pintura neón disponible!"), 1.6);
          garage.classList.add("unlocked");
          audio.tone(880, 1320, 0.4, 0.11, "sine", 0.15);
        } else
          show(
            t("Close call", "¡Por poco!") +
              " +" +
              50 * r.chain +
              " · " +
              "Nitro",
          );
        view.pass(r.lastSide);
        audio.noise(0.25, 0.16, 1500, r.lastSide * 0.76);
        audio.tone(380, 890, 0.29);
        break;
      case "nitro":
        show("Nitro!");
        audio.noise(0.89, 0.24, 990);
        audio.tone(93, 632, 0.71, 0.16, "sawtooth");
        break;
      case "siren":
        for (let i = 0; i < 3; i++)
          audio.tone(560, 1010, 0.62, 0.18, "sine", i * 0.52);
        break;
      case "pileup":
        audio.noise(0.25, 0.12, 1050);
        break;
      case "outfoxed":
      case "patrolCrash": {
        const clutch = s === "outfoxed";
        audio.noise(0.32, 0.23, 870, r.copLane * 0.68);
        audio.tone(155, 46, 0.22, 0.17, "triangle");
        audio.tone(570, 790, 0.19, 0.1, "triangle", 0.12);
        if (clutch) audio.tone(800, 1320, 0.28, 0.12, "triangle", 0.26);
        const label = clutch
          ? t("Last-second dodge!", "¡Esquiva al límite!")
          : t("Patrol crashed", "¡Patrulla chocó!");
        show(
          label + " +" + (clutch ? pursuit.dodgeBonus : pursuit.escapeBonus),
          1.4,
        );
        highlightUntil = r.time + 1.4;
        mirror.dataset.lane = String(r.copLane);
        mirror.classList.add("collision");
        labelResult = label;
        bonusResult = clutch ? pursuit.dodgeBonus : pursuit.escapeBonus;
        break;
      }
      case "escape":
        show(t("Escaped", "Escapaste") + " +" + pursuit.escapeBonus);
        audio.tone(420, 940);
        break;
      case "debris":
        view.impact(r.lastSide, 0.22);
        audio.noise(0.105, 0.15, 1100, r.lastSide * 0.55);
        audio.tone(160, 72, 0.13, 0.1, "triangle");
        show(t("Debris · slowed", "Objeto · pierdes velocidad"), 0.86);
        break;
      case "scrape":
        view.impact(r.lastSide, 0.53);
        audio.noise(0.32, 0.17, 3600, r.lastSide * 0.75);
        audio.tone(540, 180, 0.16, 0.055, "sawtooth");
        show(t("Scrape · combo lost", "Roce · fin de racha"), 1.1);
        break;
      case "hit":
        highlightUntil = 0;
        view.impact(r.lastSide, 1);
        audio.noise(0.48, 0.31, 680, r.lastSide * 0.45);
        audio.noise(0.19, 0.18, 2900, -r.lastSide * 0.35);
        audio.tone(116, 29, 0.38, 0.36, "sawtooth");
        show(t("Impact · −1 armor", "Choque · −1 blindaje"));
        break;
    }
  };
  const inChallenge = !!ctx.variant;
  if (ctx.restart && !inChallenge) clearDrive();
  const parked = !inChallenge && takeMenu();
  const prior = inChallenge || ctx.restart ? undefined : loadDrive(emit);
  const r = prior?.race ?? new Race(seed, emit);
  view.camX = r.x * 0.75;
  const shop = q("#shop"),
    garage = q("#garage");
  const meter = q<HTMLProgressElement>("#garageMeter");
  const goal = q<HTMLProgressElement>("#garageGoal");
  let lineup = available(ctx.saved.distance || 0);
  let lastBest = -1;
  const earned: string[] = [];
  function unlockProgress(force = false) {
    const best = Math.max(ctx.saved.distance || 0, Math.floor(r.distance));
    if (!force && best === lastBest) return;
    lastBest = best;
    if (cars[lineup.length]?.record <= best) {
      const next = available(best);
      for (const unlocked of next.slice(lineup.length))
        earned.push(unlocked.name);
      lineup = next;
      checkpoint();
      show(
        t("Unlocked", "Disponible") + " · " + earned[earned.length - 1],
        2.1,
      );
      audio.tone(392, 601, 0.23, 0.13, "triangle");
      audio.tone(660, 886, 0.37, 0.14, "triangle", 0.11);
      garage.classList.add("unlocked");
    }
    const target = cars[lineup.length];
    for (const bar of [meter, goal]) {
      bar.hidden = !target;
      if (target) {
        bar.max = target.record;
        bar.value = best;
      }
    }
    if (!shop.hidden || force) {
      q("#nextCar").textContent = target
        ? target.name + " · " + t("Unlock at ", "Meta ") + target.record + " m"
        : t("All cars unlocked", "Todos los autos disponibles");
      q("#shop p").textContent =
        t("Best", "Récord") +
        " " +
        best +
        " m" +
        (target
          ? " · " + (target.record - best) + t(" m to go", " m restantes")
          : "");
      q<HTMLButtonElement>("#swap").disabled =
        inChallenge || lineup.length === 1;
      q("#swap").textContent = inChallenge
        ? r.model.name + t(" · Challenge", " · Reto")
        : lineup.length > 1
          ? "‹  " + r.model.name + "  ›"
          : r.model.name;
    }
  }
  const choices = () => paintCount(ctx.saved.closeCalls || 0);
  let savedAt = r.distance;
  const startCoins = (ctx.saved.coins || 0) - r.coins;
  let car = inChallenge ? 0 : (ctx.saved.car || 0) % lineup.length,
    paint = (ctx.saved.paint || 0) % choices();
  let usedUpgrade = prior?.upgraded ?? false;
  function updateCar() {
    view.customize(paint, car);
    shop.style.setProperty(
      "--paint",
      "#" + paints[paint].toString(16).padStart(6, "0"),
    );
    r.model = lineup[car];
    shop.dataset.car = String(car);
    q("#respray").textContent =
      t("Paint", "Pintura") +
      " · " +
      (paint + 1) +
      "/" +
      choices() +
      ((ctx.saved.closeCalls || 0) < closeCalls.target
        ? " · " +
          t("Near misses", "Al límite") +
          " " +
          r.near +
          "/" +
          closeCalls.target
        : "");
    unlockProgress(true);
  }
  updateCar();
  const steer = steering(ctx, () => shop.hidden && r.armor > 0);
  const drive = q("#goDrive");
  function toggleShop(visible: boolean) {
    steer.reset();
    shop.hidden = !visible;
    resetConfirm();
    garage.inert = visible;
    garage.setAttribute("aria-expanded", String(visible));
    q(".drive .controls").inert = visible;
    if (!visible) {
      ctx.save(inChallenge ? { paint } : { car, paint });
      delay = r.time > 0 ? 0.62 : 0;
      garage.focus({ preventScroll: true });
    } else {
      garage.classList.remove("unlocked");
      updateCar();
      checkpoint();
      drive.textContent =
        r.time > 0 ? t("Continue", "Continuar") : t("Drive", "Conducir");
      q("#currentRun").textContent =
        Math.floor(r.distance) + " m · " + r.score + " " + t("pts", "pts");
      drive.focus({ preventScroll: true });
    }
  }
  shop.onkeydown = (e) => {
    if (e.key !== "Tab") return;
    const buttons = [
      ...shop.querySelectorAll<HTMLButtonElement>("button:enabled"),
    ];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[
      (i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length
    ]?.focus();
    e.preventDefault();
  };
  garage.onclick = () => toggleShop(shop.hidden);
  drive.onclick = () => toggleShop(false);
  function returnToGarage() {
    openMenu();
    if (ctx.openGameMenu) return ctx.openGameMenu();
    clearChallengeRoute();
    const restart = document.querySelector<HTMLButtonElement>("#restart");
    if (restart) restart.click();
    else location.reload();
  }
  // Only one destructive destination can be armed at a time.
  let cancelConfirmation: (() => void) | undefined;
  function resetConfirm() {
    cancelConfirmation?.();
    cancelConfirmation = undefined;
  }
  function confirmDiscard(button: HTMLElement, label: string) {
    const onConfirm = button.onclick!;
    button.onclick = (e) => {
      if (button.dataset.confirm) {
        resetConfirm();
        return onConfirm.call(button, e);
      }
      resetConfirm();
      const original = button.textContent;
      button.dataset.confirm = "yes";
      button.textContent = label;
      cancelConfirmation = () => {
        button.textContent = original;
        delete button.dataset.confirm;
      };
    };
  }
  const leaveLabel = t("Leave and lose run?", "¿Abandonar la carrera?");
  q("#backArcade").onclick = () => ctx.quit?.();
  if (challenge) {
    q("#leaveRace").onclick = returnToGarage;
    confirmDiscard(q("#leaveRace"), leaveLabel);
    confirmDiscard(
      q("#backArcade"),
      t("Abandon for Arcade?", "¿Salir y perder el reto?"),
    );
  }
  q("#swap").onclick = () => {
    car = (car + 1) % lineup.length;
    updateCar();
    checkpoint();
  };
  q("#respray").onclick = () => {
    paint = (paint + 1) % choices();
    updateCar();
    checkpoint();
  };
  function checkpoint() {
    savedAt = r.distance;
    if (!inChallenge && !saveDrive(r, usedUpgrade))
      show(t("Unable to save", "No se pudo guardar"));
    ctx.save({
      coins: startCoins + r.coins,
      closeCalls: Math.max(ctx.saved.closeCalls || 0, r.near),
      distance: Math.max(ctx.saved.distance || 0, Math.floor(r.distance)),
      ...(inChallenge ? {} : { car }),
      paint,
    });
  }
  let ended = 0,
    lastLane = NaN,
    lastArmor = -1,
    charged = r.charge >= 50;
  function panel(p: HTMLElement, kind: "paused" | "end", resume: () => void) {
    const section = p.querySelector("section")!;
    if (section.classList.contains("pitPause")) return;
    section.classList.add("pitPause");
    const restart = p.querySelector<HTMLButtonElement>("#restart")!;
    const menu = document.createElement("button");
    menu.id = "highwayMenu";
    menu.textContent = t("Main menu", "Menú principal");
    menu.onclick = () => {
      if (kind === "end") return returnToGarage();
      resume();
      toggleShop(true);
    };
    if (kind === "paused") {
      restart.before(menu);
      section.querySelector("p")!.textContent =
        r.model.name +
        " · " +
        Math.floor(r.distance) +
        " m · " +
        r.score +
        " pts";
      confirmDiscard(
        restart,
        t("Discard this drive?", "¿Descartar y reiniciar?"),
      );
      if (challenge)
        confirmDiscard(p.querySelector<HTMLElement>("#exit")!, leaveLabel);
    } else {
      restart.after(menu);
      restart.textContent = t("Race again", "Otra carrera");
    }
  }
  function menuInput() {
    const step =
      Number(input.tap("brake") || input.tap("down")) -
      Number(input.tap("gas") || input.tap("up"));
    if (step) {
      const buttons = [
        ...shop.querySelectorAll<HTMLButtonElement>("button:enabled"),
      ];
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(i + step + buttons.length) % buttons.length]?.focus();
    }
    if (input.tap("ok") || input.tap("boost")) {
      if (shop.contains(document.activeElement))
        (document.activeElement as HTMLElement).click();
      else drive.click();
    } else if (input.tap("secondary")) drive.click();
    else if (input.tap("left")) q("#swap").click();
    else if (input.tap("right")) q("#respray").click();
  }
  const rearLanes = [
    t("Left", "Izq."),
    t("Center", "Centro"),
    t("Right", "Der."),
  ];
  const mirror = document.createElement("div");
  mirror.className = "mirror";
  mirror.innerHTML = `<span class="rearRoad" aria-hidden="true"><i></i></span><span class="rearLabel"></span><b></b>`;
  const label = mirror.querySelector(".rearLabel")!,
    reading = mirror.querySelector("b")!;
  let warned = false,
    labelResult = "",
    bonusResult = 0;
  function updateMirror(cop: Race["chaser"]) {
    if (r.time < highlightUntil) {
      if (!mirror.isConnected) alert.append(mirror);
      if (label.textContent !== labelResult) {
        label.textContent = labelResult;
        reading.textContent = "+" + bonusResult;
      }
      mirror.classList.remove("danger");
      hud.classList.remove("chase");
      return;
    }
    if (!r.warning && !cop && !mirror.isConnected) return;
    mirror.classList.remove("collision");
    if (!r.warning && !cop) {
      if (mirror.isConnected) mirror.remove();
      hud.classList.remove("chase");
      warned = false;
      return;
    }
    if (!mirror.isConnected) alert.append(mirror);
    hud.classList.add("chase");
    const lane = cop?.lane ?? r.copLane;
    const gap = cop ? r.distance - cop.body.translation().y : 0;
    const atRisk =
      !!cop &&
      gap > 0 &&
      gap <= pursuit.danger &&
      Math.abs(r.x - lane * tune.width) < tune.width * 0.5;
    const state = !cop
      ? t("Patrol", "Patrulla")
      : gap <= 0
        ? gap < -2
          ? t("Ahead", "Delante")
          : t("Alongside", "Al lado")
        : t("Behind", "Detrás");
    const text = state + " · " + rearLanes[lane + 1];
    const value = cop
      ? Math.ceil(Math.abs(gap)) + " m"
      : Math.ceil(r.warning) + " s";
    if (label.textContent !== text) label.textContent = text;
    if (reading.textContent !== value) reading.textContent = value;
    if (mirror.dataset.lane !== String(lane))
      mirror.dataset.lane = String(lane);
    mirror.classList.toggle("danger", atRisk);
    if (atRisk && !warned && shop.hidden && delay <= 0) {
      warned = true;
      audio.tone(735, 980, 0.12, 0.085, "triangle");
      audio.tone(735, 1110, 0.12, 0.085, "triangle", 0.14);
    }
  }
  function finish() {
    ctx.finish(
      r.score,
      t("Armor depleted", "Sin blindaje") +
        " · " +
        Math.floor(r.distance) +
        " m<br>" +
        r.near +
        " " +
        t("close calls", "casi choques") +
        " · " +
        r.coins +
        " " +
        t("coins", "monedas") +
        (earned.length
          ? "<br>" + t("Unlocked", "Disponibles") + " · " + earned.join(" · ")
          : ""),
    );
  }
  return {
    panel,
    start() {
      if (prior || parked) toggleShop(true);
      hint.textContent =
        controls[input.method as keyof typeof controls] ?? controls.touch;
    },
    update(dt) {
      if (ended) {
        ended -= dt;
        if (ended <= 0 || input.tap("ok") || input.tap("boost")) finish();
        return;
      }
      if (!shop.hidden) return menuInput();
      if (input.tap("ok") || input.tap("secondary")) {
        garage.click();
        return;
      }
      if (delay > 0 && !input.edges.size) {
        delay -= dt;
        return;
      }
      delay = 0;
      const move = steer.move(dt, r.model.grip);
      if (move) {
        const key = q(move < 0 ? "[data-act=left]" : "[data-act=right]");
        if (!ctx.reducedMotion)
          key.animate([{ filter: "brightness(1.7)" }, { filter: "none" }], {
            duration: 145,
          });
        if (Math.abs(r.lane + move) <= 1)
          audio.noise(0.19, 0.09, 1900, move * 0.52);
      }
      if (car !== 0) usedUpgrade = true;
      r.step({
        move,
        brake: input.brake || +input.down("brake"),
        boost: input.tap("boost"),
        gas: input.trigger || +input.down("gas"),
      });
      unlockProgress();
      if (r.distance - savedAt >= tune.saveInterval) checkpoint();
      if (r.armor <= 0) {
        ended = ctx.reducedMotion ? 0.16 : 0.62;
        checkpoint();
        garage.hidden = true;
      }
      msg -= dt;
      if (msg <= 0) notice.textContent = "";
    },
    draw(dt) {
      debug?.draw(r);
      view.draw(r, shop.hidden && delay <= 0 ? dt : 0);
      audio.engine(shop.hidden ? r.speed : 0);
      speed.textContent = String(Math.round(r.speed * 3.6));
      score.textContent = String(r.score).padStart(6, "0");
      chain.textContent = r.chain > 1 ? " ×" + r.chain : "";
      dist.textContent = Math.floor(r.distance) + " m · " + r.coins + " ◆";
      speed.classList.toggle("redline", r.boost > 0);
      if (lastLane !== r.lane) {
        const labels = [
          t("Left lane", "Carril izquierdo"),
          t("Center lane", "Carril central"),
          t("Right lane", "Carril derecho"),
        ];
        lanes.setAttribute("aria-label", labels[r.lane + 1]);
        Array.from(lanes.children).forEach((bar, index) =>
          bar.classList.toggle("active", index === r.lane + 1),
        );
        lastLane = r.lane;
      }
      if (lastArmor !== r.armor) {
        health.innerHTML = [1, 2, 3]
          .map((i) => `<i class="${i <= r.armor ? "ok" : ""}"></i>`)
          .join("");
        lastArmor = r.armor;
      }
      const pursuing = r.chaser;
      updateMirror(pursuing);
      bar.value = r.charge;
      boost.classList.toggle("charged", r.charge >= 50);
      if (r.charge >= 50 && !charged) {
        audio.tone(440, 660, 0.12, 0.07, "triangle");
        audio.tone(660, 880, 0.15, 0.06, "triangle", 0.08);
        if (msg <= 0) show(t("Nitro ready", "Nitro listo"));
      }
      charged = r.charge >= 50;
      hud.classList.toggle("impact", view.shake > 0.55);
      hud.classList.toggle("turbo", r.boost > 0);
      const tip =
        r.time < 5 && !r.warning && !pursuing
          ? (controls[input.method as keyof typeof controls] ?? controls.touch)
          : "";
      if (hint.textContent !== tip) hint.textContent = tip;
    },
    resize(dpr) {
      view.resize(dpr);
    },
    back() {
      if (shop.hidden) return false;
      toggleShop(false);
      return true;
    },
    suspend() {
      if (r.armor > 0) return false;
      finish();
      return true;
    },
    pause() {
      resetConfirm();
      checkpoint();
      steer.reset();
      if (!ctx.openGameMenu) adaptLegacyPause(hud, panel);
    },
    resume() {
      resetConfirm();
      delay = 0.55;
    },
    destroy() {
      if (!garage.hidden) checkpoint();
      hud.classList.remove("chase", "impact", "turbo");
      steer.destroy();
      r.destroy();
      debug?.destroy();
      view.destroy();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    canChallenge: () => !usedUpgrade,
    replay: () => ({ seed: r.seed, level: 1 }),
    snapshot: () => ({
      menu: !shop.hidden,
      near: r.near,
      angle: r.player.rotation(),
      time: r.time,
      distance: r.distance,
      car,
      paint,
      lane: r.lane,
      copLane: r.copLane,
      alert: r.warning,
      actors: r.actors.map((a) => ({
        lane: a.lane,
        speed: a.body.linvel().y,
        passed: a.passed,
        wreck: a.wreck,
        kind: a.kind,
        hit: a.hit,
        gap: a.body.translation().y - r.distance,
      })),
      x: r.x,
      speed: r.speed,
      armor: r.armor,
      scrapes: r.scrapes,
      debris: r.debris,
      wave: r.wave,
      spin: view.spin,
      steer: view.turn,
      score: r.score,
      charge: r.charge,
      calls: renderer.info.render.calls,
      geometries: renderer.info.memory.geometries,
    }),
  };
}
