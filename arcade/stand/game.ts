import { Grove, maps, upgrades, casters } from "./sim";
import { Arena } from "./art";
import { Stick } from "../kit/stick";
import type { GameContext, Game } from "../kit/core";
export async function create(ctx: GameContext): Promise<Game> {
  const { input, canvas, audio, hud, t } = ctx;
  const stick = new Stick(canvas, Math.round(48 / (ctx.sensitivity || 1))),
    view = new Arena(canvas);
  let hero = ctx.saved.hero || 0,
    map = ctx.saved.map || 0,
    live = false,
    slot = 0;
  const bank = ctx.saved.shards || 0,
    cost = [0, 0, 0, 25, 90];
  let g = new Grove(ctx.seed, hero, map);
  const lang = document.documentElement.lang === "es" ? 1 : 0;
  hud.innerHTML =
    '<div id="stand"><div class="gs-stat"><b></b><progress max="1" value="0"></progress><small></small></div><div class="gs-panel"></div><div class="gs-toast"></div><div class="gs-stick" hidden aria-hidden="true"><i></i></div><div class="gs-hint"></div><div class="gs-way"></div></div>';
  const stat = hud.querySelector<HTMLElement>(".gs-stat")!,
    panel = hud.querySelector<HTMLElement>(".gs-panel")!,
    toast = hud.querySelector<HTMLElement>(".gs-toast")!;
  const progress = stat.querySelector("progress")!,
    info = stat.querySelector("b")!,
    boss = stat.querySelector("small")!;
  const way = hud.querySelector<HTMLElement>(".gs-way")!;
  const bearings = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"];
  const pad = hud.querySelector<HTMLElement>(".gs-stick")!,
    thumb = pad.querySelector("i")!,
    hint = hud.querySelector<HTMLElement>(".gs-hint")!;
  let moved = false;
  function steering() {
    const dragging = live && stick.active && !g.choices.length;
    const demo =
      live && !moved && input.method === "touch" && !g.choices.length;
    pad.hidden = !dragging && !demo;
    pad.classList.toggle("gs-demo", demo && !dragging && !ctx.reducedMotion);
    if (!pad.hidden) {
      const x = dragging ? stick.origin.x : canvas.clientWidth * 0.27,
        y = dragging ? stick.origin.y : canvas.clientHeight * 0.72;
      pad.style.transform = "translate(" + x + "px," + y + "px)";
      thumb.style.transform =
        "translate(" + stick.x * 36 + "px," + stick.y * 36 + "px)";
    }
    hint.textContent =
      live && !moved && !g.choices.length
        ? input.method === "touch"
          ? t("Drag anywhere to move", "Arrastra para moverte")
          : input.method === "pad"
            ? t("Move with the left stick", "Muévete con el stick izquierdo")
            : t("WASD or drag to move", "Usa WASD o arrastra")
        : "";
  }
  let left = 0,
    toneDelay = 0,
    lock = 0;
  function announce(message: string) {
    toast.textContent = message;
    left = 2;
  }
  function cue(kind: string, n: number) {
    if (kind === "spell" && toneDelay <= 0) {
      audio.tone(210 + n * 55, 611 + n * 32, 0.18, 0.13, "triangle");
      audio.noise(0.14, 0.14, 600 + n * 530);
      toneDelay = 0.08;
    }
    if (kind === "level" || kind === "pick")
      for (let i = 0; i < 3; i++)
        audio.tone(
          330 * 1.24 ** i,
          501 * 1.23 ** i,
          0.27,
          0.13,
          "sine",
          i * 0.11,
        );
    if (kind === "hurt") {
      audio.noise(0.36, 0.32, 570);
      if (!ctx.reducedMotion)
        stat.animate([{ background: "#ad1641" }, { background: "#18142cef" }], {
          duration: 360,
        });
    }

    if (kind === "hurt") audio.tone(105, 42, 0.23);
    if (kind === "boss") announce(t("Guardian", "Guardián") + " " + n + "/3");
    if (kind === "mastery" && !g.warning)
      announce(t("Auto rank", "Mejora automática") + " · " + upgrades[n][lang]);
    if (kind === "rune" || kind === "ward") {
      if (kind === "ward") announce(t("Shield · +250", "Escudo · +250"));
      audio.tone(kind === "rune" ? 520 : 800, 1070, 0.24, 0.12);
      audio.tone(988, 1360, 0.3, 0.085, "triangle", 0.13);
    }
    if (kind === "gem" && toneDelay <= 0) {
      audio.tone(900, 1220, 0.1, 0.06);
      toneDelay = 0.08;
    }
  }
  function start() {
    if (cost[hero] > bank) return;
    live = true;
    ctx.save({ hero, map });
    panel.replaceChildren();
    g = new Grove(ctx.seed, hero, map, cue);
    for (let n = 0; n < 5; n++) g.enemy(0, n * 1.256, 4 + n * 0.55);
    announce(
      t("Auto magic · Evade red rings", "Magia automática · Evita aros rojos"),
    );
  }
  function select() {
    g = new Grove(ctx.seed, hero, map);
    panel.innerHTML = `<button id="gs-hero">‹ ${casters[hero]} ${cost[hero] > bank ? " · " + bank + "/" + cost[hero] + " ◆" : ""} ›</button><button id="gs-map">${maps[map][lang]} ↻</button><button id="gs-begin" ${cost[hero] > bank ? "disabled" : ""}>${t("Start", "Comenzar")}</button>`;
    panel.querySelector<HTMLButtonElement>("#gs-hero")!.onclick = () => {
      hero = (hero + 1) % 5;
      select();
    };
    panel.querySelector<HTMLButtonElement>("#gs-map")!.onclick = () => {
      map = (map + 1) % 3;
      select();
    };
    panel.querySelector<HTMLButtonElement>("#gs-begin")!.onclick = start;
  }
  function choose(i: number) {
    if (lock > 0) return;
    g.choose(i);
    panel.replaceChildren();
    slot = 0;
  }
  function choices() {
    panel.innerHTML =
      "<strong>" +
      t("Choose a gift", "Elige un don") +
      "</strong>" +
      g.choices
        .map(
          (u) => `<button>${upgrades[u][lang]} · ${g.spells[u] + 1}</button>`,
        )
        .join("");
    panel.querySelectorAll("button").forEach((b, i) => {
      b.onclick = () => choose(i);
      b.setAttribute("aria-pressed", String(i === slot));
    });
  }
  return {
    start: select,
    pause() {
      stick.reset();
    },
    resume() {},
    update(dt) {
      lock -= dt;
      toneDelay -= dt;
      const move = Number(input.tap("right")) - Number(input.tap("left"));
      const confirm = input.tap("boost") || input.tap("ok");
      if (!live) {
        if (move) {
          hero = (hero + move + 5) % 5;
          select();
        }
        if (input.tap("secondary") || input.tap("up") || input.tap("gas")) {
          map = (map + 1) % maps.length;
          select();
        }
        if (input.tap("down") || input.tap("brake")) {
          map = (map + maps.length - 1) % maps.length;
          select();
        }
        if (confirm) start();
        return;
      }
      if (g.choices.length) {
        if (move) {
          slot = (slot + move + 3) % 3;
          choices();
        }
        if (confirm) choose(slot);
        return;
      }
      const tx = stick.active
        ? stick.x
        : input.axisX || +input.down("right") - +input.down("left");
      const ty = stick.active
        ? stick.y
        : input.axisY || +input.down("brake") - +input.down("gas");
      if (Math.hypot(tx, ty) > 0.16) moved = true;
      g.step(tx, ty);
      if (g.choices.length) {
        lock = 0.15;
        choices();
      }
      if ((left -= dt) < 0 && !g.warning) toast.textContent = "";
      if (g.over) {
        ctx.save({ shards: bank + g.ko });
        ctx.finish(
          g.score,
          g.ko + " ◆ · " + g.bosses + "/3 " + t("guardians", "guardianes"),
          g.won,
        );
      }
    },
    draw() {
      view.draw(g);
      steering();
      if (g.rune && !g.choices.length) {
        const a = Math.atan2(g.rune.z - g.z, g.rune.x - g.x);
        way.textContent =
          t("Green rune · Shield", "Runa verde · Escudo") +
          " " +
          bearings[(8 + Math.round((a * 4) / Math.PI)) % 8] +
          " " +
          Math.ceil(g.rune.expires - g.time) +
          "s";
      } else way.textContent = "";
      if (g.warning) {
        toast.textContent =
          t("Guardian", "Guardián") +
          " " +
          (g.nextBoss + 1) +
          " · " +
          g.countdown +
          "s";
      }
      toast.classList.toggle("gs-warn", g.warning);
      const guardian = live && g.foes.find((e) => e.kind >= 8 && e.hp > 0);
      info.textContent =
        "LV " + g.level + " · " + Math.ceil(g.hp) + " ♥ · " + g.ko + " ◆";
      progress.value = g.xp / g.threshold;
      boss.textContent = guardian
        ? t("Guardian", "Guardián") +
          " " +
          (guardian.kind - 7) +
          " · " +
          Math.ceil((100 * guardian.hp) / guardian.max) +
          "%"
        : live
          ? Math.floor(g.time / 60) +
            ":" +
            String(Math.floor(g.time) % 60).padStart(2, "0") +
            " · " +
            g.bosses +
            "/3 " +
            t("guardians", "guardianes")
          : t("Select a mage", "Elige un mago");
    },
    resize(dpr) {
      view.resize(dpr);
    },
    destroy() {
      view.destroy();
      stick.destroy();
    },
    snapshot: () => ({
      score: g.score,
      life: g.hp,
      x: g.x,
      z: g.z,
      level: g.level,
      foes: g.foes.length,
      runes: g.runes,
      nextGuardian: g.countdown,
      time: g.time,
      choices: g.choices,
    }),
  };
}
