import type { Game, GameContext } from "../kit/core";
import { Basket, dailySeed, orchard as O, type Effect } from "./sim";
import { View, layout, fruitNames } from "./art";
const dayNumber = () => Math.floor(Date.now() / 86400000);
const looks = [
  ["Citrus", "Cítricos"],
  ["Dusk", "Ocaso"],
  ["Moon", "Luna"],
] as const;
export async function create(ctx: GameContext): Promise<Game> {
  const { canvas, hud, audio, input, t, saved, save } = ctx,
    c = canvas.getContext("2d")!,
    view = new View(c, ctx.reducedMotion);
  const es = t("en", "es") === "es";
  let daily = Boolean(saved.orchardDaily),
    day = dayNumber(),
    peak = saved.orchardRecord || 0,
    dayPeak = saved.orchardDay === day ? saved.orchardHigh || 0 : 0;
  let theme = saved.orchardSkin || 0,
    bank = Math.max(0, Math.floor(saved.orchardHarvest || 0)),
    unlocked = O.unlock.filter((n) => n <= bank).length;
  if (!Number.isInteger(theme) || theme < 0 || theme >= unlocked) theme = 0;
  let clock = 0,
    pointer: number | null = null,
    queued = false,
    paused = false,
    finished = false;
  let width = 0,
    height = 0,
    box = layout(390, 844, 60, 68);
  const scope = new AbortController(),
    opts = { signal: scope.signal };
  hud.innerHTML = `<section id="fruit-merge">
   <div class="fm-score"><strong></strong><small></small></div>
   <p class="fm-call" role="status"></p>
   <div class="fm-controls">
     <button id="fm-mode"></button><span class="fm-goal"></span>
     <button id="fm-sun"></button>
     <button id="fm-skin"></button>
   </div>
 </section>`;
  const el = <T extends HTMLElement = HTMLElement>(name: string) =>
    hud.querySelector<T>(name)!;
  const root = el("#fruit-merge"),
    score = el(".fm-score strong"),
    record = el(".fm-score small"),
    message = el(".fm-call");
  const mode = el<HTMLButtonElement>("#fm-mode"),
    sun = el<HTMLButtonElement>("#fm-sun"),
    skin = el<HTMLButtonElement>("#fm-skin"),
    goal = el(".fm-goal");
  const word = (el: HTMLElement, v: string) => {
    if (el.textContent !== v) el.textContent = v;
  };
  let notice = "",
    until = -1,
    sunReady = false;
  const say = (s: string) => {
    notice = s;
    until = clock + 1.65;
  };
  function effect(e: Effect) {
    view.add(e);
    if (e.type === "drop") audio.tone(310, 165, 0.104, 0.073);
    else if (e.type === "bounce")
      audio.tone(145 + e.tier * 11, 92, 0.094, 0.085, "triangle");
    else if (e.type === "warning") audio.tone(252, 168, 0.29, 0.12);
    else if (e.type === "sun") {
      audio.tone(330, 660, 0.28, 0.119);
      audio.tone(570, 989, 0.21, 0.07, "triangle", 0.085);
    } else {
      const pitch =
        261.63 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][e.tier] / 12);
      audio.tone(0.69 * pitch, pitch, 0.19, 0.13, "triangle");
      audio.tone(pitch * 1.48, pitch * 1.5, 0.29, 0.086, "sine", 0.055);
      if (e.combo >= 2)
        audio.tone(0.98 * pitch, pitch * 2, 0.195, 0.064, "sine", 0.11);
      bank++;
      if (bank === O.unlock[unlocked]) {
        say(
          t("Garden unlocked", "Huerto disponible") +
            " · " +
            t(looks[unlocked][0], looks[unlocked][1]),
        );
        unlocked++;
      } else if (basket.sunlight === O.sunCost && !sunReady && clock > until)
        say(t("Sun ready · Ripen a fruit", "Sol listo · Madura una fruta"));
      else if (e.combo >= 3 && clock > until)
        say(t("Chain", "Cadena") + " ×" + e.combo);
      if (daily) dayPeak = Math.max(dayPeak, basket.score);
      else peak = Math.max(peak, basket.score);
      sunReady = basket.sunlight === O.sunCost;
      dirty = true;
    }
  }
  const make = () =>
    new Basket(daily ? dailySeed(day) : ctx.seed, daily, effect);
  let basket = make(),
    dirty = false;
  function persist() {
    if (!dirty) return;
    dirty = false;
    save({
      orchardHarvest: bank,
      orchardRecord: peak,
      orchardDay: day,
      orchardHigh: dayPeak,
      orchardSkin: theme,
      orchardDaily: +daily,
    });
  }
  function changeDay() {
    if (finished || paused || basket.drops || ctx.variant) return;
    day = dayNumber();
    dayPeak = saved.orchardDay === day ? saved.orchardHigh || 0 : 0;
    daily = !daily;
    basket = make();
    queued = false;
    pointer = null;
    dirty = true;
    persist();
    audio.tone(392, daily ? 660 : 294);
  }
  mode.onclick = changeDay;
  function changeSkin() {
    if (paused || finished || unlocked < 2) return;
    theme = (theme + 1) % unlocked;
    dirty = true;
    persist();
    audio.tone(495, 588, 0.14, 0.083);
  }
  skin.onclick = changeSkin;
  function grow() {
    if (paused || finished || !basket.ripen()) return;
    sunReady = false;
    say(
      t("Ripened", "Maduraste") +
        " · " +
        t(fruitNames[basket.active][0], fruitNames[basket.active][1]),
    );
  }
  sun.onclick = grow;
  function aim(x: number) {
    basket.point((x - box.left) / box.scale);
  }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (
        pointer !== null ||
        paused ||
        !input.playing ||
        finished ||
        !e.isPrimary ||
        e.button !== 0
      )
        return;
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      aim(e.clientX);
    },
    opts,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (
        !paused &&
        (e.pointerId === pointer ||
          (pointer === null && e.pointerType === "mouse"))
      )
        aim(e.clientX);
    },
    opts,
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      aim(e.clientX);
      queued = true;
    },
    opts,
  );
  for (const event of ["lostpointercapture", "pointercancel"] as const)
    canvas.addEventListener(
      event,
      (e) => {
        if (e.pointerId === pointer) pointer = null;
      },
      opts,
    );
  function controls() {
    const b = basket;
    const next = b.queued[0],
      name = fruitNames[b.active],
      after = fruitNames[next];
    const text =
      t(name[0], name[1]) + t(". Next ", ". Sigue ") + t(after[0], after[1]);
    if (canvas.getAttribute("aria-label") !== text)
      canvas.setAttribute("aria-label", text);
    word(score, String(b.score));
    word(
      record,
      (daily ? t("Today", "Hoy") : t("Best", "Récord")) +
        " · " +
        (daily ? dayPeak : peak),
    );
    if (mode.hidden !== !!(b.drops || ctx.variant))
      mode.hidden = !!(b.drops || ctx.variant);
    if (mode.getAttribute("aria-pressed") !== String(daily))
      mode.setAttribute("aria-pressed", String(daily));
    word(mode, (daily ? "✓ " : "") + t("Daily", "Diario"));
    if (goal.hidden === mode.hidden) goal.hidden = !mode.hidden;
    word(
      goal,
      daily
        ? O.dailyDrops -
            b.drops +
            " " +
            t("left", O.dailyDrops - b.drops === 1 ? "restante" : "restantes")
        : b.clock > 0 && b.combo > 1
          ? t("Chain", "Cadena") + " ×" + b.combo
          : b.merges +
            " " +
            (b.merges === 1 ? t("merge", "fusión") : t("merges", "fusiones")),
    );
    if (sun.disabled === b.canRipen) sun.disabled = !b.canRipen;
    word(
      sun,
      "☀ " +
        (sun.disabled ? b.sunlight + "/" + O.sunCost : t("Ripen", "Madurar")),
    );
    if (skin.disabled !== (unlocked === 1)) skin.disabled = unlocked === 1;
    word(
      skin,
      skin.disabled
        ? t("Look", "Tema") + " " + bank + "/" + O.unlock[1]
        : t(looks[theme][0], looks[theme][1]) + " ↻",
    );
    const skinTitle =
      unlocked < O.unlock.length
        ? t("Next garden at ", "Otro huerto a las ") +
          O.unlock[unlocked] +
          t(" merges", " fusiones")
        : t("Change garden", "Cambiar huerto");
    if (skin.title !== skinTitle) skin.title = skinTitle;
    const tip = daily
      ? t("Score ", "Logra ") +
        O.dailyGoal +
        t(" in ", " en ") +
        O.dailyDrops +
        t(" drops", " tiros")
      : t(
          "Aim and release · Match two fruits",
          "Apunta y suelta · Une dos frutas",
        );
    word(
      message,
      b.danger > 0
        ? t("Clear the line!", "¡Despeja la línea!") +
            " " +
            Math.ceil(O.grace - b.danger)
        : clock < until
          ? notice
          : !b.drops
            ? tip
            : daily
              ? (b.score >= O.dailyGoal ? "✓ " : "") +
                b.score +
                " / " +
                O.dailyGoal
              : "",
    );
    message.classList.toggle("danger", b.danger > 0);
  }
  return {
    start() {
      audio.tone(390, 588, 0.24, 0.078);
      audio.tone(660, 785, 0.29, 0.066, "sine", 0.11);
      controls();
    },
    pause() {
      paused = true;
      pointer = null;
      queued = false;
      persist();
    },
    resume() {
      paused = false;
    },
    destroy() {
      scope.abort();
      persist();
      view.dispose();
      root.remove();
    },
    resize(dpr) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const padding = getComputedStyle(root);
      const hi = parseFloat(padding.paddingTop) + 48,
        lo = parseFloat(padding.paddingBottom) + 48;
      box = layout(width, height, hi, lo);
      root.classList.toggle("wide", box.wide);
      root.style.setProperty("--side", box.left + "px");
      root.style.setProperty(
        "--call",
        box.top + box.scale * (O.limit + 54) + "px",
      );
    },
    update(dt) {
      if (finished || paused) return;
      clock += dt;
      view.advance(dt);
      if (input.tap("secondary")) grow();
      if (input.tap("use")) changeDay();
      if (input.tap("drift")) changeSkin();
      const dx = input.axisX || +input.down("right") - +input.down("left");
      const nudge =
        input.method === "keyboard"
          ? +input.tap("right") - +input.tap("left")
          : 0;
      if ((dx || nudge) && pointer === null)
        basket.point(
          basket.aim + (dx * dt * 308 + nudge * 7) * ctx.sensitivity,
        );
      if (input.tap("boost") || input.tap("ok")) queued = true;
      if (queued) {
        if (basket.ready) basket.release();
        queued = false;
      }
      basket.step(dt);
      if (dirty && basket.clock < 0.3) persist();
      if (basket.finished) {
        finished = true;
        persist();
        if (!basket.victory) audio.tone(375, 90, 0.46, 0.15, "triangle");
        const detail =
          basket.merges +
          t(" merges", " fusiones") +
          " · " +
          t("Best chain", "Mejor cadena") +
          " ×" +
          basket.maxCombo;
        ctx.finish(
          basket.score,
          daily
            ? t("Daily", "Diario") +
                " " +
                basket.score +
                "/" +
                O.dailyGoal +
                " · " +
                detail
            : detail,
          basket.victory,
        );
      }
    },
    draw() {
      view.draw(basket, width, height, box, theme, clock, es);
      controls();
    },
    canChallenge: () => false,
    snapshot() {
      return {
        score: basket.score,
        active: basket.active,
        next: basket.queued,
        drops: basket.drops,
        fruits: basket.fruits,
        aim: basket.aim,
        ready: basket.ready,
        combo: basket.maxCombo,
        merges: basket.merges,
        sun: basket.sunlight,
        risk: basket.danger,
        daily,
        peak,
        dayPeak,
        bank,
        theme,
        box,
      };
    },
  };
}
