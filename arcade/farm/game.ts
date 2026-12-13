import type { GameContext, Game } from "../kit/core";
import {
  Farm,
  crops,
  products,
  flowers,
  jobs,
  grid,
  type Ingredient,
  type Action,
} from "./sim";
import { Valley } from "./view";
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, canvas, input, audio, t } = ctx;
  const farm = new Farm(ctx.saved, Date.now());
  const scene = new Valley(canvas, ctx.reducedMotion);
  const lang = +t("0", "1");
  const text: Record<Action, string> = {
    plant: t("Sow", "Sembrar"),
    water: t("Water", "Regar"),
    harvest: t("Harvest", "Cosechar"),
    wait: t("Growing", "Crece"),
  };
  const seedName = () => crops[farm.seed].name[lang];
  const name = (id: number) => products[id].name[lang];
  let selection = 0,
    saving = 0,
    paused = 0,
    refresh = 0,
    notice = 0,
    drawerFocus = 0;
  const save = () =>
    ctx.save({
      ...farm.pack(Date.now()),
      best: Math.max(farm.orders, ctx.saved.best || 0),
    });
  hud.innerHTML = `<div id="homestead">
 <div class="farm-ledger"><b></b><span></span></div>
 <div class="farm-flash" role="status"></div>
 <div class="farm-controls">
 <button id="farm-order"></button>
 <div class="farm-row"><button id="farm-seed"></button><button id="farm-tend"></button><button id="farm-shop">${t("Barn", "Granero")}</button></div>
 </div>
 <section class="farm-store" aria-label="${t("Barn", "Granero")}" hidden>
 <div class="farm-head"><strong>${t("Barn", "Granero")}</strong><button id="farm-close" aria-label="${t("Close", "Cerrar")}">×</button></div>
 <div id="farm-stock"></div><button id="farm-sell"></button>
 ${jobs.map((_, i) => `<button id="farm-job-${i}"></button>`).join("")}
 <button id="farm-build"></button>
 </section>
 </div>`;
  const q = <T extends HTMLElement = HTMLElement>(sel: string) =>
    hud.querySelector<T>(sel)!;
  const button = (id: string) => q<HTMLButtonElement>("#farm-" + id);
  const ledger = q(".farm-ledger b"),
    level = q(".farm-ledger span"),
    flash = q(".farm-flash"),
    order = button("order"),
    seed = button("seed"),
    tend = button("tend"),
    shop = button("shop"),
    panel = q(".farm-store"),
    build = button("build"),
    sell = button("sell"),
    stock = q("#farm-stock");
  const scope = new AbortController();
  const label = (list: Ingredient[], available = false) =>
    list
      .map(
        ([id, n]) =>
          name(id) +
          " " +
          (available ? Math.min(farm.stock[id], n) + "/" : "") +
          n,
      )
      .join(" · ");
  const set = (el: HTMLElement, message: string) => {
    if (el.textContent !== message) el.textContent = message;
  };
  const say = (message: string) => {
    set(flash, message);
    notice = 2.1;
  };
  const chord = (base: number, count = 3) => {
    for (let k = 0; k < count; k++)
      audio.tone(
        base * 1.25 ** k,
        base * 1.25 ** k,
        0.24,
        0.105,
        "triangle",
        k * 0.078,
      );
  };
  const can = (el: HTMLButtonElement, enabled: boolean) => {
    el.disabled = !enabled;
  };
  const drawerButtons = [
    sell,
    ...jobs.map((_, i) => button("job-" + i)),
    build,
    button("close"),
  ];
  function drawerUI() {
    const items = farm.stock
      .map((n, i) => (n ? name(i) + " ×" + n : ""))
      .filter(Boolean);
    set(
      stock,
      items.join(" · ") ||
        t("Empty · Harvest a crop", "Vacío · Cosecha un cultivo"),
    );
    set(
      sell,
      t("Sell surplus", "Vender sobrantes") + " · +" + farm.surplus + " ●",
    );
    can(sell, !!farm.surplus);
    jobs.forEach((job, i) => {
      const el = button("job-" + i);
      el.hidden = !farm.canProcess(i);
      if (el.hidden) return;
      const left = farm.timers[i];
      set(
        el,
        job.name[lang] +
          " · " +
          (left
            ? Math.ceil(left) + " s"
            : label(job.need) + " → " + name(job.makes)),
      );
      can(el, !left && farm.has(job.need));
    });
    const plan = farm.plan;
    set(
      build,
      plan
        ? plan.name[lang] + " · " + plan.cost + " ●\n" + plan.unlock[lang]
        : t("Flower palette", "Color de flores") +
            " · " +
            (farm.decor + 1) +
            "/" +
            flowers.length +
            " ↻",
    );
    can(build, !plan || farm.coins >= plan.cost);
    if (
      drawerButtons[drawerFocus].hidden ||
      drawerButtons[drawerFocus].disabled
    )
      drawerFocus = drawerButtons.findIndex((b) => !b.hidden && !b.disabled);
    drawerButtons.forEach((b, i) =>
      b.classList.toggle(
        "farm-focus",
        drawerFocus === i && input.method !== "touch",
      ),
    );
  }
  function ui() {
    set(
      ledger,
      "● " + farm.coins + " · " + t("Lv.", "Nv.") + " " + (farm.stage + 1),
    );
    set(level, t("Orders", "Pedidos") + " " + farm.orders);
    const task = farm.next();
    set(seed, seedName() + " ↻");
    set(
      tend,
      text[task] + (task === "wait" ? " · " + farm.remaining() + " s" : ""),
    );
    can(tend, task !== "wait");
    tend.dataset.action = task;
    const deliver = farm.has(farm.order);
    can(order, deliver);
    set(
      order,
      (deliver ? t("Deliver", "Entregar") : label(farm.order, true)) +
        "   ·   +" +
        farm.reward +
        " ●",
    );
    shop.classList.toggle(
      "farm-open",
      !!farm.plan && farm.coins >= farm.plan.cost,
    );
    if (!panel.hidden) drawerUI();
  }
  function cycle() {
    farm.seed = (farm.seed + 1) % farm.unlocked;
    chord(308 + farm.seed * 45, 2);
    say(seedName() + " · " + crops[farm.seed].price + " ●");
    ui();
    save();
  }
  function act(all: boolean) {
    const action = all ? farm.next() : farm.action(selection);
    if (action === "wait") {
      say(t("Growing", "Creciendo") + " · " + farm.remaining(selection) + " s");
      return;
    }
    let n = 0;
    for (let i = 0; i < farm.size; i++) {
      if ((all || i === selection) && farm.action(i) === action) {
        farm.tend(i);
        scene.burst(i, action);
        n++;
      }
    }
    if (action === "water") {
      audio.noise(0.42, 0.2, 2500);
      chord(480, 2);
    } else if (action === "harvest") chord(396, Math.min(n + 1, 4));
    else {
      audio.noise(0.2, 0.22, 610);
      audio.tone(205, 360, 0.18, 0.12);
    }
    say(text[action] + " ×" + n);
    ui();
    save();
  }
  function deliver() {
    const reward = farm.reward;
    if (!farm.deliver()) return;
    say(t("Order delivered", "Pedido entregado") + " · +" + reward + " ●");
    chord(440, 5);
    ui();
    save();
  }
  function toggle() {
    panel.hidden = !panel.hidden;
    q(".farm-controls").hidden = !panel.hidden;
    drawerFocus = drawerButtons.indexOf(build);
    flash.hidden = !panel.hidden;
    chord(panel.hidden ? 315 : 377, 2);
    ui();
  }
  seed.onclick = cycle;
  tend.onclick = () => act(true);
  order.onclick = deliver;
  shop.onclick = button("close").onclick = toggle;
  sell.onclick = () => {
    if (farm.sell()) {
      chord(490);
      ui();
      save();
    }
  };
  build.onclick = () => {
    if (farm.plan) {
      const plan = farm.plan;
      if (!farm.improve()) return;
      toggle();
      say(plan.unlock[lang]);
      chord(392, 5);
    } else {
      farm.decor = (farm.decor + 1) % flowers.length;
      chord(415);
    }
    ui();
    save();
  };
  jobs.forEach(
    (_, i) =>
      (button("job-" + i).onclick = () => {
        if (farm.process(i)) {
          chord(i === 0 ? 523 : 311, 3);
          ui();
          save();
        }
      }),
  );
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!input.playing || !e.isPrimary) return;
      if (!panel.hidden) {
        toggle();
        return;
      }
      const i = scene.pick(e.clientX, e.clientY);
      if (i < 0) return;
      if (i >= farm.size) {
        toggle();
        return;
      }
      selection = i;
      act(false);
    },
    { signal: scope.signal },
  );
  function controls() {
    const up = input.tap("gas") || input.tap("up"),
      down = input.tap("brake") || input.tap("down");
    const x = Number(input.tap("right")) - Number(input.tap("left")),
      y = Number(down) - Number(up);
    const group = input.tap("boost"),
      one = input.tap("ok"),
      other = input.tap("secondary"),
      menu = input.tap("use");
    if (menu || (input.tap("back") && !panel.hidden)) {
      toggle();
      return;
    }
    if (!panel.hidden) {
      if (x || y) {
        const n = drawerButtons.length;
        do {
          drawerFocus = (drawerFocus + Math.sign(y || x) + n) % n;
        } while (
          drawerButtons[drawerFocus].hidden ||
          drawerButtons[drawerFocus].disabled
        );
        drawerUI();
      }
      if (group || one) drawerButtons[drawerFocus].click();
      return;
    }
    if (x || y)
      selection = (selection + x + y * grid.columns + farm.size) % farm.size;
    if (other) cycle();
    if (one) act(false);
    if (group) {
      if (farm.has(farm.order)) deliver();
      else act(true);
    }
  }
  return {
    start() {
      ui();
      save();
      if (farm.away > 15) say(t("Welcome back!", "¡Qué bueno verte!"));
      else if (!farm.total)
        say(t("Tap golden wheat to harvest", "Toca el trigo para cosechar"));
      chord(330, 4);
    },
    update(dt) {
      farm.tick(dt);
      if (notice > 0 && (notice -= dt) <= 0) set(flash, "");
      controls();
      if ((saving += dt) >= 3) {
        saving = 0;
        save();
      }
      if ((refresh += dt) >= 0.22) {
        refresh = 0;
        ui();
      }
    },
    draw(dt) {
      scene.draw(farm, selection, dt);
    },
    resize(dpr) {
      scene.resize(dpr);
    },
    pause() {
      save();
      paused = Date.now();
    },
    resume() {
      if (paused) {
        farm.tick((Date.now() - paused) / 1000);
        paused = 0;
        ui();
        save();
      }
    },
    destroy() {
      if (!paused) save();
      scope.abort();
      scene.destroy();
    },
    snapshot: () => farm.pack(Date.now()),
  };
}
