import { rateButton } from "../kit/rate";
import { cues, warningEdge } from "./feedback";
import { beeFrame, copySprite, icons } from "./sprites";
import { worldFor } from "./worlds";
import { svg, type GameContext } from "../kit/core";
import {
  advice,
  flightRules as rules,
  objectives,
  lanterns,
  routes,
  stars,
  totalStars,
  outfits,
  selection,
  unlocked,
  type Route,
  type Save,
} from "./routes";
import type { Flight, Signal } from "./sim";

const set = (el: HTMLElement, value: string) => {
  if (el.textContent !== value) el.textContent = value;
};
const medal = (n: number) => "★".repeat(n) + "☆".repeat(3 - n);
export function progress(run: Flight, t: GameContext["t"]) {
  const r = run.route;
  if (!r) return "";
  const n = run[r.goal];
  return (
    t(...objectives[r.goal]) +
    " " +
    Math.min(n, r.target) +
    "/" +
    r.target +
    (n >= r.target ? " ✓" : "")
  );
}
export function briefing(
  ctx: GameContext,
  choose: (r?: Route) => void,
  equip: (id: number) => void,
  hasSave: (route?: Route) => boolean,
  takeoff: () => void,
  leave: () => void,
) {
  const { hud, t, saved } = ctx;
  hud.innerHTML = `<div id="honey">
  <div class="bee-points"><b></b><span></span><div class="bee-lives" hidden><i></i><output></output></div></div>
  <div class="bee-takeoff">${svg("touch")}<span></span></div>
  <div class="bee-count" hidden></div>
  <div class="bee-launch">
    <div class="bee-guide">${t("Hold to rise · Release to descend", "Mantén para subir · Suelta para bajar")}</div>
    <div class="bee-card">
      <div class="bee-chapter"></div>
      <strong></strong><div class="bee-goal"></div>
      <div class="bee-launch-action"><button id="bee-continue"></button>${rateButton(t)}</div>
      <div class="bee-buttons">
        <button class="bee-map">${t("Routes", "Rutas")}</button>
        <button class="bee-mode"></button><button class="bee-leave" hidden>${t("Back to routes", "Volver a rutas")}</button><button class="bee-skin"></button>
      </div>
    </div>
  </div>
  <div class="bee-flight" hidden>
    <div class="bee-tip" role="status" aria-live="polite" aria-atomic="true"></div>
    <div class="bee-meter"><span></span><progress value="0" max="${rules.charge}"></progress><em></em></div>
    <div class="bee-track"><i><div></div></i><small></small></div>
  </div>
  <div class="bee-drawer" role="dialog" aria-labelledby="bee-heading" hidden>
    <div class="bee-card"><strong id="bee-heading"></strong><div class="bee-grid"></div>
    <p></p><button class="bee-close">${t("Back", "Volver")}</button></div>
  </div></div>`;
  const get = <T extends HTMLElement = HTMLElement>(q: string) =>
    hud.querySelector<T>("#honey " + q)!;
  const points = get(".bee-points");
  const lives = get(".bee-lives"),
    hearts = get(".bee-lives i"),
    honey = get("output");
  for (let i = 0; i < rules.lives; i++) hearts.append(copySprite(icons.heart));
  honey.before(copySprite(icons.coin));
  for (const card of hud.querySelectorAll(
    ".bee-points,.bee-meter,.bee-track,.bee-card",
  )) {
    const flower = copySprite(icons.daisy),
      berry = copySprite(icons.strawberry);
    flower.className = "bee-daisy";
    berry.className = "bee-berry";
    if (!card.matches(".bee-track")) card.append(flower);
    if (!card.matches(".bee-meter")) card.append(berry);
  }
  const launchText = get(".bee-takeoff span");
  const title = get("b"),
    stats = get(".bee-points span"),
    launch = get(".bee-launch"),
    flight = get(".bee-flight"),
    name = get(".bee-launch strong"),
    goal = get(".bee-goal"),
    look = get<HTMLButtonElement>(".bee-skin"),
    mode = get(".bee-mode"),
    map = get(".bee-map"),
    drawer = get(".bee-drawer"),
    grid = get(".bee-grid"),
    tip = get(".bee-tip"),
    meter = get(".bee-meter span"),
    bar = get<HTMLProgressElement>("progress"),
    bonus = get("em"),
    track = get(".bee-track"),
    fill = get(".bee-track div"),
    count = get(".bee-track small");
  bar.setAttribute("aria-label", t("Nectar charge", "Carga de néctar"));
  const action = get<HTMLButtonElement>("#bee-continue"),
    countdown = get(".bee-count");
  action.onclick = takeoff;
  const back = get<HTMLButtonElement>(".bee-leave");
  back.hidden = !ctx.variant;
  back.onclick = leave;
  let current: Route | undefined,
    timer = 0,
    lastStep = -1;
  const close = () => {
    const trigger = grid.classList.contains("bee-outfits") ? look : map;
    drawer.hidden = true;
    launch.hidden = false;
    trigger.focus({ preventScroll: true });
  };
  get(".bee-close").onclick = close;
  function change(r?: Route) {
    close();
    choose(r);
  }
  function select(index: number) {
    if (unlocked(saved, index)) change(routes[index]);
  }
  map.hidden = mode.hidden = !!ctx.variant;

  mode.onclick = () =>
    change(
      current
        ? undefined
        : selection({ ...saved, flightRoute: saved.lastFlight }) || routes[0],
    );
  map.onclick = () => {
    drawer.hidden = false;
    launch.hidden = true;
    set(
      get(".bee-drawer strong"),
      t("Hive routes", "Rutas a la colmena") +
        " · " +
        totalStars(saved) +
        "/" +
        routes.length * 3 +
        " ★",
    );
    set(
      get(".bee-drawer p"),
      t(
        "★ Finish · Goal · All hearts. A dot marks a saved flight.",
        "★ Llegar · Meta · Tres vidas. El punto indica un vuelo guardado.",
      ),
    );
    grid.classList.remove("bee-outfits");
    grid.replaceChildren();
    routes.forEach((r, i) => {
      const btn = document.createElement("button");
      btn.disabled = !unlocked(saved, i);
      btn.setAttribute("aria-pressed", String(current === r));
      btn.setAttribute(
        "aria-label",
        t(...r.name) + " · " + stars(saved, r) + "/3",
      );
      btn.dataset.route = String(r.id);
      const chapter = worldFor(r.id);
      if (r.id === chapter.first) {
        const heading = document.createElement("div");
        heading.className = "bee-region";
        heading.textContent = t(chapter.title[0], chapter.title[1]);
        grid.append(heading);
      }
      if (hasSave(r)) btn.classList.add("bee-saved");
      btn.title = t(...r.name);
      btn.innerHTML =
        r.id +
        "<small>" +
        (btn.disabled ? "—" : medal(stars(saved, r))) +
        "</small>";
      btn.onclick = () => select(i);
      grid.append(btn);
    });
    focusCurrent();
  };
  function skin(id: number, options: number[]) {
    set(
      look,
      t("Outfits", "Trajes") + " " + options.length + "/" + outfits.length,
    );
    look.onclick = () => {
      drawer.hidden = false;
      launch.hidden = true;
      set(
        get(".bee-drawer strong"),
        t("Outfits", "Trajes") + " · " + t(...outfits[id].name),
      );
      set(
        get(".bee-drawer p"),
        t(
          "Collect honey, violet flowers or stars to unlock outfits.",
          "Consigue miel, flores violetas o estrellas para desbloquear trajes.",
        ),
      );
      grid.classList.add("bee-outfits");
      grid.replaceChildren();
      outfits.forEach((outfit, i) => {
        const btn = document.createElement("button");
        btn.disabled = !options.includes(i);
        btn.setAttribute("aria-pressed", String(id === i));
        const unit =
          outfit.key === "stars" ? "★" : outfit.key === "honey" ? "◆" : "✿";
        btn.innerHTML =
          "<i></i>" +
          t(...outfit.name) +
          "<small>" +
          (btn.disabled
            ? (outfit.key === "stars"
                ? totalStars(saved)
                : saved[outfit.key] || 0) +
              "/" +
              outfit.cost +
              " " +
              unit
            : id === i
              ? "✓"
              : t("Wear", "Usar")) +
          "</small>";
        btn
          .querySelector("i")!
          .append(copySprite(beeFrame(worldFor(current?.id), i)));
        btn.onclick = () => {
          equip(i);
          close();
        };
        grid.append(btn);
      });
      focusCurrent();
    };
  }
  function focusCurrent() {
    const first =
      grid.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ??
      grid.querySelector<HTMLButtonElement>("button:enabled");
    first?.focus({ preventScroll: true });
    drawer.querySelector(".bee-card")!.scrollTop = 0;
  }
  function navigate(dir: number) {
    const buttons = Array.from(
      drawer.querySelectorAll<HTMLButtonElement>("button:enabled"),
    );
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(index + dir + buttons.length) % buttons.length].focus();
  }
  function ready(run: Flight) {
    const r = run.route;
    launch.hidden = false;
    drawer.hidden = flight.hidden = countdown.hidden = true;
    timer = 0;
    delete tip.dataset.cue;
    delete points.dataset.cue;
    delete points.dataset.last;
    set(tip, "");
    const chapter = worldFor(r?.id);
    stats.hidden = false;
    lives.hidden = true;
    set(
      get(".bee-chapter"),
      ctx.variant === "daily"
        ? t("Daily challenge", "Reto diario")
        : ctx.variant
          ? t("Friend challenge", "Duelo")
          : r
            ? t(chapter.title[0], chapter.title[1])
            : t("Survival", "Supervivencia"),
    );
    set(
      action,
      run.active
        ? t("Continue", "Continuar") +
            " · " +
            run.score +
            " · " +
            "♥".repeat(run.life)
        : t("Fly", "Volar"),
    );
    if (run.active) set(launchText, t("Flight saved", "Vuelo guardado"));
    else
      set(
        launchText,
        ctx.input.method === "touch"
          ? t("Tap to fly", "Toca para volar")
          : ctx.input.method === "pad"
            ? t("A to fly", "A para volar")
            : t("Click or Space", "Clic o Espacio"),
      );

    current = r;
    lastStep = -1;
    set(
      name,
      r
        ? r.id +
            "/" +
            routes.length +
            " · " +
            t(...r.name) +
            "  " +
            medal(stars(saved, r))
        : t("Endless flight", "Vuelo infinito"),
    );
    set(
      goal,
      run.active
        ? t("Gates ", "Pasos ") +
            run.passed +
            (r ? "/" + r.path.length : "") +
            " · " +
            run.honey +
            " ◆" +
            (run.shield ? t(" · Shield", " · Escudo") : "")
        : r
          ? t("Reach the hive", "Llega a la colmena") +
            " · " +
            t(...objectives[r.goal]) +
            " ×" +
            r.target
          : t(
              "Dodge thistles and collect honey",
              "Esquiva cardos y recoge miel",
            ),
    );
    set(mode, r ? t("∞ Endless", "∞ Infinito") : t("Campaign", "Campaña"));
    track.hidden = !r;
    set(title, String(saved.honey || 0) + " ◆");
    set(stats, totalStars(saved) + " ★  ·  " + (saved.petals || 0) + " ✿");
  }
  function cue(run: Flight) {
    const r = run.route;
    const next = run.gates.find((g) => !g.passed);
    const edge = next && warningEdge(run, next);
    tip.classList.toggle("bee-danger", !!edge && !run.shield);
    if (!next) return t("Home!", "¡A la colmena!");
    if (edge !== undefined)
      return run.shield
        ? t("Shield ready", "Escudo listo")
        : !edge.climb
          ? t("Thorns! ↓ Release", "¡Espinas! ↓ Suelta")
          : t("Thorns! ↑ Hold", "¡Espinas! ↑ Mantén");
    if (!run.passed && r === routes[0] && run.time < 1.45)
      return t("Avoid thorns · −1 heart", "Evita las espinas · −1 vida");
    if (r === routes[0] && Math.abs(run.y - next.base) > 92)
      return run.y < next.base
        ? t("↓ Release to descend", "↓ Suelta para bajar")
        : t("↑ Hold to rise", "↑ Mantén para subir");
    if (next.light) return t(...advice.lights);
    if (next.shield)
      return t("Blue · shield / Pink · comet", "Azul · escudo / Rosa · cometa");
    if (r && run.passed < 2) return t(...advice[r.goal]);
    if (next.petal) return t("Violet flower · outfit", "Flor violeta · traje");
    if (next.pulse) return t("Watch the gap", "El paso se estrecha");
    if (next.secret) return t("Pink bloom · comet", "Flor rosa · cometa");
    return "";
  }
  function notice(s: Signal, run: Flight) {
    if (s === "gate" || s === "take") return;
    let message = "";
    if (s === "light")
      message = t("Firefly", "Luciérnaga") + " +" + lanterns.bonus;
    if (s === "phase") message = t("Comet · No damage", "Cometa · Sin daño");
    if (s === "hit") message = t("Thorns! −1 heart", "¡Espinas! −1 vida");
    if (s === "block")
      message = t("Shield blocked the hit", "Escudo usado · Sin daño");
    if (s === "shield") message = t("Shield · 1 hit", "Escudo · 1 golpe");
    if (s === "secret")
      message = t("Pink bloom +", "Flor rosa +") + rules.bloomPoints;
    if (s === "petal") message = t("Violet flower", "Flor violeta") + " +1";
    if (s === "power")
      message = t("Comet · Invincible!", "¡Cometa invencible!");
    if (s === "trio" && timer <= 0 && run.route?.goal === "perfect")
      message = t("Trio +", "Trío +") + rules.perfectBonus;
    if (message) {
      timer = cues.message;
      tip.dataset.cue = s;
      points.dataset.cue = s;
      set(tip, message);
    }
  }
  return {
    skin,
    navigate,
    confirm() {
      if (drawer.contains(document.activeElement))
        (document.activeElement as HTMLElement).click();
    },
    countdown(remaining: number) {
      countdown.hidden = remaining <= 0;
      if (remaining > 0) set(countdown, t("Ready…", "Prepárate…"));
    },
    fly() {
      drawer.hidden = launch.hidden = true;
      flight.hidden = false;
      stats.hidden = true;
      lives.hidden = false;
      if (hud.contains(document.activeElement))
        (document.activeElement as HTMLElement).blur();
    },
    ready,
    notice,
    close() {
      if (drawer.hidden) return false;
      close();
      return true;
    },
    get open() {
      return !drawer.hidden;
    },
    shift(dir: number) {
      const choices = [
        ...routes.filter((_, i) => unlocked(saved, i)),
        undefined,
      ];
      change(
        choices[
          (choices.indexOf(current) + dir + choices.length) % choices.length
        ],
      );
    },
    advance(dt: number) {
      if (timer > 0) {
        timer -= dt;
        if (timer <= 0) {
          delete tip.dataset.cue;
          delete points.dataset.cue;
        }
      }
    },
    draw(run: Flight) {
      if (!run.active) return;
      if (flight.hidden) return;
      const r = run.route;

      set(title, String(run.score).padStart(5, "0"));
      if (hearts.dataset.life !== String(run.life)) {
        hearts.dataset.life = String(run.life);
        if (run.life === 1) points.dataset.last = "";
        else delete points.dataset.last;
        hearts.setAttribute(
          "aria-label",
          run.life + t(" hearts", " corazones"),
        );
        Array.from(hearts.children).forEach((heart, i) =>
          heart.classList.toggle("lost", i >= run.life),
        );
      }
      set(honey, String(run.honey));
      tip.classList.toggle("bee-low", run.y > 535);
      if (timer <= 0) set(tip, cue(run));
      set(
        meter,
        run.power
          ? t("Comet ", "Cometa ") + Math.ceil(run.power) + " s"
          : t("Nectar ", "Néctar ") + run.nectar + "/" + rules.charge,
      );
      const value = run.power
        ? (run.power * rules.charge) / rules.comet
        : run.nectar;
      if (bar.value !== value) bar.value = value;
      set(
        bonus,
        (run.shield
          ? t("Shield", "Escudo") + (run.chain >= 5 ? " · " : "")
          : "") +
          (run.chain >= 5
            ? "×" + Math.min(5, 1 + Math.floor(run.chain / 5))
            : ""),
      );
      if (r && (lastStep !== run.passed || r.goal === "honey")) {
        lastStep = run.passed;
        set(
          count,
          t("Gates ", "Pasos ") +
            run.passed +
            "/" +
            r.path.length +
            "  ·  " +
            progress(run, t),
        );
      }
      if (r)
        fill.style.transform =
          "scaleX(" + Math.min(1, run.x / run.finishX).toFixed(3) + ")";
    },
  };
}
export function result(run: Flight, saved: Save, t: GameContext["t"]) {
  const r = run.route;
  const drops = run.honey + " " + t("drops", "gotas");
  return r
    ? t(...r.name) +
        "<br>" +
        (run.won
          ? medal(run.stars)
          : t("Gates ", "Pasos ") + run.passed + "/" + r.path.length) +
        " · " +
        progress(run, t) +
        "<br>" +
        drops +
        " · " +
        run.life +
        "/" +
        rules.lives +
        " ♥"
    : drops +
        " · " +
        t("Gates ", "Pasos ") +
        run.passed +
        " · " +
        (saved.petals || 0) +
        " ✿";
}
