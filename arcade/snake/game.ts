import { rateButton } from "../kit/rate";
import type { Game, GameContext } from "../kit/core";
import { adaptLegacyPause, clearChallengeRoute } from "../kit/pause";
import { Play, modes, directions, recordKey, type Cause } from "./rules";
import { backdrop, draw, boardSide, portrait, skins } from "./art";
import { menuHTML, modeTitle, help, icon, type Page } from "./menu";
import {
  keep,
  recover,
  clearRun,
  read,
  rankingKey,
  Scores,
  type Table,
} from "./storage";
const actions = [...directions, "secondary", "boost", "ok"];
export { Play } from "./rules";

// A pre-upgrade catalog can still point to the former shared stylesheet.
async function ensureStyle(id: string) {
  const link = document.querySelector<HTMLLinkElement>("#game-css");
  if (!link || !link.href.includes("/quick-")) return;
  const index = await (await fetch("/games/bin/entries.json")).json();
  const current = index[id + ".css"];
  if (
    !link.isConnected ||
    typeof current !== "string" ||
    !current.startsWith("/games/bin/")
  )
    return;
  await new Promise<void>((ok, fail) => {
    link.onload = () => ok();
    link.onerror = () => fail(Error("Snake CSS"));
    link.href = current;
  });
}
export async function create(ctx: GameContext): Promise<Game> {
  await ensureStyle(ctx.listing?.id ?? "snake");
  const { t, hud, canvas, input, audio, saved: s } = ctx;
  const scope = new AbortController(),
    opts = { signal: scope.signal };
  const locked = !!ctx.variant;
  const scores = new Scores();
  let page: Page = "home",
    mode = locked || !modes[s.mode] ? 0 : s.mode,
    g = new Play(ctx.seed, mode),
    eligible = "";
  let clock = 0,
    eat = -1,
    impact = 0,
    delay = 0,
    rankMode = mode,
    table: Table | undefined,
    loading = false,
    query = 0;
  const root = document.createElement("section");
  root.className = "quick-play snRoot";
  hud.append(root);
  const names = [
    t("Right", "Derecha"),
    t("Down", "Abajo"),
    t("Left", "Izquierda"),
    t("Up", "Arriba"),
  ];
  root.innerHTML = `<div class="snScore"><strong>00000</strong><small></small></div>
 <section class="snField"><div class="snStatus"><b></b><span></span></div><div class="well"></div></section>
 <section class="snControl"><div class="snBrand"><span></span><h1>SNAKE</h1></div>
 <p id="snHint"></p>
 <div class="snHome"><button class="snGo" data-go="play">${icon("play")}<span></span></button>
 <div class="snActions"><button data-go="modes">${icon("modes")}${t("Modes", "Modos")}</button><button data-go="skins">${icon("skins")}${t("Skins", "Aspectos")}</button><button data-go="ranking">${icon("ranking")}${t("Ranking", "Ranking")}</button></div>
 <div class="snLinks">${rateButton(t)}<button data-go="exit" class="snExit">${icon("exit")}${t("Arcade", "Catálogo")}</button></div></div>
 <div class="snPad">${directions.map((d, i) => `<button aria-label="${names[i]}" data-act="${d}">${icon(d as "left")}</button>`).join("")}<span>✦</span></div></section>
 <div class="snShade" hidden><section class="snSheet" role="dialog" aria-modal="true" aria-labelledby="snHeading"></section></div>
 <div class="snToast" role="status"></div>`;
  const q = (sel: string) => root.querySelector<HTMLElement>(sel)!;
  const well = q(".well"),
    shade = q(".snShade"),
    sheet = q(".snSheet"),
    hint = q("#snHint"),
    go = q("[data-go=play] span"),
    brand = q(".snBrand span"),
    toast = q(".snToast");
  const score = q("strong"),
    best = q(".snScore small"),
    title = q(".snStatus b"),
    info = q(".snStatus span");
  const pen = canvas.getContext("2d")!,
    buffer = document.createElement("canvas"),
    bg = buffer.getContext("2d")!;
  let density = 1,
    bounds = { x: 0, y: 0, n: 0 },
    needSize = true,
    notice = 0;
  const skin = () =>
    skins.find((v) => v.key === s.skin && v.need <= (s.apples || 0)) ??
    skins[0];
  // v1 used a shared high score. Keep it as a labeled historical record.
  if (s.legacyBest === undefined) ctx.save({ legacyBest: s.best || 0 });
  sheet.addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Tab") return;
      const buttons = sheet.querySelectorAll<HTMLButtonElement>(
        "button:not(:disabled)",
      );
      const first = buttons[0],
        last = buttons[buttons.length - 1];
      if (document.activeElement === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    },
    opts,
  );
  const sound = (n = 490) => audio.tone(n, n * 1.32, 0.07, 0.07, "triangle");
  const say = (text: string) => {
    toast.textContent = text;
    notice = 1.65;
    toast.hidden = false;
  };
  const set = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };
  function resize(d = density) {
    density = d;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const r = well.getBoundingClientRect(),
      n = Math.min(r.width, r.height) * 0.943;
    if (!w || !h || n <= 0) return;
    bounds = {
      x: r.left + (r.width - n) / 2,
      y: r.top + (r.height - n) / 2,
      n,
    };
    canvas.width = buffer.width = Math.round(w * d);
    canvas.height = buffer.height = Math.round(h * d);
    bg.setTransform(d, 0, 0, d, 0, 0);
    backdrop(bg, w, h, bounds, g);
    needSize = false;
  }
  const observer = new ResizeObserver(() => (needSize = true));
  observer.observe(well);
  function refresh() {
    set(score, String(g.score).padStart(5, "0"));
    set(
      best,
      t("Best ", "Récord ") + Math.max(g.score, s[recordKey(mode)] || 0),
    );
    set(title, modeTitle(mode, t));
    const fruit = g.body.length - 5;
    set(
      info,
      mode === 3
        ? Math.max(0, Math.ceil(60 - g.time)) + " s"
        : g.board.fruit.length
          ? fruit + " / " + g.board.fruit.length + " " + t("apples", "manzanas")
          : t("Length ", "Longitud ") + g.body.length,
    );
    set(go, g.active ? t("Continue", "Continuar") : t("Play", "Jugar"));
    set(
      hint,
      page === "playing" && !g.active
        ? t("Swipe or tap an arrow", "Desliza o toca una flecha")
        : help(g, t),
    );
  }
  function show(next: Page) {
    input.reset();
    page = next;
    const modal = !["home", "playing"].includes(page);
    shade.hidden = !modal;
    root.dataset.page = page;
    q(".snControl").inert = modal;
    if (!modal) {
      sheet.replaceChildren();
      query++;
      brand.innerHTML = portrait(skin());
      refresh();
      needSize = true;
    } else renderMenu();
  }
  function renderMenu(focus?: string) {
    if (shade.hidden) return;
    const y = focus ? sheet.scrollTop : 0;
    sheet.innerHTML = menuHTML(
      page,
      page === "ranking" ? rankMode : mode,
      t,
      s,
      scores,
      table,
      loading,
    );
    (
      sheet.querySelector<HTMLElement>(`[data-go="${focus ?? "back"}"]`) ??
      sheet.querySelector("button")
    )?.focus({ preventScroll: true });
    sheet.scrollTop = y;
  }
  function loadRanking(focus?: string) {
    const id = ++query;
    table = undefined;
    loading = scores.enabled;
    renderMenu(focus);
    if (loading)
      void scores
        .sync(rankMode)
        .catch(() => undefined)
        .then((result) => {
          if (query !== id || page !== "ranking" || scope.signal.aborted)
            return;
          table = result;
          loading = false;
          renderMenu((document.activeElement as HTMLElement)?.dataset.go);
        });
  }
  function prepare(n: number, fresh = false) {
    mode = n;
    const prev = locked || fresh ? undefined : recover(n);
    g = prev?.game ?? new Play(ctx.seed, mode);
    g.locked = locked;
    eligible = prev?.eligible === scores.grant ? scores.grant : "";
    impact = 0;
    eat = -1;
    delay = 0;
    toast.hidden = true;
    if (!locked) {
      ctx.save({ mode });
      if (fresh) clearRun(mode);
    }
    show("home");
  }
  function persist() {
    if (!locked && g.active && !keep(g, eligible))
      say(t("Storage unavailable", "No se pudo guardar"));
  }
  function home() {
    persist();
    delay = 0;
    show("home");
    q("[data-go=play]").focus({ preventScroll: true });
  }
  function action(a: string) {
    if (g.over || !["home", "playing"].includes(page)) return;
    if (a === "secondary" && !locked && !g.active) {
      prepare((mode + 1) % modes.length);
      sound();
      return;
    }
    if (a === "secondary") return;
    const was = g.active;
    if (was && page === "home") {
      delay = 0.8;
      g.queue.length = 0;
    }
    if (!was || directions.includes(a)) g.key(a);
    if (!g.active) return;
    if (!was) eligible = locked ? "" : scores.grant;
    if (page === "home") show("playing");
    if (directions.includes(a)) {
      const key = q("[data-act=" + a + "]");
      if (!ctx.reducedMotion)
        key.animate(
          [
            { transform: "translateY(3px)", filter: "brightness(1.25)" },
            { transform: "none" },
          ],
          { duration: 120 },
        );
    }
  }
  function choose(a: string) {
    sound();
    const [key, param] = a.split(":"),
      n = Number(param);
    if (key === "exit") return ctx.quit?.();
    if (key === "play") return action("boost");
    if (key === "back") return home();
    if (key === "mode") {
      persist();
      prepare(n);
      return;
    }
    if (key === "modes" || key === "skins") {
      show(key);
      return;
    }
    if (key === "skin" && skins[n] && (s.apples || 0) >= skins[n].need) {
      ctx.save({ skin: skins[n].key });
      renderMenu(a);
      return;
    }
    if (key === "ranking") {
      rankMode = mode;
      show("ranking");
      return loadRanking();
    }
    if (key === "enable" || key === "disable") {
      scores.enable(key === "enable");
      eligible = "";
      persist();
    }
    if (key === "prev" || key === "next")
      rankMode =
        (rankMode + modes.length + (key === "next" ? 1 : -1)) % modes.length;
    loadRanking(key);
  }
  root.onclick = (e) => {
    const button = (e.target as HTMLElement).closest("button");
    if (!button || !input.playing) return;
    if (button.dataset.go) choose(button.dataset.go);
    else if (button.dataset.act && e.detail === 0) action(button.dataset.act);
  };
  let swipe: { x: number; y: number; id: number } | undefined;
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!input.playing || !shade.hidden || swipe || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
    },
    opts,
  );
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.target === canvas) input.pointers.delete(e.pointerId);
    },
    opts,
  );
  const drag = (e: PointerEvent) => {
    if (!swipe || swipe.id !== e.pointerId || !input.playing) return;
    const x = e.clientX - swipe.x,
      y = e.clientY - swipe.y;
    if (Math.max(Math.abs(x), Math.abs(y)) < Math.max(12, 21 / ctx.sensitivity))
      return;
    action(
      Math.abs(x) > Math.abs(y)
        ? x > 0
          ? "right"
          : "left"
        : y > 0
          ? "down"
          : "up",
    );
    swipe.x = e.clientX;
    swipe.y = e.clientY;
  };
  canvas.addEventListener("pointermove", drag, opts);
  canvas.addEventListener(
    "pointerup",
    (e) => {
      drag(e);
      if (e.pointerId === swipe?.id) swipe = undefined;
    },
    opts,
  );
  canvas.addEventListener(
    "lostpointercapture",
    (e) => {
      if (e.pointerId === swipe?.id) swipe = undefined;
    },
    opts,
  );
  const online = () => (page === "ranking" ? loadRanking() : scores.retry());
  window.addEventListener("online", online, opts);
  window.addEventListener(
    "storage",
    (e) => {
      if (
        e.key === rankingKey &&
        !read<{ enabled?: boolean }>(rankingKey, {}).enabled &&
        scores.enabled
      ) {
        scores.enable(false);
        eligible = "";
        if (page === "ranking") loadRanking();
      }
    },
    opts,
  );
  function panel(p: HTMLElement, kind: "paused" | "end", resume: () => void) {
    const section = p.querySelector("section")!;
    if (section.classList.contains("snPause")) return;
    section.classList.add("snPause");
    const restart = p.querySelector<HTMLButtonElement>("#restart")!;
    const menu = document.createElement("button");
    menu.id = "snakeHome";
    menu.innerHTML = icon("home") + t("Main menu", "Menú principal");
    menu.onclick = () => {
      if (locked || kind === "end") {
        if (ctx.openGameMenu) return ctx.openGameMenu();
        clearChallengeRoute();
        restart.click();
        return;
      }
      resume();
      home();
    };
    if (kind === "paused") {
      restart.before(menu);
      section.querySelector("p")!.textContent =
        modeTitle(mode, t) + " · " + g.score + " " + t("points", "puntos");
      if (!locked && g.active && !g.over) {
        const original = restart.onclick!;
        restart.onclick = (e) => {
          if (!restart.dataset.sure) {
            restart.dataset.sure = "yes";
            restart.textContent = t(
              "Discard run and restart?",
              "¿Borrar partida y reiniciar?",
            );
            return;
          }
          original.call(restart, e);
        };
      }
    } else {
      restart.after(menu);
      restart.textContent = t("Play again", "Jugar de nuevo");
      if (!locked && g.won && mode === 5) {
        const next = document.createElement("button");
        next.textContent = t("Next · Coral Bay", "Siguiente · Bahía Coral");
        next.className = "primary";
        next.onclick = () => {
          ctx.save({ mode: 6 });
          menu.click();
        };
        restart.before(next);
      }
    }
  }
  const reason = (cause: Cause) =>
    ({
      edge: t("You hit the edge", "Chocaste con el borde"),
      rock: t("Obstacle hit", "Chocaste con un obstáculo"),
      tail: t("You bit your tail", "Mordiste tu cola"),
      time: t("Time’s up", "Tiempo agotado"),
      clear: t("Cleared!", "¡Completado!"),
      "": "",
    })[cause];
  function navigate() {
    const step =
      +(input.tap("right") || input.tap("down") || input.tap("brake")) -
      +(input.tap("left") || input.tap("up") || input.tap("gas"));
    const ok = input.tap("boost") || input.tap("ok");
    if (!step && !ok) return;
    const buttons = [
      ...root.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
    ].filter((el) => el.offsetWidth && !el.closest("[inert]"));
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const button =
      buttons[at < 0 ? 0 : (at + step + buttons.length) % buttons.length];
    if (step) button?.focus();
    if (ok) button?.click();
  }
  function update(dt: number) {
    clock += dt;
    if (notice > 0 && (notice -= dt) <= 0) toast.hidden = true;
    if (!shade.hidden || (page === "home" && input.method === "pad"))
      return navigate();
    if (g.over) {
      impact += dt;
      if (
        impact >= (ctx.reducedMotion ? 0.18 : g.won ? 1.15 : 0.6) ||
        input.tap("boost") ||
        input.tap("ok")
      ) {
        ctx.finish(
          g.score,
          modeTitle(mode, t) +
            " · " +
            reason(g.cause) +
            (g.won && g.board.fruit.length
              ? " · +" + Math.max(0, 200 - g.steps) + " bonus"
              : ""),
          g.won,
        );
      }
      return;
    }
    if (
      page === "home" &&
      root.contains(document.activeElement) &&
      document.activeElement?.matches("[data-go]") &&
      (input.tap("ok") || input.tap("boost"))
    ) {
      (document.activeElement as HTMLElement).click();
      return;
    }
    for (const a of actions) if (input.tap(a)) action(a);
    if (input.tap("gas")) action("up");
    if (input.tap("brake")) action("down");
    if (page !== "playing" || !g.active) return;
    if (delay > 0) {
      delay -= dt;
      return;
    }
    if (eat >= 0) eat += dt;
    const points = g.score,
      turn = g.dir;
    g.time += dt;
    g.step(dt);
    if (turn !== g.dir && !g.over) audio.tone(340, 260, 0.046, 0.035, "sine");
    if (g.score > points) {
      eat = 0;
      const apples = (s.apples || 0) + 1;
      ctx.save({ apples });
      const unlocked = skins.find((v) => v.need === apples);
      if (unlocked)
        say(
          t("Unlocked · ", "Desbloqueado · ") +
            t(unlocked.name[0], unlocked.name[1]),
        );
      audio.noise(0.045, 0.075, 2600);
      audio.tone(420, 680, 0.09, 0.16, "triangle");
      audio.tone(750, 1040, 0.115, 0.11, "sine", 0.07);
      persist();
    }
    if (g.over) {
      if (!locked) {
        clearRun(mode);
        if (eligible && eligible === scores.grant) scores.record(g);
      }
      if (g.won)
        [523, 659, 784, 1046].forEach((v, i) =>
          audio.tone(v, v, 0.26, 0.12, "triangle", i * 0.108),
        );
      else {
        audio.noise(0.12, 0.13, 450);
        audio.tone(330, 72, 0.32, 0.2, "triangle");
      }
    }
    refresh();
  }
  prepare(mode, !!ctx.restart || locked);
  if (locked) show("playing");
  return {
    start() {
      scores.retry();
    },
    resize,
    update,
    panel,
    draw() {
      if (needSize) resize();
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.drawImage(buffer, 0, 0);
      const k = (density * bounds.n) / boardSide;
      pen.setTransform(k, 0, 0, k, bounds.x * density, bounds.y * density);
      draw(
        pen,
        g,
        skin(),
        ctx.reducedMotion ? 0 : clock,
        ctx.reducedMotion,
        eat,
        impact,
      );
    },
    back() {
      if (shade.hidden) return false;
      home();
      return true;
    },
    suspend() {
      if (!g.over) return false;
      impact = 2;
      update(0);
      return true;
    },
    pause() {
      swipe = undefined;
      persist();
      if (!ctx.openGameMenu) adaptLegacyPause(hud, panel);
    },
    resume() {
      if (g.active && !g.over) delay = 0.65;
    },
    destroy() {
      persist();
      scope.abort();
      scores.destroy();
      observer.disconnect();
      buffer.width = 0;
      root.remove();
    },
    recordKey: () => recordKey(mode),
    canChallenge: () => mode === 0,
    replay: () => ({ seed: g.seed, level: 1 }),
    snapshot: () => ({
      ...g.snapshot(),
      page,
      area: [bounds.x, bounds.y, bounds.n / boardSide],
      skin: skin().id,
    }),
  };
}
