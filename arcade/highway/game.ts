import { DriveAudio } from "./audio";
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
import { cars, available, closeCalls } from "./garage";
import { workshop } from "./workshop";
import { design, goals, goalKey } from "./custom";
import { district, districts } from "./districts";
import { WebGLRenderer } from "three";
import { Race, ready, tune, halfHeart, pursuit, type Signal } from "./sim";
import { DriveView } from "./render";
import { q, svg, type GameContext, type Game } from "../kit/core";
export async function create(ctx: GameContext): Promise<Game> {
  await ready;
  const { hud, canvas, seed, audio, input, t } = ctx;
  const mix = new DriveAudio(audio);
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
  hud.innerHTML = `<div class="drive"><div class="score"><small id="zone"></small><strong id="score" aria-label="${t("Score", "Puntos")}">000000</strong><b id="chain"></b><div id="health" role="img"></div><b id="loss" role="status"></b></div>
 <div class="speed"><div class="dash"><b id="gear"></b><i id="rpm" aria-hidden="true"></i></div><strong id="speed"></strong> km/h <span id="dist"></span><div class="lanes" role="img"><i></i><i></i><i></i></div></div>
 <div class="notice" aria-live="polite"></div><div id="alert"></div>
 <div class="controls"><div class="turns"><button data-act="left" aria-label="${t("Left", "Izquierda")}">${svg("left")}</button><button data-act="right" aria-label="${t("Right", "Derecha")}">${svg("right")}</button></div>
 <div><button data-act="brake">${t("Brake", "Freno")}</button><button data-act="boost">${svg("boost")}Nitro<progress aria-label="${t("Nitro charge", "Carga de nitro")}" max="100"></progress></button></div></div>
 <div class="hint"></div>
 <button id="garage" aria-label="${t("Garage", "Taller")}"><svg viewBox="0 0 24 24"><path d="M2 11L5 5H19L22 11V18H2ZM3 11H21M6 14H8M16 14H18M5 18V20M19 18V20"/></svg><progress id="garageMeter" aria-hidden="true"></progress></button>
 <div id="shop" role="dialog" aria-modal="true" aria-labelledby="garageTitle" hidden></div></div>`;
  let highlightUntil = 0;
  let damageTime = 0,
    msg = 0,
    delay = 0;
  const notice = q(".notice"),
    gear = q("#gear"),
    rpm = q("#rpm"),
    lossLabel = q("#loss"),
    speed = q("#speed"),
    zone = q("#zone"),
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
      "← → / A D steer · S brake · Space nitro",
      "← → / A D girar · S frenar · Espacio nitro",
    ),
  };
  const show = (text: string, time = 1.1, kind = "reward") => {
    if (r.time < highlightUntil) return;
    notice.dataset.cue = kind;
    notice.textContent = text;
    msg = time;
  };
  type Impact = keyof typeof tune.damage;
  let lastImpact: Impact | undefined;
  function showDamage(kind: Impact) {
    const loss = tune.damage[kind];
    const amount = loss === halfHeart ? "½" : String(loss);
    const label =
      kind === "scrape"
        ? t("Sideswipe", "Roce lateral")
        : t("Impact", "Choque");
    lossLabel.textContent = label + "  −" + amount + " ♥";
    damageTime = 1.2;
    msg = 0;
    notice.textContent = "";
  }
  // Progress counts patrol cars, even if two payouts share one HUD cue.
  let patrolReward = 0,
    rewardTime = -Infinity;
  const emit = (s: Signal) => {
    const paid = s === "escape" || s === "outfoxed" || s === "patrolCrash";
    if (paid) {
      if (r.time - rewardTime > 1.5) patrolReward = 0;
      patrolReward +=
        s === "outfoxed" ? pursuit.dodgeBonus : pursuit.escapeBonus;
    }
    if (!paid || r.time !== rewardTime)
      mix.play(
        s,
        s === "outfoxed" || s === "patrolCrash" || s === "siren"
          ? r.copLane
          : ["debris", "scrape", "near", "hit"].includes(s)
            ? r.lastSide
            : 0,
      );

    if (paid) rewardTime = r.time;
    if (s === "hit" || s === "scrape") {
      highlightUntil = 0;
      lastImpact = s;
      showDamage(s);
    }
    switch (s) {
      case "coin":
        if (!ctx.reducedMotion)
          dist.animate([{ color: "#ffcf52", scale: "1.15" }, { scale: "1" }], {
            duration: 285,
          });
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
          mix.play("unlock");
        } else
          show(
            t("Close call", "¡Por poco!") +
              " +" +
              50 * r.chain +
              " · " +
              "Nitro",
          );
        view.pass(r.lastSide);
        break;
      case "nitro":
        count("bursts");
        show("Nitro!", 0.69, "boost");
        break;

      case "outfoxed":
      case "patrolCrash": {
        const clutch = s === "outfoxed";
        count("crashes");
        count("escaped");
        if (clutch) count("dodges");

        const label = clutch
          ? t("Last-second dodge!", "¡Esquiva al límite!")
          : t("Patrol crashed", "¡Patrulla chocó!");
        show(label + " +" + patrolReward, 1.4);
        if (r.chaser) break;
        highlightUntil = r.time + 1.4;
        mirror.dataset.lane = String(r.copLane);
        mirror.classList.add("collision");
        labelResult = label;
        bonusResult = patrolReward;
        break;
      }
      case "escape":
        count("escaped");
        show(t("Escaped", "Escapaste") + " +" + patrolReward);
        break;
      case "debris":
        view.impact(r.lastSide, 0.22);

        show(
          t("Debris · slowed", "Objeto · pierdes velocidad"),
          0.86,
          "warning",
        );
        break;
      case "scrape":
        view.impact(r.lastSide, 0.53);
        break;
      case "hit":
        view.impact(r.lastSide, 1);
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
      mix.play("unlock");

      garage.classList.add("unlocked");
    }
    const target = cars[lineup.length];
    meter.hidden = !target;
    if (target) {
      meter.max = target.record;
      meter.value = best;
    }
  }
  let savedAt = r.distance,
    paid = r.coins;
  let usedUpgrade = prior?.upgraded ?? false;
  let car = inChallenge ? 0 : lineup[ctx.saved.car] ? ctx.saved.car : 0;
  if (ctx.saved.legacyCar === undefined)
    ctx.save({
      legacyCar: ctx.saved.car || 0,
      legacyPaint: ctx.saved.paint ?? 0,
      lifetime: ctx.saved.lifetime ?? ctx.saved.coins ?? 0,
    });
  const rewards: Record<string, number> = {};
  function count(key: keyof typeof goals, n = 1) {
    const k = goalKey(key, car),
      prev = rewards[k] ?? ctx.saved[k] ?? 0;
    rewards[k] = prev + n;
    if (prev < goals[key][0] && rewards[k] >= goals[key][0]) {
      const [, en, es] = goals[key];
      earned.push(t(en, es).split(" · ")[0]);
      garage.classList.add("unlocked");
    }
  }
  let applied = "";
  function apply(index: number) {
    const d = design(ctx.saved, index);
    const signature = index + "-" + Object.values(d).join("-");
    if (signature === applied) return;
    applied = signature;
    car = index;
    r.model = cars[car];
    view.customize(d, car);
  }
  apply(car);
  unlockProgress(true);
  const bench = workshop(ctx, renderer, shop, challenge, mix, apply, () =>
    toggleShop(false),
  );
  const steer = steering(ctx, () => shop.hidden && r.armor > 0);
  const drive = q("#goDrive");
  function toggleShop(visible: boolean) {
    brakeTap = gasTap = 0;
    steer.reset();
    shop.hidden = !visible;
    ctx.round?.(visible ? "pause" : "play");
    resetConfirm();
    garage.inert = visible;
    garage.setAttribute("aria-expanded", String(visible));
    q(".drive .controls").inert = visible;
    if (!visible) {
      delay = r.time > 0 ? 0.62 : 0;
      garage.focus({ preventScroll: true });
    } else {
      garage.classList.remove("unlocked");
      checkpoint();
      bench.open(car, r.time > 0);

      q("#currentRun").textContent =
        Math.floor(r.distance) + " m · " + r.score + " " + t("pts", "pts");
      drive.focus({ preventScroll: true });
    }
    if (visible) mix.play("tap");
  }
  const menuButtons = () =>
    Array.from(
      shop.querySelectorAll<HTMLButtonElement>("button:enabled"),
    ).filter((el) => el.offsetWidth);
  shop.onkeydown = (e) => {
    if (e.key !== "Tab") return;
    const buttons = menuButtons();
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[
      (i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length
    ]?.focus();
    e.preventDefault();
  };
  garage.onclick = () => toggleShop(shop.hidden);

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
  function recordClean() {
    if (r.armor !== tune.armor) return;
    const best = rewards.clean ?? ctx.saved.clean ?? 0;
    const current = Math.floor(r.distance);
    if (current > best) count("clean", current - best);
  }
  function checkpoint() {
    count("mastery", Math.max(0, Math.floor(r.distance) - Math.floor(savedAt)));
    const collected = Math.max(0, r.coins - paid);
    count("lifetime", collected);
    paid = r.coins;
    savedAt = r.distance;
    recordClean();
    if (!inChallenge && !saveDrive(r, usedUpgrade))
      show(t("Unable to save", "No se pudo guardar"));
    ctx.save({
      ...rewards,
      coins: (ctx.saved.coins || 0) + collected,
      closeCalls: Math.max(ctx.saved.closeCalls || 0, r.near),
      distance: Math.max(ctx.saved.distance || 0, Math.floor(r.distance)),
      ...(inChallenge ? {} : { car }),
    });
  }
  let brakeTap = 0,
    gasTap = 0;
  let ended = 0,
    lastLane = NaN,
    lastArmor = -1,
    charged = r.charge >= 50;
  function panel(p: HTMLElement, kind: "paused" | "end", resume: () => void) {
    const section = p.querySelector("section")!;
    if (section.classList.contains("pitPause")) return;
    section.classList.add("pitPause");
    section.addEventListener("keydown", (e) => {
      const key = e.key || e.code;
      const step =
        key === "ArrowDown" || key === "ArrowRight"
          ? 1
          : key === "ArrowUp" || key === "ArrowLeft"
            ? -1
            : 0;
      if (!step || e.target instanceof HTMLInputElement) return;
      const items = Array.from(
        section.querySelectorAll<HTMLButtonElement>("button:enabled"),
      ).filter((el) => el.offsetWidth);
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(index + step + items.length) % items.length]?.focus();
      e.preventDefault();
    });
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
      const buttons = menuButtons();
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(i + step + buttons.length) % buttons.length]?.focus();
    }
    if (input.tap("ok") || input.tap("boost")) {
      if (shop.contains(document.activeElement))
        (document.activeElement as HTMLElement).click();
      else drive.click();
    } else if (input.tap("secondary")) bench.back();
    else if (input.tap("left")) q("#prevCar").click();
    else if (input.tap("right")) q("#nextModel").click();
  }
  const rearLanes = [
    t("Left", "Izq."),
    t("Center", "Centro"),
    t("Right", "Der."),
  ];
  const mirror = document.createElement("div");
  mirror.className = "mirror";
  mirror.innerHTML = `<span class="rearRoad" aria-hidden="true"><i></i><i hidden></i></span><span class="rearLabel"></span><b></b>`;
  const label = mirror.querySelector(".rearLabel")!,
    wingMarker = mirror.querySelector<HTMLElement>("i:last-child")!,
    reading = mirror.querySelector("b")!;
  let warned = false,
    attackWarned = false,
    labelResult = "",
    bonusResult = 0;
  function updateMirror(cop: Race["chaser"]) {
    const otherLane = cop ? r.partner(cop)?.lane : r.backupLane;
    const paired = otherLane !== undefined;
    if (wingMarker.hidden === paired) wingMarker.hidden = !paired;
    if (paired && wingMarker.dataset.lane !== String(otherLane))
      wingMarker.dataset.lane = String(otherLane);
    const ai = cop?.interceptor;
    const flank = ai?.phase === "signal" || ai?.phase === "cut";
    mirror.classList.toggle("flank", flank);
    const attack = flank || !!ai?.pressing;
    if (attack && !attackWarned && shop.hidden && delay <= 0) {
      mix.play("attack", cop?.lane ?? r.copLane);
    }
    attackWarned = attack;
    if (!cop && !r.warning && r.time < highlightUntil) {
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
    const headline = flank
      ? t("Side attack", "Cierre lateral")
      : ai?.pressing
        ? t("Nitro or turn!", "¡Nitro o gira!")
        : state + " · " + rearLanes[lane + 1];
    const text = paired
      ? "×2 " + (attack ? headline : cop ? state : t("Patrols", "Patrullas"))
      : headline;
    const value = flank
      ? (ai.target * tune.width > cop!.body.translation().x ? "→" : "←") +
        (ai.phase === "signal"
          ? " " + (ai.warning - ai.clock).toFixed(1) + "s"
          : "")
      : cop
        ? Math.round(Math.abs(gap)) + " m"
        : r.waitingForGap
          ? t("On call", "En espera")
          : Math.ceil(r.warning) + " s";
    if (label.textContent !== text) label.textContent = text;
    if (reading.textContent !== value) reading.textContent = value;
    if (mirror.dataset.lane !== String(lane))
      mirror.dataset.lane = String(lane);
    mirror.classList.toggle("danger", atRisk || flank);
    if (atRisk && !warned && shop.hidden && delay <= 0) {
      warned = true;
      mix.play("risk", lane);
    }
  }
  // Keep the same icons across frames. Only the affected heart pulses.
  const hearts = Array.from({ length: tune.armor }, () => {
    const heart = document.createElement("span");
    heart.innerHTML = svg("heart") + svg("heart");
    health.append(heart);
    return heart;
  });
  function updateHearts(value: number) {
    if (lastArmor === value) return;
    const count = String(value);
    health.setAttribute(
      "aria-label",
      t(
        `${count} of ${tune.armor} hearts`,
        `${count.replace(".", ",")} de ${tune.armor} corazones`,
      ),
    );
    hearts.forEach((heart, index) => {
      const fill = Math.min(1, Math.max(0, value - index));
      heart.style.setProperty("--missing", (1 - fill) * 100 + "%");
      if (
        value < lastArmor &&
        index < lastArmor &&
        fill < 1 &&
        !ctx.reducedMotion
      ) {
        heart.animate(
          [
            { transform: "scale(1.28)", filter: "brightness(2)" },
            { transform: "scale(1)", filter: "none" },
          ],
          { duration: 320, easing: "ease-out" },
        );
      }
    });
    lastArmor = value;
  }
  function finish() {
    ctx.finish(
      r.score,
      (lastImpact === "scrape"
        ? t("Out of hearts · Sideswipe", "Sin corazones · Golpe lateral")
        : t("Out of hearts · Impact", "Sin corazones · Choque directo")) +
        "<br>" +
        Math.floor(r.distance) +
        "\u00a0m · " +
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
        if (Math.abs(r.lane + move) <= 1) mix.play("lane", move);
      }
      if (car !== 0) usedUpgrade = true;
      recordClean();
      const before = district(r.distance);
      // Short key taps can start and finish between two physics frames.
      brakeTap = input.tap("brake") ? 0.12 : Math.max(0, brakeTap - dt);
      gasTap = input.tap("gas") ? 0.12 : Math.max(0, gasTap - dt);
      r.step({
        move,
        brake: input.brake || +(input.down("brake") || brakeTap > 0),
        boost: input.tap("boost"),
        gas: input.trigger || +(input.down("gas") || gasTap > 0),
      });
      if (
        before !== district(r.distance) &&
        districts[district(r.distance)].name === "Midnight"
      )
        count("nights");
      unlockProgress();
      if (r.distance - savedAt >= tune.saveInterval) checkpoint();
      if (r.armor <= 0) {
        ended = ctx.reducedMotion ? 0.16 : 0.62;
        checkpoint();
        garage.hidden = true;
      }
      if (damageTime > 0) {
        damageTime -= dt;
        if (damageTime <= 0) lossLabel.textContent = "";
      }
      msg -= dt;
      if (msg <= 0) notice.textContent = "";
    },
    draw(dt) {
      debug?.draw(r);
      if (!shop.hidden) bench.draw(dt);
      else view.draw(r, delay <= 0 ? dt : 0);
      mix.update(
        shop.hidden ? car : bench.car,
        r,
        shop.hidden ? null : bench.rev,
      );
      if (gear.textContent !== String(mix.gear))
        gear.textContent = String(mix.gear);
      rpm.style.setProperty("--rpm", Math.round(mix.rpm * 100) + "%");
      speed.textContent = String(Math.round(r.speed * 3.6));
      const stage = districts[district(r.distance)];
      const location = t(stage.name, stage.es);
      if (zone.textContent !== location) zone.textContent = location;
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
      updateHearts(r.armor);
      const pursuing = r.threat;
      updateMirror(pursuing);
      boost.classList.toggle("burning", r.boost > 0);
      bar.value = r.charge;
      if (r.boost > 0)
        boost.style.setProperty(
          "--time",
          (100 * r.boost) / tune.duration + "%",
        );
      boost.classList.toggle("charged", r.charge >= 50);
      if (r.charge >= 50 && !charged) {
        mix.play("ready");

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
      bench.resize();
    },
    back() {
      if (shop.hidden) return false;
      bench.back();
      return true;
    },
    suspend() {
      if (r.armor > 0) return false;
      finish();
      return true;
    },
    resultSound(won) {
      mix.result(won);
    },
    pause() {
      mix.stop();
      resetConfirm();
      checkpoint();
      brakeTap = gasTap = 0;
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
      mix.stop();
      steer.destroy();
      r.destroy();
      debug?.destroy();
      bench.destroy();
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
      paint: design(ctx.saved, car).paint,
      lane: r.lane,
      copLane: r.threat?.lane ?? r.copLane,
      patrolPhase: r.threat?.interceptor?.phase,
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
