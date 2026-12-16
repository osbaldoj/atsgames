import type { Game, GameContext } from "../kit/core";
import { adaptLegacyPause } from "../kit/pause";
import { ensureInteractiveStyle } from "../kit/game-style";
import { W, H } from "../quick/model";
import { Play } from "./run";
import { rules, rivals } from "./courts";
import { checkpoint, read, discard, medals, unlocked } from "./progress";
import { challenge } from "../kit/daily";
import type { Listing } from "../kit/library";
import { navigation } from "./menu";
import { court } from "./art";
import { audioCues } from "./sound";
export { Play };
let destination: "home" | "route" | undefined;
function set(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}

export async function create(ctx: GameContext): Promise<Game> {
  const { hud, canvas, input, t, saved } = ctx;
  const root = document.createElement("div");
  root.className = "np-shell";
  root.innerHTML = `<div class="np-info"><div class="np-title">Neon <i>Paddle</i></div>
 <div class="np-score"><strong></strong><small></small></div>
 <div class="np-line"><span></span><b></b></div>
 <div class="np-row"><span></span><b></b></div></div>
 <div class="np-well"></div>
 <div class="np-actions"><div class="np-tip"><span></span><button class="np-skip">×</button></div>
 <div class="np-keys"><button data-act="boost"><span></span><small></small></button>
 <button class="np-nav"></button></div></div>
 <dialog class="np-modal" aria-labelledby="np-heading"></dialog>`;
  hud.append(root);
  await ensureInteractiveStyle("neon-paddle", root);
  root.classList.add("quick-play");
  const q = (s: string) => root.querySelector<HTMLElement>(s)!;
  const score = q("strong"),
    best = q(".np-score small"),
    player = q(".np-line span"),
    opponent = q(".np-line b"),
    stats = q(".np-row span"),
    counter = q(".np-row b"),
    guide = q(".np-tip span"),
    skip = q(".np-skip"),
    area = q(".np-well"),
    toggle = q("[data-act]"),
    label = q("[data-act] span"),
    sub = q("[data-act] small"),
    nav = q(".np-nav"),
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
    Number.isInteger(saved.npLast) &&
    saved.npLast > 0 &&
    saved.npLast <= unlocked(saved)
      ? saved.npLast
      : 0;
  let guideOn = !saved.npGuide,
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
    ctx.save({ npLast: level });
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
      tipFrom = p.smashes;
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
    ctx.save({ npGuide: 1 });
  }
  skip.onclick = dismiss;
  for (const b of [skip, nav])
    b.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") e.stopPropagation();
    };
  let drag = -1,
    start = 0,
    shifted = false;
  function strike() {
    if (!input.playing || p.over || box.open) return;
    p.key("boost");
    if (p.active) begin();
  }
  toggle.onclick = (e) => {
    if (e.detail === 0) strike();
  };
  function steer(e: PointerEvent) {
    const x = (e.clientX - ox) / scale;
    if (drag === e.pointerId) {
      shifted ||= Math.abs(e.clientX - start) > 6;
      p.pointer("move", x);
    } else if (
      drag < 0 &&
      e.pointerType === "mouse" &&
      e.clientX >= ox &&
      e.clientX <= ox + scale * W
    )
      p.pointer("hover", x);
  }
  area.onpointerdown = (e) => {
    if (!input.playing || p.over || box.open || drag >= 0 || e.button !== 0)
      return;
    e.preventDefault();
    start = e.clientX;
    shifted = false;
    drag = e.pointerId;
    area.setPointerCapture(drag);
    steer(e);
  };
  area.onpointermove = steer;
  area.onpointerup = (e) => {
    if (e.pointerId !== drag) return;
    drag = -1;
    if (!shifted) strike();
  };
  area.onpointercancel = area.onlostpointercapture = (e) => {
    if (drag === e.pointerId) {
      drag = -1;
      p.pointer("cancel", p.x);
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
      outer = c.createLinearGradient(0, 0, canvas.width, canvas.height);
      outer.addColorStop(0, "#080c21");
      outer.addColorStop(
        0.6,
        ["#211132", "#092236", "#291324", "#1a1131"][p.chapter],
      );
      outer.addColorStop(1, "#050b1c");
      const bg = back.getContext("2d")!;
      bg.setTransform(back.width / W, 0, 0, back.height / H, 0, 0);
      court(bg, cached);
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
  const record = () => (p.level ? "npBest" + p.level : "best");
  function hint() {
    if (p.over) return "";
    if (p.passed) return t("Out of reach", "Fuera de alcance");
    if (p.missed && p.active)
      return t(
        "Too early. Arm the smash closer to contact.",
        "Muy pronto. Activa el remate más cerca del golpe.",
      );
    if (p.winding)
      return t(
        "Power shot coming. Watch the pink arrows.",
        "Viene un remate. Mira las flechas rosas.",
      );
    if (p.primed)
      return t(
        "Smash armed. Meet the ball!",
        "¡Remate listo! Alcanza la pelota.",
      );
    if (p.ready)
      return t(
        "Smash now for a faster return!",
        "¡Remata ahora para acelerar la devolución!",
      );
    if (p.delay)
      return p.last === "player"
        ? t("Your point!", "¡Tu punto!")
        : t("Rival point", "Punto rival");
    if (!p.active && p.last === "rival")
      return t(
        "Missed it. Line up with the ball sooner.",
        "Punto rival. Colócate antes bajo la pelota.",
      );
    if (guideOn) {
      const move =
        input.method === "pad"
          ? t("Use the stick", "Usa la palanca")
          : t("Drag or use ← →", "Arrastra o usa ← →");
      if (!p.active)
        return (
          move +
          t(
            " to aim. Press Serve to start.",
            " para apuntar. Pulsa Sacar para empezar.",
          )
        );
      if (!p.moved)
        return (
          move + t(" to get under the ball.", " para llegar bajo la pelota.")
        );
      if (!p.returns)
        return t(
          "Meet the ball with the teal paddle.",
          "Devuelve la pelota con la pala turquesa.",
        );
      if (p.smashes === tipFrom)
        return t(
          "When the ball returns, time your smash.",
          "Cuando vuelva la pelota, calcula el remate.",
        );
    }
    if (p.heat > 0)
      return t(
        "Rival tiring. Aim for the corners.",
        "El rival se cansa. Apunta a las esquinas.",
      );
    if (!p.active && p.level)
      return (
        t(
          "Bonus goals · Smash point and rival ≤ ",
          "Metas extra · Punto de remate y rival ≤ ",
        ) + p.rival.limit
      );
    return t(
      "Use the paddle tips to angle your return.",
      "Usa los extremos para cruzar la pelota.",
    );
  }
  function refresh() {
    set(score, String(p.score).padStart(4, "0"));
    set(
      best,
      goal || t("Best ", "Récord ") + Math.max(saved[record()] || 0, p.score),
    );
    set(player, t("YOU  ", "TÚ  ") + p.wins);
    set(opponent, p.rival.name.toUpperCase() + "  " + p.ai);
    set(stats, t("First to ", "Gana con ") + p.target);
    set(counter, t("Rally ", "Golpes ") + p.rally);
    set(guide, hint());
    skip.hidden = !guideOn;
    toggle.classList.toggle("np-hot", p.ready || !!p.primed);
    const waiting = p.passed || p.delay > 0 || p.over;
    toggle.classList.toggle(
      "np-empty",
      waiting || (p.active && !p.canSmash && !p.primed),
    );
    set(
      label,
      waiting
        ? t("Wait", "Espera")
        : !p.active
          ? t("Serve", "Sacar")
          : p.primed
            ? t("Armed", "Activo")
            : t("Smash", "Remate"),
    );
    set(
      sub,
      waiting
        ? "···"
        : !p.active
          ? input.method === "pad"
            ? "A"
            : input.method === "touch"
              ? t("Tap", "Toca")
              : t("Space", "Espacio")
          : p.ready
            ? t("Now", "Ahora")
            : p.primed
              ? t("Hit", "Golpea")
              : p.canSmash
                ? t("Ready", "Listo")
                : p.charge + " / " + rules.charge,
    );
    set(
      nav,
      !p.started && !ctx.variant ? t("Circuit", "Circuito") : t("Menu", "Menú"),
    );
  }
  const panel: NonNullable<Game["panel"]> = (el, kind, resume) => {
    if (el.querySelector("#np-home")) return;
    const restart = el.querySelector<HTMLButtonElement>("#restart")!,
      exit = el.querySelector<HTMLButtonElement>("#exit")!;
    const home = document.createElement("button");
    home.id = "np-home";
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
        next.id = "np-next";
        if (p.won && p.level < rivals.length) {
          set(next, t("Next rival", "Siguiente rival"));
          next.onclick = () => {
            ctx.save({ npLast: p.level + 1 });
            ctx.openGameMenu?.();
          };
          next.className = restart.className;
          restart.className = exit.className;
          restart.before(next);
        } else {
          next.className = exit.className;
          set(next, t("Circuit", "Circuito"));
          next.onclick = () => leave("route");
          home.after(next);
        }
      }
    }
  };
  function finish() {
    finished = true;
    let details = t("You ", "Tú ") + p.wins + " – " + p.ai + " " + p.rival.name;
    if (p.won && p.level) {
      details += " · " + "★".repeat(p.stars) + "☆".repeat(3 - p.stars);
      if (p.level === rivals.length)
        details += "<br>" + t("Circuit complete", "Circuito completado");
    }
    details +=
      "<br>" +
      t("Best rally ", "Mejor intercambio ") +
      p.longest +
      " · " +
      t("Smash points ", "Puntos de remate ") +
      p.powerPoints;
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
      const horizontal =
        Number(input.down("right")) - Number(input.down("left"));
      if (!horizontal && (left || right)) p.key(left ? "left" : "right");
      const point = p.wins + p.ai;
      if (p.active) p.time += dt;
      p.step(dt, horizontal);
      if (guideOn && p.smashes > tipFrom && p.returns >= 2 && p.moved)
        dismiss();
      if (p.won) ctx.save(medals(p, saved));
      if (p.wins + p.ai !== point || (p.active && p.elapsed % 180 === 0))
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
