import type { Game, GameContext } from "../kit/core";
import { Plant, plans, lanes, stages, levelMax, targets } from "./sim";
import { Workshop } from "./view";
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, canvas, input, t, audio } = ctx;
  const { p, bonus } = Plant.restore(ctx.saved, Date.now());
  const view = new Workshop(canvas, p, ctx.reducedMotion);
  let selected = p.bottleneck(0),
    quality = 1,
    clock = 0,
    saving = 0,
    refresh = 0,
    paused = 0;
  const lang = +t("0", "1");
  hud.innerHTML =
    '<div id="plant"><div id="register"></div><div id="station"><div id="parts"><button id="prevMachine">‹</button><div id="current"></div><button id="nextMachine">›</button></div><div id="plantActions"><button id="route"></button><button id="level"></button><button id="expand"></button></div></div><div id="receipt"></div></div>';
  const q = (id: string) => hud.querySelector<HTMLButtonElement>("#" + id)!;
  const cash = q("register"),
    station = q("current"),
    receipt = q("receipt"),
    upgrade = q("level"),
    route = q("route"),
    expand = q("expand");
  const focusSlow = document.createElement("button");
  focusSlow.id = "slowStation";
  focusSlow.onclick = () => select(p.bottleneck(Math.floor(selected / stages)));
  q("plantActions").after(focusSlow);
  q("prevMachine").setAttribute(
    "aria-label",
    t("Previous machine", "Máquina anterior"),
  );
  q("nextMachine").setAttribute(
    "aria-label",
    t("Next machine", "Máquina siguiente"),
  );
  receipt.setAttribute("role", "status");
  let notice = 0,
    confirm = 0;
  function announce(label: string) {
    receipt.textContent = label;
    notice = 2.6;
  }
  function persist() {
    ctx.save(p.pack(Date.now()));
  }
  const format = new Intl.NumberFormat(t("en", "es-MX"), {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  function ui() {
    const l = Math.floor(selected / stages),
      m = p.machines[selected],
      price = p.cost(selected);
    const slow = p.bottleneck(l);
    const target = targets.find((t) => t.orders > p.shipments);
    cash.innerHTML =
      "$" +
      format.format(Math.floor(p.cash)) +
      " · $" +
      p.income.toFixed(1) +
      "/s<br>" +
      t("Rank ", "Rango ") +
      p.prestige +
      " · " +
      format.format(p.shipments) +
      (target ? "/" + target.orders : "") +
      " " +
      t("orders", "pedidos");
    station.innerHTML =
      (p.power === selected ? "⚡ " : "") +
      lanes[l].name[lang] +
      " · " +
      plans[selected % stages].name[lang] +
      " " +
      m.level +
      "/" +
      levelMax +
      "<br><small>" +
      p.rate(selected).toFixed(1) +
      "/s" +
      (slow === selected ? " · " + t("Slowest", "Más lento") : "") +
      "</small>";
    focusSlow.hidden = slow === selected;
    const slowName = plans[slow % stages].name[lang];
    focusSlow.textContent = t("Slowest", "Más lento") + " ↗ " + slowName;
    focusSlow.setAttribute(
      "aria-label",
      t("Select slowest machine", "Elegir máquina más lenta") +
        " · " +
        slowName,
    );
    route.textContent =
      selected === p.power
        ? t("Powered", "Con energía")
        : t("Power", "Energía");
    route.disabled = p.power === selected;
    upgrade.textContent =
      m.level === levelMax
        ? t("Max", "Máx.")
        : t("Upgrade", "Mejorar") + " $" + price;
    upgrade.disabled = p.cash < price || m.level === levelMax;
    expand.textContent =
      confirm > 0
        ? t("Reset?", "¿Reiniciar?")
        : (p.lines === lanes.length
            ? t("Prestige", "Prestigio")
            : t("Line", "Línea")) +
          " $" +
          p.expansion;
    expand.disabled = p.cash < p.expansion;
  }
  function select(i: number) {
    selected = (i + p.count) % p.count;
    audio.tone(320, 410, 0.08, 0.08);
    ui();
  }
  function improve() {
    if (p.improve(selected)) {
      persist();
      view.signals.emit(selected, clock);
      audio.tone(300, 700, 0.2, 0.2);
      audio.tone(660, 990, 0.16, 0.1, "triangle", 0.13);
      audio.noise(0.12, 0.15, 1230);
      ui();
    }
  }
  function power() {
    p.route(selected);
    audio.tone(200, 830, 0.21, 0.14, "triangle");
    audio.noise(0.2, 0.09, 3100);
    persist();
    ui();
  }
  function build() {
    if (p.cash < p.expansion) return;
    const prestige = p.lines === lanes.length;
    if (prestige && confirm <= 0) {
      confirm = 3;
      announce(t("Restart · +50% base value", "Reinicia · +50% al valor base"));
      ui();
      return;
    }
    if (!p.expand()) return;
    confirm = 0;
    persist();
    for (let i = 0; i < 4; i++)
      audio.tone(
        260 * 1.26 ** i,
        275 * 1.26 ** i,
        0.18,
        0.16,
        "sine",
        i * 0.095,
      );
    if (prestige) {
      ctx.finish(p.prestige * 10000, t("Rank ", "Rango ") + p.prestige, true);
      return;
    }
    select(p.bottleneck(p.lines - 1));
    view.resize(quality);
  }
  q("prevMachine").onclick = () => select(selected - 1);
  q("nextMachine").onclick = () => select(selected + 1);
  upgrade.onclick = improve;
  route.onclick = power;
  expand.onclick = build;
  const scope = new AbortController();
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      const i = view.closest(e.clientX, e.clientY);
      if (i !== -1 && input.playing) select(i);
    },
    { signal: scope.signal },
  );
  return {
    start() {
      ui();
      persist();
      if (bonus) announce(t("While away", "En tu ausencia") + " +$" + bonus);
    },
    update(dt) {
      if (input.tap("left") || input.tap("up") || input.tap("gas"))
        select(selected - 1);
      if (input.tap("right") || input.tap("down") || input.tap("brake"))
        select(selected + 1);
      if (input.tap("boost") || input.tap("ok")) improve();
      if (input.tap("secondary")) power();
      if (input.tap("use")) build();
      const prior = p.shipments;
      p.advance(dt);
      if (p.shipments !== prior) {
        const target = targets.find(
          (t) => t.orders > prior && t.orders <= p.shipments,
        );
        if (target) {
          audio.tone(650, 720, 0.19, 0.14, "sine");
          audio.tone(980, 1010, 0.18, 0.11, "sine", 0.14);
        }
        if (prior < 3) {
          audio.noise(0.1, 0.14, 1480);
          audio.tone(360, 270, 0.105, 0.1, "triangle");
        }
        if (target) announce(t("Contract", "Contrato") + " +$" + target.amount);
      }
      if (p.shipments !== prior && prior === 0)
        announce(t("First order shipped", "Primer pedido enviado"));
      clock += dt;
      confirm -= dt;
      notice -= dt;
      if (notice <= 0 && receipt.textContent) receipt.textContent = "";
      saving += dt;
      refresh += dt;
      if (saving >= 2) {
        saving = 0;
        persist();
      }
      if (refresh > 0.15) {
        refresh = 0;
        ui();
      }
    },
    draw() {
      view.draw(selected, clock);
    },
    resize(n) {
      quality = n;
      view.resize(n);
    },
    pause() {
      persist();
      paused = Date.now();
    },
    resume() {
      if (paused) {
        p.advance((Date.now() - paused) / 1000);
        paused = 0;
        persist();
        ui();
      }
    },
    destroy() {
      if (!paused) persist();
      scope.abort();
      view.destroy();
    },
    snapshot: () => ({
      ...p.pack(Date.now()),
      selected,
      income: p.income,
      bonus,
    }),
  };
}
