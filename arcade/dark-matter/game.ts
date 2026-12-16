import type { Game, GameContext } from "../kit/core";
import { adaptLegacyPause } from "../kit/pause";
import { ensureInteractiveStyle } from "../kit/game-style";
import { W, H } from "../quick/model";
import { Play, tuning } from "./run";
import { beats, tracks } from "./sequence";
import { checkpoint, read, discard, medals, unlocked, total } from "./progress";
import { challenge } from "../kit/daily";
import type { Listing } from "../kit/library";
import { navigation } from "./menu";
import { sky } from "./art";
import { audioCues } from "./sound";
export { Play };
let destination: "home" | "route" | undefined;
function set(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}
function symbol(k: number) {
  return k ? "◆" : "●";
}
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, canvas, input, t, saved } = ctx;
  const root = document.createElement("div");
  root.className = "dm-shell";
  root.innerHTML = `<div class="dm-info"><div class="dm-title">Dark <i>Matter</i></div>
 <div class="dm-score"><strong></strong><small></small></div>
 <div class="dm-line"><b></b><span role="img"></span></div>
 <div class="dm-meter"><i></i></div>
 <div class="dm-row"><span></span><b></b></div></div>
 <div class="dm-well"></div>
 <div class="dm-actions"><div class="dm-tip"><span></span><button class="dm-skip">×</button></div>
 <div class="dm-keys"><button data-act="boost"><span></span><small></small></button>
 <button class="dm-nav"></button></div></div>
 <dialog class="dm-modal" aria-labelledby="dm-heading"></dialog>`;
  hud.append(root);
  await ensureInteractiveStyle("dark-matter", root);
  root.classList.add("quick-play");
  const q = (s: string) => root.querySelector<HTMLElement>(s)!;
  const score = q("strong"),
    best = q(".dm-score small"),
    mode = q(".dm-line b"),
    life = q(".dm-line span"),
    progress = q(".dm-meter i"),
    stats = q(".dm-row span"),
    counter = q(".dm-row b"),
    guide = q(".dm-tip span"),
    skip = q(".dm-skip"),
    area = q(".dm-well"),
    toggle = q("[data-act]"),
    label = q("[data-act] span"),
    sub = q("[data-act] small"),
    nav = q(".dm-nav"),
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
    Number.isInteger(saved.dmLast) &&
    saved.dmLast > 0 &&
    saved.dmLast <= unlocked(saved)
      ? saved.dmLast
      : 0;
  let guideOn = !saved.dmGuide,
    guideStep = 0,
    playing = false,
    pending = false,
    finished = false,
    delay = 0.5;
  const openRun = (level: number, reset = false) => {
    if (reset && !ctx.variant) discard(level);
    const existing = !ctx.variant && !reset ? read(level, t) : undefined;
    const next = existing ?? new Play(ctx.seed, t, "#51eaff", level);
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
    if (p.active) begin();
    toggle.focus({ preventScroll: true });
  }
  function begin() {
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
    ctx.save({ dmLast: level });
    guideStep = 0;
    refresh();
    draw();
    if (p.active) menu.show();
    else go();
  }
  const menu = navigation(ctx, box, goal, {
    play: () => p,
    go,
    select,
    leave: () => leave(),
    help: () => {
      guideOn = true;
      guideStep = 0;
      go();
    },
  });
  function show(page: "home" | "route" = "home") {
    if (p.over) return;
    save();
    playing = false;
    ctx.round?.("pause");
    menu.show(page);
  }
  nav.onclick = () => show(!p.active && !ctx.variant ? "route" : "home");
  skip.setAttribute("aria-label", t("Skip tips", "Omitir pistas"));
  function dismiss() {
    guideOn = false;
    ctx.save({ dmGuide: 1 });
  }
  skip.onclick = dismiss;
  for (const b of [skip, nav])
    b.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") e.stopPropagation();
    };
  function switchCore() {
    if (!input.playing || p.over || box.open) return;
    p.key("boost");
    begin();
  }
  toggle.onclick = (e) => {
    if (e.detail === 0) switchCore();
  };
  area.onpointerdown = (e) => {
    if (e.button === 0 && e.isPrimary) {
      e.preventDefault();
      switchCore();
    }
  };
  let scale = 1,
    ox = 0,
    oy = 0,
    dpr = 1,
    cached = -1;
  function resize(density: number) {
    dpr = density;
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    const rect = area.getBoundingClientRect();
    scale = Math.min(rect.width / W, rect.height / H);
    ox = rect.left + (rect.width - scale * W) / 2;
    oy = rect.top + (rect.height - scale * H) / 2;
    back.width = Math.max(1, Math.ceil(W * scale * dpr));
    back.height = Math.max(1, Math.ceil(H * scale * dpr));
    cached = -1;
  }
  const observer = new ResizeObserver(() => resize(dpr));
  observer.observe(area);
  function draw() {
    if (!(scale > 0)) return;
    if (cached !== p.chapter) {
      cached = p.chapter;
      const bg = back.getContext("2d")!;
      bg.setTransform(back.width / W, 0, 0, back.height / H, 0, 0);
      sky(bg, cached);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#050619";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.globalAlpha = 0.34;
    c.drawImage(
      back,
      0,
      0,
      back.width,
      back.height * 0.27,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    c.globalAlpha = 1;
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
  const record = () => (p.level ? "dmBest" + p.level : "best");
  function precision() {
    const suffix =
      p.perfect >= p.track.precision ? " ★" : "/" + p.track.precision;
    return t("Perfects ", "Perfectos ") + p.perfect + (p.level ? suffix : "");
  }
  function hint() {
    const pad = input.method === "pad",
      touch = input.method === "touch";
    const tap = pad
      ? t("Press A", "Pulsa A")
      : touch
        ? t("Tap", "Toca")
        : t("Press Space", "Pulsa Espacio");
    if (!p.active && !guideOn)
      return p.level
        ? t("Perfect target ", "Meta de perfectos ") + p.track.precision
        : t(
            "Match the first shape in the queue.",
            "Iguala la primera figura de la fila.",
          );
    if (!p.active)
      return (
        tap +
        t(
          " to turn the core into a diamond.",
          " para cambiar el núcleo a rombo.",
        )
      );
    if (p.wrong && p.flash > 0)
      return (
        t("Missed ", "Faltó ") +
        symbol(p.expected) +
        t(". Next ", ". Sigue ") +
        symbol(p.current.k)
      );
    if (p.current.flip)
      return t(
        "Pink arrows flip the core after a match.",
        "Tras acertar, las flechas rosas invierten el núcleo.",
      );
    if (guideOn) {
      if (
        guideStep <= 1 ||
        (guideStep <= 3 && (p.current.k === p.polarity || p.switches > 0))
      )
        return p.current.k === p.polarity
          ? t(
              "Match! Wait for the shape to reach the core.",
              "¡Coinciden! Espera a que llegue al núcleo.",
            )
          : tap + t(" once for ", " una vez para ") + symbol(p.current.k);
      if (guideStep <= 3)
        return t(
          "Switch in the dotted ring for a perfect.",
          "Cambia dentro del aro punteado para un perfecto.",
        );
      return t(
        "Three perfects restore a heart or grant a shield.",
        "Tres perfectos reparan un corazón o dan un escudo.",
      );
    }
    if (p.level)
      return precision() + "  ·  " + t("Misses ", "Fallos ") + p.misses;
    return p.name + "  ·  " + t("Perfects ", "Perfectos ") + p.perfect;
  }
  function refresh() {
    set(score, String(p.score).padStart(5, "0"));
    set(
      best,
      goal || t("Best ", "Récord ") + Math.max(saved[record()] || 0, p.score),
    );
    set(
      mode,
      p.level
        ? t("Sector ", "Sector ") + p.level + " · " + p.name
        : t("Endless", "Infinito") + " · " + p.wave,
    );
    set(
      life,
      (p.armor ? "⬡ " : "") +
        "♥".repeat(p.health) +
        "♡".repeat(tuning.hull - p.health),
    );
    life.setAttribute(
      "aria-label",
      t("Lives ", "Vidas ") +
        p.health +
        (p.armor ? t(", shield", ", escudo") : ""),
    );
    const count = p.level ? p.done : p.done % beats,
      max = p.target || beats;
    progress.style.width = (100 * count) / max + "%";
    set(
      stats,
      t("Charge ", "Carga ") +
        "✦".repeat(p.charge) +
        "✧".repeat(tuning.charge - p.charge) +
        " · ×" +
        Math.min(5, Math.max(1, p.combo)),
    );
    set(counter, count + " / " + max);
    set(guide, hint());
    skip.hidden = !guideOn;
    const need = p.polarity !== p.current.k;
    toggle.classList.toggle("dm-diamond", p.polarity === 0);
    set(label, t("Switch", "Cambiar") + "  " + symbol(1 - p.polarity));
    set(
      sub,
      need
        ? p.inRing && p.switches === 0
          ? t("Perfect now", "Perfecto ahora")
          : t("Match the shape", "Iguala la figura")
        : t("Matched · wait", "Coincide · espera"),
    );
    set(
      nav,
      !p.active && !ctx.variant ? t("Sectors", "Sectores") : t("Menu", "Menú"),
    );
  }
  const panel: NonNullable<Game["panel"]> = (el, kind, resume) => {
    if (el.querySelector("#dm-home")) return;
    const restart = el.querySelector<HTMLButtonElement>("#restart")!,
      exit = el.querySelector<HTMLButtonElement>("#exit")!;
    const home = document.createElement("button");
    home.id = "dm-home";
    home.className = exit.className;
    set(home, t("Game menu", "Menú del juego"));
    if (kind === "paused") {
      restart.before(home);
      home.onclick = () => {
        pending = true;
        resume();
      };
      if (p.active) {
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
        next.id = "dm-next";
        if (p.won && p.level < tracks.length) {
          set(next, t("Next sector", "Siguiente sector"));
          next.onclick = () => {
            ctx.save({ dmLast: p.level + 1 });
            ctx.openGameMenu?.();
          };
          next.className = restart.className;
          restart.className = exit.className;
          restart.before(next);
        } else {
          next.className = exit.className;
          set(next, t("Sector map", "Mapa de sectores"));
          next.onclick = () => leave("route");
          home.after(next);
        }
      }
    }
  };
  function finish() {
    finished = true;
    let details = p.level
      ? t("Sector ", "Sector ") + p.level
      : t("Wave ", "Oleada ") + p.wave;
    if (p.won) {
      details += " · " + "★".repeat(p.stars) + "☆".repeat(3 - p.stars);
      if (p.level === tracks.length)
        details += " · " + t("Route complete", "Ruta completa");
    } else details += " · " + t("Needed ", "Faltó ") + symbol(p.expected);
    details +=
      "<br>" + precision() + " · " + t("Best chain ", "Racha ") + p.maxCombo;
    ctx.finish(p.score, details, p.won);
  }
  return {
    start() {
      refresh();
      draw();
      ctx.round?.("pause");
      const target = destination;
      destination = undefined;
      if (target || p.active) show(target);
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
      if (change || ok) switchCore();
      if (input.tap("secondary")) {
        show();
        return;
      }
      if (p.active) {
        const done = p.done;
        p.time += dt;
        p.step(dt);
        if (done !== p.done) {
          if (guideOn && ++guideStep >= 7) dismiss();
          if (p.won) ctx.save(medals(p, saved));
          if (p.over || p.done % beats === 0) save();
        }
      }
      refresh();
    },
    pause() {
      input.reset();
      save();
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
