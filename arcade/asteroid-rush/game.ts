import { rateLabel } from "../kit/rate";
import type { Game, GameContext } from "../kit/core";
import { ensureInteractiveStyle } from "../kit/game-style";
import { adaptLegacyPause } from "../kit/pause";
import { Play, rules } from "./flight";
import { sky } from "./scene";
import { synthesizer } from "./sound";
import { encode, key, restore } from "./save";
import { W, H } from "../quick/model";
export { Play };
let showMenu = false;
function set(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}
export async function create(ctx: GameContext): Promise<Game> {
  const { t, input, canvas, hud } = ctx,
    scope = new AbortController(),
    opts = { signal: scope.signal };
  const root = document.createElement("div");
  root.className = "ar-shell";
  root.innerHTML = `<div class="ar-info"><div class="ar-title">Asteroid <em>Rush</em></div><div class="ar-stats"><strong></strong><small></small></div>
 <div class="ar-row"><span class="ar-wave"></span><span class="ar-health" role="img"></span></div><div class="ar-track"><i></i></div>
 <div class="ar-telemetry"><span></span><b></b></div></div>
 <div class="ar-well"></div>
 <div class="ar-bar"><div class="ar-guide"><span></span><button class="ar-skip" aria-label="${t("Skip tips", "Omitir pistas")}">×</button></div>
 <button data-act="boost"><span></span><small></small></button></div>
 <dialog class="ar-menu" aria-labelledby="ar-heading"></dialog>`;
  hud.append(root);
  await ensureInteractiveStyle("asteroid-rush", root);
  root.classList.add("quick-play");
  const q = (s: string) => root.querySelector<HTMLElement>(s)!;
  const board = q(".ar-well"),
    score = q("strong"),
    record = q("small"),
    wave = q(".ar-wave"),
    health = q(".ar-health"),
    progress = q(".ar-track i"),
    zone = q(".ar-telemetry span"),
    combo = q(".ar-telemetry b"),
    tip = q(".ar-guide span"),
    skip = q(".ar-skip"),
    boost = q("[data-act]"),
    action = q("[data-act] span"),
    detail = q("[data-act] small"),
    dialog = q("dialog") as HTMLDialogElement;
  const c = canvas.getContext("2d")!,
    back = document.createElement("canvas");
  const fresh = () => {
    const p = new Play(ctx.seed, t, "#55faff");
    p.cue = synthesizer(ctx.audio);
    p.reduced = ctx.reducedMotion;
    return p;
  };
  let playing = false,
    p = fresh(),
    saved = false,
    guide = !ctx.saved.rushTrained,
    finished = false,
    finishDelay = 0.42,
    lastSave = 0;
  function clear() {
    if (!ctx.variant)
      try {
        localStorage.removeItem(key);
      } catch {}
  }
  if (!ctx.variant) {
    if (ctx.restart) clear();
    else
      try {
        saved = restore(p, localStorage.getItem(key));
      } catch {}
  }
  function persist() {
    if (ctx.variant || !p.active || p.over) return;
    try {
      localStorage.setItem(key, encode(p));
      lastSave = p.time;
    } catch {}
  }
  function trained() {
    guide = false;
    ctx.save({ rushTrained: 1 });
  }
  skip.onclick = trained;
  skip.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") e.stopPropagation();
  };
  boost.onclick = (e) => {
    if (!e.detail && !dialog.open && input.playing) p.key("boost");
  };
  let ox = 0,
    oy = 0,
    scale = 1,
    density = 1,
    cached = -1,
    drag = -1;
  function resize(dpr: number) {
    density = dpr;
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    const r = board.getBoundingClientRect();
    scale = Math.min(r.width / W, r.height / H);
    ox = r.left + (r.width - scale * W) / 2;
    oy = r.top + (r.height - scale * H) / 2;
    back.width = Math.max(1, Math.ceil(W * scale * dpr));
    back.height = Math.max(1, Math.ceil(H * scale * dpr));
    cached = -1;
  }
  const observer = new ResizeObserver(() => resize(density));
  observer.observe(board);
  function point(e: PointerEvent) {
    if (e.pointerId === drag && !dialog.open)
      p.pointer("move", (e.clientX - ox) / scale, (e.clientY - oy) / scale);
  }
  board.onpointerdown = (e) => {
    if (
      e.button !== 0 ||
      drag !== -1 ||
      p.over ||
      dialog.open ||
      e.clientX < ox ||
      e.clientX > ox + scale * W ||
      e.clientY < oy ||
      e.clientY > oy + scale * H
    )
      return;
    drag = e.pointerId;
    board.setPointerCapture(drag);
    point(e);
  };
  board.onpointermove = point;
  board.onpointerup = (e) => {
    if (e.pointerId === drag) drag = -1;
  };
  board.onpointercancel = board.onlostpointercapture = (e) => {
    if (e.pointerId === drag) {
      p.pointer("cancel", 0, 0);
      drag = -1;
    }
  };
  function freeze() {
    drag = -1;
    p.pointer("cancel", 0, 0);
    input.reset();
    persist();
  }
  window.addEventListener("pagehide", persist, opts);
  function hint() {
    if (p.breakTime)
      return p.loot.some((g) => g.kind !== "gem")
        ? t(
            "Fly to a bonus before the rings close.",
            "Vuela a un bonus antes de que se cierre el aro.",
          )
        : t(
            "Clear! Get ready for the next wave.",
            "¡Despejado! Prepárate para la siguiente oleada.",
          );
    if (p.impact.remaining)
      return !p.dodged
        ? t("Move out of the red circle!", "¡Sal del círculo rojo!")
        : t(
            "Dodge or pulse just before impact.",
            "Esquiva o usa Pulso justo antes del impacto.",
          );
    if (guide && !p.moved)
      return input.method === "pad"
        ? t(
            "Steer with the stick. Fire is automatic.",
            "Mueve la palanca. Tu nave dispara sola.",
          )
        : t(
            "Drag or use arrows. Your ship fires automatically.",
            "Arrastra o usa flechas. Tu nave dispara sola.",
          );
    if (guide && !p.usedPulse)
      return t(
        "Pulse breaks nearby rocks and shields you.",
        "Pulso rompe rocas cercanas y te protege.",
      );
    if (guide && !p.collected)
      return t(
        "Collect diamonds for rapid fire and a faster recharge.",
        "Recoge diamantes para acelerar el disparo y la recarga.",
      );
    if (p.rapid)
      return t("Rapid fire", "Ráfaga") + " · " + Math.ceil(p.rapid) + " s";
    if (p.rocks.some((r) => r.hp === 2))
      return t(
        "Amber cores take two hits. Pulse cracks them at once.",
        "Las rocas ámbar resisten un golpe. Pulso las rompe.",
      );
    return t(
      "Keep moving and chain hits to reach ×5.",
      "Muévete y encadena aciertos hasta ×5.",
    );
  }
  function refresh() {
    if (guide && p.moved && p.usedPulse && p.collected && p.dodged) trained();
    skip.hidden = !guide;
    set(score, String(p.score).padStart(5, "0"));
    set(record, t("Best ", "Récord ") + Math.max(ctx.saved.best || 0, p.score));
    set(wave, t("Wave ", "Oleada ") + p.wave);
    set(health, "♥".repeat(p.shield) + "♡".repeat(3 - p.shield));
    health.setAttribute("aria-label", t("Hull ", "Vida ") + p.shield + "/3");
    const percent = 100 * p.cleared;
    progress.style.width = Math.max(0, percent) + "%";
    set(zone, p.zone);
    set(combo, p.combo > 1 ? "×" + p.combo : "");
    set(tip, hint());
    tip.classList.toggle("warn", !!p.impact.remaining);
    boost.classList.toggle("charging", !!p.pulse);
    boost.style.setProperty(
      "--energy",
      Math.floor(100 * (1 - p.pulse / rules.pulse)) + "%",
    );
    set(action, !p.active ? t("Launch", "Iniciar") : t("Pulse", "Pulso"));
    set(
      detail,
      p.pulse
        ? (Math.ceil(p.pulse * 10) / 10).toFixed(1) + " s"
        : input.method === "pad"
          ? "A"
          : input.method === "touch"
            ? t("Ready", "Listo")
            : t("Space", "Espacio"),
    );
  }
  function draw() {
    if (!(scale > 0)) return;
    if (cached !== p.sector) {
      const bg = back.getContext("2d")!;
      bg.setTransform(back.width / W, 0, 0, back.height / H, 0, 0);
      sky(bg, p.sector);
      cached = p.sector;
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#050b18";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.globalAlpha = 0.33;
    c.drawImage(
      back,
      0,
      back.height * 0.55,
      back.width,
      back.height * 0.45,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    c.globalAlpha = 1;
    c.setTransform(
      scale * density,
      0,
      0,
      scale * density,
      ox * density,
      oy * density,
    );
    c.save();
    c.beginPath();
    c.roundRect(0, 0, W, H, 12);
    c.clip();
    c.drawImage(back, 0, 0, W, H);
    p.paint(c);
    c.restore();
    c.beginPath();
    c.roundRect(0, 0, W, H, 12);
    c.strokeStyle = "#80c7f783";
    c.lineWidth = 1;
    c.stroke();
  }
  type Page = "home" | "guide" | "confirm";
  let page: Page = "home",
    pending = false;
  function begin() {
    if (!playing) {
      playing = true;
      ctx.round?.("play");
    }
  }
  function go() {
    dialog.close();
    input.reset();
    p.key("ok");
    begin();
    boost.focus({ preventScroll: true });
  }
  function menu(next: Page = "home") {
    page = next;
    playing = false;
    freeze();
    ctx.round?.("pause");
    const best = Math.max(ctx.saved.rushWave || 1, p.wave);
    const options: [string, () => void][] = [];
    let title = "Asteroid Rush",
      body =
        t("Best wave ", "Mejor oleada ") +
        best +
        " · " +
        t("Best ", "Récord ") +
        (ctx.saved.best || 0);
    if (next === "home") {
      if (p.active)
        options.push([
          t("Continue", "Continuar") + " · " + t("Wave ", "Oleada ") + p.wave,
          go,
        ]);
      if (ctx.variant) {
        title = ctx.variant === "daily" ? "ATS Daily" : t("Challenge", "Reto");
        if (!p.active) options.push([t("Start challenge", "Jugar reto"), go]);
        options.push(
          [t("How to play", "Cómo jugar"), () => menu("guide")],
          [t("Leave challenge", "Salir del reto"), () => menu("confirm")],
        );
      } else
        options.push(
          [
            p.active
              ? t("New flight", "Nueva partida")
              : t("Launch", "Iniciar"),
            () => (p.active ? menu("confirm") : go()),
          ],
          [t("How to play", "Cómo jugar"), () => menu("guide")],
          [t("Back to Arcade", "Volver al catálogo"), () => ctx.quit?.()],
        );
      if (ctx.rate) options.push([rateLabel(t), ctx.rate]);
    } else if (next === "guide") {
      title = t("How to play", "Cómo jugar");
      body = t(
        "Drag, steer with arrows or use the stick. Your ship aims and fires. Collect diamonds for rapid fire. Escape the red circle. For +250, stay inside and activate Pulse just before impact with Space, gamepad A or the Pulse button.",
        "Arrastra, usa las flechas o la palanca. La nave apunta y dispara. Recoge diamantes para disparar más rápido. Sal del círculo rojo. Para ganar 250 puntos, quédate dentro y activa Pulso justo antes del impacto con Espacio, A del mando o el botón Pulso.",
      );
      options.push(
        [
          t("Play with tips", "Jugar con pistas"),
          () => {
            guide = true;
            p.moved = p.dodged = p.usedPulse = false;
            go();
          },
        ],
        [t("Back", "Volver"), () => menu()],
      );
    } else {
      if (ctx.variant) {
        title = t("Leave challenge?", "¿Salir del reto?");
        body = t(
          "This attempt will end. Your regular flight is saved separately.",
          "Este intento terminará. Tu partida normal se guarda por separado.",
        );
        options.push(
          [t("Stay", "Quedarme"), () => menu()],
          [
            t("Leave challenge", "Salir del reto"),
            () => {
              showMenu = true;
              ctx.openGameMenu?.();
            },
          ],
        );
      } else {
        title = t("Replace this flight?", "¿Reemplazar partida?");
        body = t(
          "You will lose this flight. Your records are safe.",
          "Perderás esta partida. Conservarás tus récords.",
        );
        options.push(
          [t("Keep flight", "Conservar partida"), () => menu()],
          [
            t("New flight", "Nueva partida"),
            () => {
              clear();
              ctx.round?.("reset");
              p = fresh();
              lastSave = 0;
              go();
            },
          ],
        );
      }
    }
    dialog.innerHTML = `<h2 id="ar-heading">${title}</h2><p>${body}</p>`;
    for (const [label, click] of options) {
      const b = document.createElement("button");
      set(b, label);
      b.onclick = click;
      dialog.append(b);
    }
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("button")!.focus();
  }
  function backMenu() {
    if (page !== "home") menu();
    else if (p.active) go();
    else ctx.quit?.();
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    backMenu();
  };
  function navigate(dir: number) {
    const choices = Array.from(dialog.querySelectorAll("button"));
    const n = choices.indexOf(document.activeElement as HTMLButtonElement);
    choices[(n + dir + choices.length) % choices.length].focus();
  }
  dialog.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      backMenu();
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      navigate(e.key === "ArrowUp" ? -1 : 1);
    }
  };
  const panel: NonNullable<Game["panel"]> = (box, kind, resume) => {
    if (box.querySelector("#ar-home")) return;
    const restart = box.querySelector<HTMLButtonElement>("#restart")!;
    const home = document.createElement("button");
    home.id = "ar-home";
    home.className = box.querySelector("#exit")!.className;
    set(home, t("Game menu", "Menú del juego"));
    if (kind === "paused") restart.before(home);
    else restart.after(home);
    home.onclick = () => {
      if (kind === "paused") {
        pending = true;
        resume();
      } else {
        showMenu = true;
        ctx.openGameMenu?.();
      }
    };
    if (kind === "paused" && p.active) {
      const restartNow = restart.onclick!;
      let armed = false;
      restart.onclick = (e) => {
        if (armed) restartNow.call(restart, e);
        else {
          armed = true;
          set(restart, t("Confirm restart", "Confirmar reinicio"));
        }
      };
    }
  };
  return {
    start() {
      refresh();
      draw();
      if (showMenu || saved) {
        showMenu = false;
        menu();
      } else ctx.round?.("pause");
    },
    update(dt) {
      if (dialog.open) {
        if (input.tap("up")) navigate(-1);
        if (input.tap("down")) navigate(1);
        if (input.tap("boost"))
          dialog.querySelector<HTMLButtonElement>(":focus")?.click();
        return;
      }
      if (p.over) {
        p.step(dt, 0, 0);
        if (!finished && (finishDelay -= dt) <= 0) {
          finished = true;
          ctx.finish(
            p.score,
            (p.cause === "rock"
              ? t("Rock collision", "Choque con asteroide")
              : t("Caught in the blast", "Impacto en zona roja")) +
              " · " +
              t("Wave ", "Oleada ") +
              p.wave +
              " · " +
              t("Counters ", "Rebotes ") +
              p.returns,
          );
        }
        return;
      }
      const held = (k: string) => +(input.tap(k) || input.down(k));
      const h = held("right") - held("left"),
        v =
          Math.max(held("down"), held("brake")) -
          Math.max(held("up"), held("gas"));
      if (input.tap("boost")) p.key("boost");
      if (input.tap("ok") || h || v) p.key("ok");
      if (p.active) {
        begin();
        p.time += dt;
        p.step(dt, h, v);
        if (p.over) clear();
        else if (p.time - lastSave >= 3) persist();
        if (!ctx.variant && p.wave > (ctx.saved.rushWave || 1))
          ctx.save({ rushWave: p.wave });
      }
      refresh();
    },
    pause() {
      freeze();
      adaptLegacyPause(hud, panel);
    },
    resume() {
      if (pending) {
        pending = false;
        menu();
      } else input.reset();
    },
    back() {
      if (!dialog.open) return false;
      backMenu();
      return true;
    },
    suspend() {
      return dialog.open || p.over;
    },
    destroy() {
      persist();
      observer.disconnect();
      scope.abort();
      dialog.close();
      root.remove();
      back.width = 0;
    },
    resize,
    draw,
    panel,
    replay: () => ({ seed: p.seed, level: 1 }),
    snapshot: () => ({
      score: p.score,
      time: p.time,
      active: p.active && !dialog.open,
      over: p.over,
      menu: dialog.open,
      area: [ox, oy, scale],
      ...p.snapshot(),
    }),
  };
}
