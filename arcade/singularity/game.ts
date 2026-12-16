import type { Game, GameContext } from "../kit/core";
import { adaptLegacyPause } from "../kit/pause";
import { ensureInteractiveStyle } from "../kit/game-style";
import { W, H } from "../quick/model";
import { Play } from "./run";
import { rules, zones } from "./space";
import { checkpoint, read, discard, medals, unlocked } from "./progress";
import { challenge } from "../kit/daily";
import type { Listing } from "../kit/library";
import { navigation } from "./menu";
import { space } from "./art";
import { audioCues } from "./sound";
export { Play };
let destination: "home" | "route" | undefined;
function set(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}

export async function create(ctx: GameContext): Promise<Game> {
  const { hud, canvas, input, t, saved } = ctx;
  const root = document.createElement("div");
  root.className = "sg-shell";
  root.innerHTML = `<div class="sg-info"><div class="sg-title">Singula<i>rity</i></div>
 <div class="sg-score"><strong></strong><small></small></div>
 <div class="sg-line"><span></span><b></b></div>
 <div class="sg-row"><span></span><b></b></div></div>
 <div class="sg-well"></div>
 <div class="sg-actions"><div class="sg-tip"><span></span><button class="sg-skip">×</button></div>
 <div class="sg-keys"><button data-act="boost"><span></span><small></small></button>
 <button class="sg-nav"></button></div></div>
 <dialog class="sg-modal" aria-labelledby="sg-heading"></dialog>`;
  hud.append(root);
  await ensureInteractiveStyle("singularity", root);
  root.classList.add("quick-play");
  const q = (s: string) => root.querySelector<HTMLElement>(s)!;
  const score = q("strong"),
    best = q(".sg-score small"),
    player = q(".sg-line span"),
    opponent = q(".sg-line b"),
    stats = q(".sg-row span"),
    counter = q(".sg-row b"),
    guide = q(".sg-tip span"),
    skip = q(".sg-skip"),
    area = q(".sg-well"),
    toggle = q("[data-act]"),
    label = q("[data-act] span"),
    sub = q("[data-act] small"),
    nav = q(".sg-nav"),
    box = q("dialog") as HTMLDialogElement;
  const c = canvas.getContext("2d")!,
    back = document.createElement("canvas"),
    scope = new AbortController();
  // Pointer activation should hand Space back to the game. Preserve Tab and
  // keyboard activation on the host toolbar for accessibility.
  hud.parentElement?.querySelector("#tools")?.addEventListener(
    "click",
    (e) => {
      if (e instanceof MouseEvent && e.detail > 0 && !box.open)
        toggle.focus({ preventScroll: true });
    },
    { signal: scope.signal },
  );
  function duelGoal() {
    if (ctx.variant !== "friend") return "";
    const items: Listing[] = JSON.parse(document.body.dataset.games || "[]");
    const item = items.find((g) => g.id === ctx.listing?.id);
    const task = item && challenge(item, new URL(location.href));
    return task?.kind === "friend" ? t("Beat ", "Supera ") + task.score : "";
  }
  const goal = duelGoal();
  const cue = audioCues(ctx.audio);
  const initial =
    !ctx.variant &&
    Number.isInteger(saved.sgLast) &&
    saved.sgLast > 0 &&
    saved.sgLast <= unlocked(saved)
      ? saved.sgLast
      : 0;
  let guideOn = !saved.sgGuide,
    tipFrom = 0,
    playing = false,
    pending = false,
    finished = false,
    delay = 0.5;
  const openRun = (level: number, reset = false) => {
    if (reset && !ctx.variant) discard(level);
    const existing = !ctx.variant && !reset ? read(level, t) : undefined;
    const next = existing ?? new Play(ctx.seed, t, "#47ffe5", level);
    next.lowMotion = ctx.reducedMotion;
    next.cue = cue;
    return next;
  };
  let p = openRun(initial, ctx.restart);
  const save = () => {
    if (!ctx.variant) checkpoint(p);
  };
  window.addEventListener("pagehide", save, { signal: scope.signal });
  function go() {
    box.close();
    input.reset();
    if (p.started) begin();
    toggle.focus({ preventScroll: true });
  }
  function begin() {
    root.classList.add("sg-running");
    if (!playing) {
      playing = true;
      ctx.round?.("play");
    }
  }
  function leave(page: "home" | "route" = "home") {
    destination = page;
    ctx.openGameMenu?.();
  }
  function select(level: number, reset = false) {
    if (!reset && p.level === level) {
      go();
      return;
    }
    save();
    playing = false;
    ctx.round?.("reset");
    p = openRun(level, reset);
    ctx.save({ sgLast: level });
    tipFrom = 0;
    refresh();
    draw();
    if (p.started) menu.show();
    else go();
  }
  const menu = navigation(ctx, box, goal, {
    play: () => p,
    go,
    select,
    leave: () => leave(),
    help: () => {
      guideOn = true;
      tipFrom = p.pulses;
      go();
    },
  });
  function show(page: "home" | "route" = "home") {
    if (p.over) return;
    interrupt();
    playing = false;
    ctx.round?.("pause");
    menu.show(page);
  }
  nav.onclick = () => show(!p.started && !ctx.variant ? "route" : "home");
  skip.setAttribute("aria-label", t("Skip tips", "Omitir pistas"));
  function dismiss() {
    guideOn = false;
    ctx.save({ sgGuide: 1 });
  }
  skip.onclick = dismiss;
  for (const b of [skip, nav])
    b.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") e.stopPropagation();
    };
  let drag = -1;
  function strike() {
    if (!input.playing || p.over || box.open) return;
    p.key("boost");
    if (p.active) begin();
  }
  toggle.onclick = (e) => {
    if (e.detail === 0) strike();
  };
  function steer(e: PointerEvent) {
    if (e.pointerId !== drag || !input.playing || p.over || box.open) return;
    p.pointer("move", (e.clientX - ox) / scale, (e.clientY - oy) / scale);
    begin();
  }
  area.onpointerdown = (e) => {
    if (!input.playing || p.over || box.open || drag >= 0 || e.button !== 0)
      return;
    e.preventDefault();
    drag = e.pointerId;
    area.setPointerCapture(drag);
    steer(e);
  };
  area.onpointermove = steer;
  area.onpointerup = (e) => {
    if (e.pointerId === drag) drag = -1;
  };
  area.onpointercancel = area.onlostpointercapture = (e) => {
    if (drag === e.pointerId) {
      drag = -1;
      p.pointer("cancel", p.x, p.y);
    }
  };
  function interrupt() {
    drag = -1;
    input.reset();
    save();
  }
  let outer: CanvasGradient | undefined,
    scale = 1,
    ox = 0,
    oy = 0,
    dpr = 1,
    cached = -1;
  function resize(density: number) {
    dpr = density;
    const width = Math.round(canvas.clientWidth * dpr),
      height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const rect = area.getBoundingClientRect();
    scale = Math.min(rect.width / W, rect.height / H);
    ox = rect.left + (rect.width - scale * W) / 2;
    oy = rect.top + (rect.height - scale * H) / 2;
    back.width = Math.max(1, Math.ceil(W * scale * dpr));
    back.height = Math.max(1, Math.ceil(H * scale * dpr));
    cached = -1;
    draw();
  }
  const observer = new ResizeObserver(() => resize(dpr));
  observer.observe(area);
  function draw() {
    if (!(scale > 0)) return;
    if (cached !== p.chapter) {
      cached = p.chapter;
      outer = c.createLinearGradient(0, 0, canvas.width, canvas.height);
      outer.addColorStop(0, "#080c21");
      outer.addColorStop(
        0.6,
        ["#191637", "#311630", "#0c2939", "#211334"][p.chapter],
      );
      outer.addColorStop(1, "#050b1c");
      const bg = back.getContext("2d")!;
      bg.setTransform(back.width / W, 0, 0, back.height / H, 0, 0);
      space(bg, cached);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = outer ?? "#050619";
    c.fillRect(0, 0, canvas.width, canvas.height);

    c.setTransform(scale * dpr, 0, 0, scale * dpr, ox * dpr, oy * dpr);
    c.save();
    c.beginPath();
    c.roundRect(0, 0, W, H, 16);
    c.clip();
    c.drawImage(back, 0, 0, W, H);
    p.paint(c);
    c.restore();
    c.beginPath();
    c.roundRect(0, 0, W, H, 16);
    c.strokeStyle = "#c2acff5e";
    c.lineWidth = 1;
    c.stroke();
  }
  const record = () => (p.level ? "sgBest" + p.level : "best");
  function hint() {
    if (p.over) return "";
    const danger = p.danger;
    if (danger) {
      if (danger.age >= rules.warning)
        return t(
          "Flare active! Leave the red zone.",
          "¡Erupción activa! Sal de la zona roja.",
        );
      return t(
        "Leave the red circle before it erupts!",
        "¡Sal del círculo rojo antes de que estalle!",
      );
    }
    if (p.safe > rules.shield)
      return p.lastHurt === "storm"
        ? t(
            "Flare hit! Leave the circle sooner.",
            "¡Erupción! Sal antes del círculo.",
          )
        : t(
            "Too big! Avoid the planets marked !",
            "¡Muy grande! Evita los planetas con !",
          );
    if (!p.started) {
      if (p.level)
        return (
          t("Capture ", "Captura ") +
          p.zone.suns +
          t(" suns. Eat to reveal each one.", " soles. Come para revelarlos.")
        );
      if (!guideOn)
        return t("Survive for 60 seconds.", "Sobrevive 60 segundos.");
      const move =
        input.method === "pad"
          ? t("Use the stick", "Usa la palanca")
          : input.method === "touch"
            ? t("Drag", "Arrastra")
            : t("Use arrows or drag", "Usa las flechas o arrastra");
      return move + t(" to eat. Survive 60 s.", " para comer. Sobrevive 60 s.");
    }
    if (p.sun && p.zone.lock && p.near)
      return t(
        "Stay on the sun to fill the ring.",
        "Quédate sobre el sol hasta llenar el aro.",
      );
    if (p.sun)
      return p.zone.lock
        ? t("Find the sun and stay on it.", "Busca el sol y mantente encima.")
        : t(
            "Follow the gold trail to catch the sun.",
            "Sigue el rastro dorado hasta el sol.",
          );
    if (p.wave)
      return t(
        "Pulse! Your shield deflects giants.",
        "¡Pulso! Tu escudo repele gigantes.",
      );
    if (guideOn && !p.food)
      return t(
        "Find a small planet without !",
        "Busca un planeta pequeño sin !",
      );
    if (guideOn && p.ready && p.pulses === tipFrom)
      return t(
        "Use Pulse for a shield and extra pull.",
        "Activa Pulso para protegerte y atraer comida.",
      );
    if (p.ready)
      return t(
        "Save Pulse for a close call.",
        "Reserva el pulso para escapar.",
      );
    if (p.suns % 3 === 2 && p.life < rules.hearts)
      return t(
        "The next sun restores a heart.",
        "El próximo sol recupera un corazón.",
      );
    return t(
      "Eat small worlds. Avoid the ! rings.",
      "Come planetas pequeños. Evita los aros con !",
    );
  }
  function refresh() {
    set(score, String(p.score).padStart(4, "0"));
    set(
      best,
      goal || t("Best ", "Récord ") + Math.max(saved[record()] || 0, p.score),
    );
    set(player, "♥".repeat(p.life) + "♡".repeat(rules.hearts - p.life));
    set(opponent, (p.level ? p.zone.name + " · " : "") + p.remaining + " s");
    set(
      stats,
      "☀ " +
        p.suns +
        (p.level ? " / " + p.zone.suns : "") +
        "  ·  ×" +
        Math.max(1, p.chain),
    );
    set(
      counter,
      p.sun
        ? t("Catch ☀", "Atrapa ☀")
        : t("Next ☀  ", "Sol ☀  ") + p.fuel + "/" + p.zone.fuel,
    );
    set(guide, hint());
    guide.classList.toggle("danger", p.warning || p.safe > rules.shield);
    skip.hidden = !guideOn;
    toggle.classList.toggle("sg-hot", p.ready);
    toggle.classList.toggle("sg-empty", p.active && !p.ready);
    set(label, !p.active ? t("Start", "Empezar") : t("Pulse", "Pulso"));
    set(
      sub,
      p.active && !p.ready
        ? p.charge + " / " + rules.cost
        : input.method === "pad"
          ? "A"
          : input.method === "touch"
            ? t("Tap", "Toca")
            : t("Space", "Espacio"),
    );
    set(
      nav,
      !p.started && !ctx.variant ? t("Explore", "Explorar") : t("Menu", "Menú"),
    );
  }
  const panel: NonNullable<Game["panel"]> = (el, kind, resume) => {
    if (el.querySelector("#sg-home")) return;
    const restart = el.querySelector<HTMLButtonElement>("#restart")!,
      exit = el.querySelector<HTMLButtonElement>("#exit")!;
    const home = document.createElement("button");
    home.id = "sg-home";
    home.className = exit.className;
    set(home, t("Game menu", "Menú del juego"));
    if (kind === "paused") {
      restart.before(home);
      home.onclick = () => {
        pending = true;
        resume();
      };
      if (p.started) {
        const click = restart.onclick!;
        let confirm = false;
        restart.onclick = (e) => {
          if (confirm) click.call(restart, e);
          else {
            confirm = true;
            set(restart, t("Confirm restart", "Confirmar reinicio"));
          }
        };
      }
    } else {
      restart.after(home);
      home.onclick = () => leave();
      if (p.level) {
        const next = document.createElement("button");
        next.id = "sg-next";
        if (p.won && p.level < zones.length) {
          set(next, t("Next sector", "Siguiente sector"));
          next.onclick = () => {
            ctx.save({ sgLast: p.level + 1 });
            ctx.openGameMenu?.();
          };
          next.className = restart.className;
          restart.className = exit.className;
          restart.before(next);
        } else {
          next.className = exit.className;
          set(next, t("Expeditions", "Expediciones"));
          next.onclick = () => leave("route");
          home.after(next);
        }
      }
    }
  };
  function finish() {
    finished = true;
    let details =
      (p.level ? p.zone.name : t("Survival", "Supervivencia")) +
      " · " +
      Math.floor(p.time) +
      " s · ☀ " +
      p.suns +
      (p.level ? "/" + p.zone.suns : "");
    if (p.won && p.level) {
      details += " · " + "★".repeat(p.stars) + "☆".repeat(3 - p.stars);
      if (p.level === zones.length)
        details +=
          "<br>" + t("Expeditions complete", "Expediciones completadas");
    }
    if (!p.won)
      details +=
        "<br>" +
        (p.life
          ? t("Time ran out", "Se acabó el tiempo")
          : p.lastHurt === "giant"
            ? t("Hit a giant", "Choque con gigante")
            : t("Caught in a flare", "Erupción solar"));
    details +=
      "<br>" +
      t("Worlds ", "Planetas ") +
      p.food +
      " · " +
      t("Best combo ×", "Mejor combo ×") +
      p.peak;
    ctx.finish(p.score, details, p.won);
  }
  return {
    start() {
      refresh();
      draw();
      ctx.round?.("pause");
      const target = destination;
      destination = undefined;
      if (target || p.started) show(target);
    },
    update(dt) {
      if (box.open) {
        menu.poll();
        return;
      }
      if (p.over) {
        p.step(dt);
        if (!finished && (delay -= dt) <= 0) finish();
        return;
      }
      const change = input.tap("boost"),
        ok = input.tap("ok");
      if (change || ok) strike();
      if (input.tap("secondary")) {
        show();
        return;
      }
      const left = input.tap("left"),
        right = input.tap("right");
      const up = input.tap("up") || input.tap("gas"),
        down = input.tap("down") || input.tap("brake");
      const h = Number(input.down("right")) - Number(input.down("left"));
      const v =
        Number(input.down("down") || input.down("brake")) -
        Number(input.down("up") || input.down("gas"));
      if (!h && !v && (left || right || up || down))
        p.key(left ? "left" : right ? "right" : up ? "up" : "down");
      if (h || v) p.active = true;
      if (p.active) begin();
      const progress = p.suns;
      p.step(dt, h, v);
      if (guideOn && p.pulses > tipFrom && p.suns) dismiss();
      if (p.won) ctx.save(medals(p, saved));
      if (p.over || progress !== p.suns || (p.active && p.elapsed % 180 === 0))
        save();
      refresh();
    },
    pause() {
      interrupt();
      adaptLegacyPause(hud, panel);
    },
    resume() {
      input.reset();
      if (pending) {
        pending = false;
        show();
      }
    },
    suspend() {
      return box.open || p.over;
    },
    back() {
      if (!box.open) return false;
      menu.back();
      return true;
    },
    destroy() {
      save();
      scope.abort();
      observer.disconnect();
      box.close();
      root.remove();
      back.width = 0;
    },
    draw,
    resize,
    panel,
    recordKey: record,
    canChallenge: () => !p.level,
    replay: () => ({ seed: p.seed, level: 1 }),
    snapshot: () => ({
      score: p.score,
      time: p.time,
      active: p.active && !box.open,
      over: p.over,
      menu: box.open,
      area: [ox, oy, scale],
      ...p.snapshot(),
    }),
  };
}
