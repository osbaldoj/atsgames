import { svg, type GameContext } from "../kit/core";
import {
  advice,
  flightRules as rules,
  objectives,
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
) {
  const { hud, t, saved } = ctx;
  hud.innerHTML = `<div id="honey">
  <div class="bee-points"><b></b><span></span></div>
  <div class="bee-takeoff">${svg("touch")}<span></span></div>
  <div class="bee-launch">
    <div class="bee-guide">${t("Hold to rise · Release to descend", "Mantén para subir · Suelta para bajar")}</div>
    <div class="bee-card">
      <strong></strong><div class="bee-goal"></div>
      <div class="bee-buttons">
        <button class="bee-map">${t("Routes", "Rutas")}</button>
        <button class="bee-mode"></button><button class="bee-skin"></button>
      </div>
    </div>
  </div>
  <div class="bee-flight" hidden>
    <div class="bee-tip"></div>
    <div class="bee-meter"><span></span><progress value="0" max="${rules.charge}"></progress><em></em></div>
    <div class="bee-track"><div></div><small></small></div>
  </div>
  <div class="bee-drawer" hidden>
    <div class="bee-card"><strong></strong><div class="bee-grid"></div>
    <p></p><button class="bee-close">${t("Back", "Volver")}</button></div>
  </div></div>`;
  const get = <T extends HTMLElement = HTMLElement>(q: string) =>
    hud.querySelector<T>("#honey " + q)!;
  const launchText = get(".bee-takeoff span");
  set(
    launchText,
    ctx.input.method === "touch"
      ? t("Tap to fly", "Toca para volar")
      : t("Click or press Space", "Clic o Espacio para volar"),
  );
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
  let current: Route | undefined,
    timer = 0,
    lastStep = -1;
  const close = () => {
    drawer.hidden = true;
    launch.hidden = false;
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
        "Earn one star each for finishing, meeting the goal and keeping all hearts.",
        "Gana una estrella por llegar, otra por cumplir la meta y otra por conservar las tres vidas.",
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
      btn.innerHTML =
        r.id +
        "<small>" +
        (btn.disabled ? "—" : medal(stars(saved, r))) +
        "</small>";
      btn.onclick = () => select(i);
      grid.append(btn);
    });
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
            ? outfit.cost + " " + unit
            : id === i
              ? "✓"
              : t("Wear", "Usar")) +
          "</small>";
        btn.style.setProperty("--suit", outfit.color);
        btn.onclick = () => {
          equip(i);
          close();
        };
        grid.append(btn);
      });
    };
  }
  function ready(r?: Route) {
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
      r
        ? t("Reach the hive", "Llega a la colmena") +
            " · " +
            t(...objectives[r.goal]) +
            " ×" +
            r.target
        : t("Dodge thistles and collect honey", "Esquiva cardos y recoge miel"),
    );
    set(mode, r ? t("∞ Endless", "∞ Infinito") : t("Campaign", "Campaña"));
    track.hidden = !r;
    set(title, String(saved.honey || 0) + " ◆");
    set(stats, totalStars(saved) + " ★  ·  " + (saved.petals || 0) + " ✿");
  }
  function cue(run: Flight) {
    const r = run.route;
    const next = run.gates.find((g) => !g.passed);
    if (!next) return t("Home!", "¡A la colmena!");
    if (r === routes[0] && Math.abs(run.y - next.base) > 92)
      return run.y < next.base
        ? t("↓ Release to descend", "↓ Suelta para bajar")
        : t("↑ Hold to rise", "↑ Mantén para subir");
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
    if (s === "hit") message = t("Thistle! −1 ♥", "¡Cardo! −1 ♥");
    if (s === "block") message = t("Shield absorbed the hit", "Escudo usado");
    if (s === "shield") message = t("Shield · 1 hit", "Escudo · 1 golpe");
    if (s === "secret")
      message = t("Pink bloom +", "Flor rosa +") + rules.bloomPoints;
    if (s === "petal") message = t("Violet flower", "Flor violeta") + " +1";
    if (s === "power")
      message = t("Comet · Invincible!", "¡Cometa invencible!");
    if (s === "trio" && timer <= 0 && run.route?.goal === "perfect")
      message = t("Trio +", "Trío +") + rules.perfectBonus;
    if (message) {
      timer = 1.35;
      set(tip, message);
    }
  }
  return {
    skin,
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
      timer -= dt;
    },
    draw(run: Flight) {
      if (!run.active) return;
      if (!launch.hidden) {
        launch.hidden = true;
        flight.hidden = false;
      }
      const r = run.route;

      set(title, String(run.score).padStart(5, "0"));
      set(stats, "♥".repeat(run.life) + " · " + run.honey + " ◆");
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
