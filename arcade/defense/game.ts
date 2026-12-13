import type { Game, GameContext } from "../kit/core";
import { Valley, maps, runes, types, upgrade, point, type Pulse } from "./sim";
import { ValleyView } from "./art";
export async function create(ctx: GameContext): Promise<Game> {
  const { canvas, hud, t, input, audio, saved } = ctx;
  const pen = canvas.getContext("2d")!,
    view = new ValleyView(pen);
  const effects: (Pulse & { age: number })[] = [];
  let soundAt = 0;
  function cast(p: Pulse) {
    if (!ctx.reducedMotion) effects.push({ ...p, age: 0 });
    if (v.tick >= soundAt) {
      soundAt = v.tick + 0.13;
      audio.tone(540 + p.from.x * 20, 320, 0.085, 0.035, "triangle");
    }
  }
  const mapIndex = (n: number, limit: number) =>
    Number.isInteger(n) && n >= 0 ? Math.min(limit, n) : 0;
  const unlocked = () => mapIndex(saved.openMap, maps.length - 1);
  let stage = mapIndex(saved.valley, unlocked()),
    endless = false,
    v = new Valley(stage, false, cast);
  if (!ctx.restart) {
    v.restore(saved);
    endless = v.endless;
  } else ctx.save({ kdWave: 0 });
  let chosen = 0,
    focus = -1,
    clock = 0,
    speed = 1,
    stamp = "",
    paused = false,
    drawn = false;
  hud.innerHTML = `<section class="kd">
 <div class="kd-state"></div><div class="kd-grid" role="group" aria-label="${t("Tower sites", "Parcelas")}"></div>
 <div class="kd-dock">
 <div class="kd-line"><button data-cmd="map"></button><span class="kd-wave"></span></div>
 <div class="kd-tip"></div>
 <div class="kd-choices"></div>
 <div class="kd-actions"><button data-cmd="speed">1×</button><button data-cmd="freeze"></button><button data-cmd="start"></button></div></div>
 <div class="kd-menu" hidden></div></section>`;
  const root = hud.querySelector<HTMLElement>(".kd")!,
    q = (s: string) => root.querySelector<HTMLElement>(s)!;
  const cmd = (id: string) =>
    root.querySelector<HTMLButtonElement>('[data-cmd="' + id + '"]')!;
  const coord = q(".kd-grid"),
    menu = q(".kd-menu"),
    choices = q(".kd-choices");
  const info = [
    t("Fast single sparks", "Chispas rápidas"),
    t("Ground splash · misses flyers", "Área terrestre · no alcanza voladores"),
    t("Slow the pack", "Ralentiza al grupo"),
    t("Chains through three", "Salta entre tres"),
    t("Pierces shells", "Perfora corazas"),
    t("Extra power vs flyers", "Potencia contra voladores"),
  ];
  const name = (n: { name: string; es: string }) => t(n.name, n.es);
  const tower = () => v.towers.find((x) => x.cell === focus);
  const locked = () => paused || !menu.hidden || !!v.result;
  function setup() {
    coord.innerHTML = v.map.pads
      .map((id) => `<button data-site="${id}"></button>`)
      .join("");
    refresh(true);
    resize();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      d = canvas.width / w;
    const r = q(".kd-dock").getBoundingClientRect();
    const side = r.x > w / 2;
    const top = q(".kd-state").getBoundingClientRect().bottom + 8;
    view.resize(side ? r.x : w, (side ? h : r.y) - top - 12, 0, top, v, d);
    for (const b of coord.querySelectorAll<HTMLButtonElement>("[data-site]")) {
      const p = view.locate(point(Number(b.dataset.site))),
        s = view.scale;
      b.style.width = b.style.height = s + "px";
      b.style.left = p.x - s / 2 + "px";
      b.style.top = p.y - s / 2 + "px";
    }
    drawn = false;
  }
  function sound(ok: boolean) {
    audio.tone(ok ? 390 : 190, ok ? 790 : 105, 0.12, 0.11, "triangle");
  }
  function refresh(force = false) {
    const tag = [
      v.wave,
      v.coins,
      v.lives,
      Math.floor(v.charge * 10),
      +v.active,
      +!!v.mobs.length,
      speed,
      chosen,
      focus,
    ].join();
    if (!force && stamp === tag) return;
    stamp = tag;
    drawn = false;
    q(".kd-state").textContent = "♥ " + v.lives + "   ◆ " + v.coins;
    cmd("map").textContent = "☰ " + name(v.map);
    cmd("speed").textContent = speed + "×";
    q(".kd-wave").textContent =
      (endless ? "∞ " : t("Wave ", "Oleada ")) +
      Math.min(v.wave + (v.active ? 0 : 1), endless ? Infinity : v.goal) +
      (endless ? "" : "/" + v.goal);
    cmd("start").disabled = v.active || !v.towers.length;
    cmd("start").textContent = v.active
      ? t("In play", "En curso")
      : t("Start wave", "Iniciar oleada");
    cmd("freeze").disabled = !v.active || v.charge < 1 || !v.mobs.length;
    cmd("freeze").textContent =
      "❄ " +
      (v.charge >= 1
        ? t("Freeze", "Hielo")
        : Math.ceil((1 - v.charge) * 18) + "s");
    const u = tower();
    const preview = !v.active
      ? [...new Set(v.plan)].map((i) => name(types[i])).join(" · ")
      : "";
    q(".kd-tip").textContent = u
      ? name(runes[u.kind]) + " " + (u.level + 1) + " · " + info[u.kind]
      : !v.towers.length
        ? t("Tap a + to build", "Toca un + para construir") +
          " · " +
          info[chosen]
        : preview || info[chosen];
    const signature = u ? [u.cell, u.level, u.path].join() : "choice";
    if (choices.dataset.form !== signature) {
      choices.dataset.form = signature;
      choices.innerHTML = u
        ? `${[1, 2]
            .filter((i) => u.level < 2 && (!u.path || u.path === i))
            .map(
              (i) =>
                `<button data-path="${i}" data-cost="${upgrade(u)}">${i === 1 ? t("Power", "Poder") : t("Reach + haste", "Alcance + ritmo")}<small>◆ ${upgrade(u)}</small></button>`,
            )
            .join(
              "",
            )}<button data-cmd="sell">${t("Sell", "Vender")}<small>+${Math.floor(u.spent * 0.7)}</small></button><button data-cmd="close">${t("Back", "Volver")}</button>`
        : runes
            .map(
              (r, i) =>
                `<button data-rune="${i}"><b>${name(r)}</b><small>◆ ${r.cost}</small></button>`,
            )
            .join("");
      choices
        .querySelectorAll<HTMLElement>("[data-rune]")
        .forEach((b, i) => b.style.setProperty("--rune", runes[i].color));
    }
    for (const b of choices.querySelectorAll<HTMLButtonElement>("button")) {
      if (b.dataset.rune !== undefined)
        b.setAttribute("aria-pressed", String(+b.dataset.rune === chosen));
      b.disabled = (Number(b.dataset.cost) || 0) > v.coins;
    }
    for (const b of coord.querySelectorAll<HTMLButtonElement>("button")) {
      const cell = Number(b.dataset.site),
        built = v.towers.find((t) => t.cell === cell);
      b.setAttribute(
        "aria-label",
        (built ? name(runes[built.kind]) : t("Build", "Construir")) +
          " " +
          String.fromCharCode(65 + (cell % 10)) +
          (1 + Math.floor(cell / 10)),
      );
    }
  }
  function site(cell: number) {
    if (locked()) return;
    focus = cell;
    const ok = !!tower() || v.build(cell, chosen);
    sound(ok);
    refresh(true);
    if (!ok)
      q(".kd-tip").textContent = t(
        "Choose a cheaper rune",
        "Elige una runa más barata",
      );
  }
  function showMaps() {
    menu.hidden = false;
    menu.innerHTML = `<section><h2>Kingdom Defense</h2><p>${t("Starting a map replaces this battle. Keep your stars.", "Al elegir mapa reinicias la batalla. Conservas tus estrellas.")}</p><div>${maps.map((m, j) => `<button data-map="${j}" ${j > unlocked() ? "disabled" : ""}>${j + 1}. ${name(m)} ${"★".repeat(mapIndex(saved["stars" + j], 3))}</button>`).join("")}</div><button data-cmd="loop">∞ ${t("Endless", "Sin fin")} · ${name(v.map)}</button><button data-cmd="cancel">${t("Back", "Volver")}</button></section>`;
    coord.inert = q(".kd-dock").inert = true;
  }
  function close() {
    menu.hidden = true;
    coord.inert = q(".kd-dock").inert = false;
  }
  const abort = new AbortController();
  root.addEventListener(
    "click",
    (e) => {
      if (paused) return;
      const b = (e.target as Element).closest("button");
      if (!b) return;
      const { site: id, rune, cmd: op, path, map } = b.dataset;
      if (op === "cancel") {
        close();
        return;
      }
      if (map !== undefined || op === "loop") {
        if (map !== undefined) stage = Number(map);
        endless = op === "loop";
        v = new Valley(stage, endless, cast);
        ctx.save({ valley: stage, kdWave: 0 });
        focus = -1;
        speed = 1;
        soundAt = 0;
        effects.length = 0;
        close();
        setup();
        return;
      }
      if (locked()) return;
      if (id !== undefined) return site(+id);
      if (rune !== undefined) {
        chosen = +rune;
        focus = -1;
        sound(true);
      }
      if (op === "map") return showMaps();
      if (path) sound(v.enhance(focus, +path));
      if (op === "sell") v.sell(focus);
      if (op === "sell" || op === "close") focus = -1;
      if (op === "start") {
        if (!v.active && v.towers.length) ctx.save(v.checkpoint());
        if (v.begin()) {
          focus = -1;
          audio.tone(320, 600, 0.25);
        }
      }
      if (op === "speed") speed = speed === 1 ? 2 : 1;
      if (op === "freeze") sound(v.freeze());
      refresh(true);
    },
    { signal: abort.signal },
  );
  return {
    start() {
      setup();
    },
    resize(dpr) {
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      pen.setTransform(dpr, 0, 0, dpr, 0, 0);
      resize();
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    destroy() {
      abort.abort();
      root.remove();
    },
    update(dt) {
      if (paused || v.result) return;
      if (input.tap("ok") || input.tap("boost")) {
        if (
          document.activeElement instanceof HTMLButtonElement &&
          root.contains(document.activeElement)
        )
          document.activeElement.click();
        else if (!locked()) cmd("start").click();
      }
      if (locked()) return;
      if (input.tap("secondary")) cmd("freeze").click();
      clock += dt;
      const live = v.active;
      for (let i = 0; i < speed; i++) v.step(dt);
      for (let i = effects.length - 1; i >= 0; i--)
        if ((effects[i].age += dt) > 0.23) effects.splice(i, 1);
      if (live || effects.length) drawn = false;
      if (live && !v.active) {
        audio.tone(494, 988, 0.26);
        if (!v.result) ctx.save(v.checkpoint());
      }
      if (live) refresh();
      if (v.result) {
        ctx.save({ kdWave: 0 });
        const stars = v.lives === 10 ? 3 : v.lives > 5 ? 2 : v.lives ? 1 : 0;
        if (v.result > 0 && !endless)
          ctx.save({
            openMap: Math.max(unlocked(), Math.min(stage + 1, maps.length - 1)),
            ["stars" + stage]: Math.max(stars, saved["stars" + stage] || 0),
          });
        ctx.finish(
          v.score,
          name(v.map) +
            " · " +
            v.wave +
            " " +
            t("waves", "oleadas") +
            " " +
            "★".repeat(stars),
          v.result > 0,
        );
      }
    },
    draw() {
      if (!drawn) {
        view.draw(v, focus, chosen, ctx.reducedMotion ? 0 : clock, effects);
        drawn = true;
      }
    },
    snapshot() {
      return {
        stage,
        wave: v.wave,
        lives: v.lives,
        coins: v.coins,
        kills: v.kills,
        score: v.score,
      };
    },
  };
}
