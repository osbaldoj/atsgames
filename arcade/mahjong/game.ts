import { rateButton } from "../kit/rate";
import type { GameContext, Game } from "../kit/core";
import {
  Board,
  daily,
  timeBudget,
  type Pair,
  type Mode,
  type Save,
} from "./sim";
import { gardens } from "./layouts";
import { icons, landscape } from "./art";

const time = (s: number) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const modes: Mode[] = ["relax", "timed", "daily"];
const validIndex = (n: number, len: number) =>
  Number.isInteger(n) && n >= 0 && n < len ? n : 0;

const themes = [
  ["Jade", "Jade"],
  ["Amber", "Ámbar"],
  ["Moonlight", "Luna"],
] as const;
export async function create(ctx: GameContext): Promise<Game> {
  const { t, saved, hud, input, audio } = ctx;
  const external = ctx.variant === "daily";
  const keyOf = (mode: Mode) =>
    "ats.mahjong.1." + (external ? "ats-daily" : mode);
  let today = external
    ? { seed: ctx.seed, layout: (ctx.seed >>> 0) % gardens.length }
    : daily(Date.now());
  let mode: Mode = external
    ? "daily"
    : modes[validIndex(saved.mjMode, modes.length)];
  let theme = validIndex(saved.mjTheme, themes.length);
  let board: Board,
    selected = -1,
    cursor = -1,
    hint: Pair | undefined;
  let stopped = false,
    paused = false,
    modified = false,
    showKeys = false,
    dirty = true;
  const dailyTitle = t("Daily", "Diario");
  const modeNames = [
    t("Relaxed", "Relajado"),
    t("Timed", "Con reloj"),
    dailyTitle,
  ];
  const q = <T extends HTMLElement = HTMLElement>(sel: string) =>
    hud.querySelector<T>(sel)!;

  const option = (id: number, name: string) =>
    `<option value="${id}">${name}</option>`;
  const abort = new AbortController();
  hud.innerHTML = `<section class="mj" data-theme="${theme}">${landscape}
 <div class="mj-head"><div><small></small><b></b></div><strong></strong></div>
 <div class="mj-arena"><div class="mj-board" role="group" aria-label="${t("Tiles", "Fichas")}"></div></div>
 <div class="mj-foot"><output role="status"></output>
 <div class="mj-actions">
 <button data-op="undo">↶ ${t("Undo", "Deshacer")}</button>
 <button data-op="hint">✧ ${t("Hint", "Pista")}</button>
 <button data-op="mix">⤨ ${t("Shuffle", "Mezclar")}</button>
 <button data-op="menu">${t("Garden", "Jardín")} ☰</button></div></div>
 <div class="mj-overlay" hidden><section role="dialog" aria-modal="true" aria-label="${t("Tea garden", "Jardín de té")}">
 <h2>${t("Tea garden", "Jardín de té")}</h2>
 <p>${t("Match identical tiles with nothing above and either side open. A hint costs 25 points, a shuffle 50. The daily board changes at midnight UTC.", "Une fichas idénticas sin otra encima y con un lado libre. Una pista cuesta 25 puntos y mezclar, 50. El reto cambia a medianoche UTC.")}</p>
 <label>${t("Mode", "Modo")}<select data-choice="mode" ${external ? "disabled" : ""}>${modeNames.map((s, i) => option(i, s)).join("")}</select></label>
 <label>${t("Layout", "Diseño")}<select data-choice="layout">${gardens.map((g, i) => option(i, `${i + 1} · ${t(g.en, g.es)} (${g.slots.length})`)).join("")}</select></label>
 <label>${t("Theme", "Tema")}<select data-choice="theme">${themes.map(([en, es], i) => option(i, t(en, es))).join("")}</select></label>
 <small class="mj-best"></small>
 ${rateButton(t)}
 <div class="mj-confirm"><button data-op="close">${t("Back", "Volver")}</button><button data-op="apply"></button></div></section></div></section>`;
  const root = q(".mj"),
    arena = q(".mj-arena"),
    grid = q(".mj-board"),
    status = q("output"),
    overlay = q(".mj-overlay");
  const select = (s: string) =>
    q<HTMLSelectElement>('[data-choice="' + s + '"]');
  const op = (s: string) => q<HTMLButtonElement>('[data-op="' + s + '"]');
  const modeChoice = select("mode"),
    layoutChoice = select("layout"),
    themeChoice = select("theme");
  const scoreKey = (m: Mode, l: number) => "mjBest_" + m + "_" + l;
  const savedGame = (m: Mode) => {
    try {
      const state: Save = JSON.parse(localStorage.getItem(keyOf(m)) || "null");
      if (
        state &&
        Number.isSafeInteger(state.seed) &&
        Number.isSafeInteger(state.layout) &&
        gardens[state.layout] &&
        (m !== "daily" ||
          (state.seed === today.seed && state.layout === today.layout))
      ) {
        const b = new Board(state.layout, state.seed, icons.length);
        if (b.restore(state, icons.length)) return b;
      }
    } catch {}
  };
  function persist() {
    if (stopped) return;
    let remaining = 0;
    try {
      localStorage.setItem(keyOf(mode), JSON.stringify(board.state));
      const n = board.remaining;
      if (n < board.garden.slots.length) remaining = n;
    } catch {}
    // The shelf must never advertise a fresh board or a failed storage write.
    if (!external && saved.mjRemaining !== remaining)
      ctx.save({ mjRemaining: remaining });
  }
  function score() {
    return board.score + (mode === "timed" ? Math.floor(left()) * 5 : 0);
  }
  function left() {
    return Math.max(
      0,
      timeBudget(board.garden.slots.length) - board.state.elapsed,
    );
  }
  let lastClock = -1;
  function clock() {
    const n = Math.ceil(left());
    if (lastClock === n) return;
    lastClock = n;
    q(".mj-head strong").textContent = mode === "timed" ? time(n) : "";
    q(".mj-head strong").classList.toggle("mj-low", n <= 15);
  }
  function resize() {
    const { width, height } = board.garden;
    const w = Math.min(
      94,
      (arena.clientWidth - 12) / (width + 0.24),
      (arena.clientHeight - 12) / (height * 1.16 + 0.4),
    );
    grid.style.setProperty("--u", Math.max(w, 1) + "px");
    grid.style.width = width * w + "px";
    grid.style.height = height * 1.16 * w + "px";
  }
  function start(m: Mode, l: number, resume: boolean, seed: number) {
    mode = m;
    board =
      (resume && savedGame(m)) ||
      new Board(
        m === "daily" ? today.layout : l,
        m === "daily" ? today.seed : seed,
        icons.length,
      );
    if (!external)
      ctx.save({ mjMode: modes.indexOf(mode), mjLayout: board.state.layout });
    selected = cursor = -1;
    hint = undefined;
    showKeys = false;
    lastClock = -1;
    modified = true;
    dirty = true;
    clock();
    resize();
    render();
    persist();
  }
  function render(note = "") {
    const { garden: g, state: s } = board;
    const options = board.available;
    if (!options.includes(cursor)) cursor = options[0] ?? -1;
    q(".mj-head small").textContent =
      modeNames[modes.indexOf(mode)] +
      " · " +
      board.remaining / 2 +
      " " +
      t("pairs", "pares");
    q(".mj-head b").textContent = t(g.en, g.es);
    op("undo").disabled = !board.canUndo;
    const stuck = !board.find();
    op("hint").disabled = stuck;
    op("mix").classList.toggle("mj-hot", stuck);
    status.textContent = stuck
      ? t("No pairs · Shuffle or undo", "Sin parejas · Mezcla o deshaz")
      : note ||
        t(
          "Match identical tiles with a free side",
          "Une fichas iguales con un lado libre",
        );
    if (!dirty) {
      for (const button of grid.querySelectorAll<HTMLButtonElement>(
        "[data-tile]",
      )) {
        const id = Number(button.dataset.tile);
        button.classList.toggle("mj-picked", selected === id);
        button.classList.toggle("mj-cursor", showKeys && cursor === id);
        button.classList.toggle("mj-hint", Boolean(hint?.includes(id)));
        button.setAttribute("aria-pressed", String(selected === id));
        button.tabIndex = cursor === id ? 0 : -1;
      }
    } else {
      grid.innerHTML = g.slots
        .map(({ z }, i) => {
          const f = s.tiles[i];
          if (f < 0 || s.tiles[g.slots[i].above] >= 0) return "";
          const enabled = options.includes(i),
            name = icons[f].name(t);
          const classes = [
            "mj-face",
            !enabled ? "mj-locked" : "",
            selected === i ? "mj-picked" : "",
            hint?.includes(i) ? "mj-hint" : "",
            showKeys && cursor === i ? "mj-cursor" : "",
          ];
          return `<button data-tile="${i}" class="${classes.join(" ")}" tabindex="${cursor === i ? 0 : -1}" aria-pressed="${selected === i}" aria-disabled="${!enabled}" aria-label="${name} · ${t("layer", "nivel")} ${z + 1} · ${enabled ? t("open", "libre") : t("blocked", "bloqueada")}">${icons[f].art}${z ? `<i class="mj-stack" aria-hidden="true">${"•".repeat(z + 1)}</i>` : ""}</button>`;
        })
        .join("");
      for (const tile of grid.querySelectorAll<HTMLButtonElement>(
        "[data-tile]",
      )) {
        const { x, y, z } = g.slots[Number(tile.dataset.tile)];
        tile.style.setProperty("--col", String(x - z * 0.075));
        tile.style.setProperty("--row", String(y * 1.16 - z * 0.14));
        tile.style.zIndex = String(z * 10 + y);
      }
    }
    dirty = false;
    if (showKeys)
      q('[data-tile="' + cursor + '"]')?.focus({ preventScroll: true });
  }
  function finish(win: boolean) {
    stopped = true;
    try {
      localStorage.removeItem(keyOf(mode));
    } catch {}
    if (!external) ctx.save({ mjRemaining: 0 });
    const { layout, elapsed } = board.state,
      record = scoreKey(mode, layout);
    const pts = win ? score() : 0;
    if (win) {
      ctx.save({
        [record]: Math.max(saved[record] || 0, pts),
        mjWon: (saved.mjWon || 0) + 1,
        ...(mode === "daily" ? { mjDaily: today.seed } : {}),
      });
      for (const [i, f] of [440, 554, 659, 880].entries())
        audio.tone(f, f, 0.4, 0.13, "sine", i * 0.06);
    }
    ctx.finish(
      pts,
      t(board.garden.en, board.garden.es) +
        " · " +
        (win ? time(elapsed) : t("Time up", "Se acabó el tiempo")),
      win,
    );
  }
  function chime(f: number) {
    audio.tone(f, f * 0.998, 0.17, 0.125, "triangle");
    audio.tone(f * 2, f * 2, 0.095, 0.04, "sine", 0.016);
  }
  function sparkle(pair: Pair) {
    if (ctx.reducedMotion) return;
    for (const i of pair) {
      const tile = q('[data-tile="' + i + '"]');
      if (!tile) continue;
      const star = tile.cloneNode(true) as HTMLElement;
      star.removeAttribute("data-tile");
      star.className = "mj-face mj-spark";
      star.setAttribute("aria-hidden", "true");
      star.tabIndex = -1;
      root.append(star);
      const rect = tile.getBoundingClientRect();
      Object.assign(star.style, {
        position: "fixed",
        top: rect.top + "px",
        left: rect.left + "px",
        width: rect.width + "px",
        height: rect.height + "px",
        zIndex: "100",
      });
      star.addEventListener("animationend", () => star.remove(), {
        once: true,
      });
    }
  }
  function choose(i: number) {
    if (!board.canSelect(i)) {
      status.textContent = t(
        "Blocked · clear a side or the top first",
        "Bloqueada · libera un lado o la parte superior",
      );
      audio.tone(196, 112, 0.12, 0.08);
      return;
    }
    cursor = i;
    if (!hint?.includes(i)) hint = undefined;
    if (selected === i) {
      selected = -1;
      render();
      return;
    }
    if (selected >= 0 && board.take(selected, i)) {
      sparkle([selected, i]);
      selected = -1;
      hint = undefined;
      dirty = true;
      chime(523);
      audio.tone(784, 784, 0.22, 0.1, "sine", 0.09);
      if (!board.remaining) {
        finish(true);
        return;
      }
      persist();
      render("✦ " + board.score + " " + t("points", "puntos"));
      return;
    }
    selected = i;
    chime(392);
    render(
      icons[board.state.tiles[i]].name(t) +
        " · " +
        t("Find its twin", "Busca su pareja"),
    );
  }
  function options() {
    const m = modes[+modeChoice.value];
    if (m === "daily") layoutChoice.value = String(today.layout);
    layoutChoice.disabled = m === "daily";
    const l = +layoutChoice.value;
    const record = saved[scoreKey(m, l)];
    const level =
      l < 10
        ? t("Easy", "Fácil")
        : l < 20
          ? t("Medium", "Media")
          : t("Hard", "Difícil");
    q(".mj-best").textContent =
      level +
      " · " +
      t("Best", "Récord") +
      " " +
      (record || "—") +
      (m === "daily" && saved.mjDaily === today.seed ? " ✓" : "");
    const target = m !== mode ? savedGame(m) : undefined;
    op("apply").textContent =
      target?.state.layout === l
        ? t("Resume", "Continuar")
        : t("New deal", "Nuevo reparto");
  }
  function action(a: string) {
    if (a === "menu") {
      if (!external) today = daily(Date.now());
      modeChoice.value = String(modes.indexOf(mode));
      layoutChoice.value = String(board.state.layout);
      themeChoice.value = String(theme);
      options();
      overlay.hidden = false;
      grid.inert = true;
      q(".mj-foot").inert = true;
      op("close").focus();
      return;
    }
    if (a === "close" || a === "apply") {
      overlay.hidden = true;
      grid.inert = false;
      q(".mj-foot").inert = false;
      op("menu").focus();
      if (a === "apply") {
        const m = modes[+modeChoice.value],
          l = +layoutChoice.value;
        start(
          m,
          l,
          m !== mode && savedGame(m)?.state.layout === l,
          (board.state.seed + 1) >>> 0,
        );
      }
      return;
    }
    if (!overlay.hidden) return;
    selected = -1;
    if (a !== "hint") hint = undefined;
    if (a === "undo") {
      if (!board.canUndo) return;
      board.undo();
      dirty = true;
    }
    if (a === "hint") {
      hint = hint ?? board.hint();
      if (!hint) return;
    }
    if (a === "mix") {
      board.mix();
      dirty = true;
    }
    chime(a === "undo" ? 294 : 659);
    persist();
    render(
      a === "mix"
        ? t("Shuffled · −50", "Mezcla · −50")
        : a === "hint"
          ? t("Hint · −25", "Pista · −25")
          : "",
    );
  }
  const events = { signal: abort.signal };
  // The Arcade input manager consumes arrows and Enter. Let native pickers
  // and toolbar controls receive their normal keys before that listener.
  window.addEventListener(
    "keydown",
    (e) => {
      if (paused || stopped) return;
      if (e.target instanceof HTMLSelectElement) {
        e.stopImmediatePropagation();
        return;
      }
      if (!overlay.hidden && e.code === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        action("close");
        return;
      }
      if (
        e.target instanceof HTMLButtonElement &&
        !e.target.dataset.tile &&
        ["Space", "Enter"].includes(e.code)
      )
        e.stopImmediatePropagation();
    },
    { ...events, capture: true },
  );
  window.addEventListener("pagehide", persist, events);
  root.addEventListener(
    "click",
    (e) => {
      if (stopped || paused) return;
      const button = (e.target as Element).closest("button");
      if (!button) return;
      showKeys = false;
      if (button.dataset.op) action(button.dataset.op);
      else if (overlay.hidden && button.dataset.tile)
        choose(+button.dataset.tile);
    },
    events,
  );
  root.addEventListener(
    "change",
    (e) => {
      if (e.target === themeChoice) {
        theme = +themeChoice.value;
        root.dataset.theme = String(theme);
        ctx.save({ mjTheme: theme });
      }
      if (e.target === modeChoice) {
        const m = modes[+modeChoice.value];
        layoutChoice.value = String(
          (m === mode ? board : savedGame(m))?.state.layout ?? 0,
        );
      }
      options();
    },
    events,
  );
  function move(dx: number, dy: number) {
    const slots = board.garden.slots,
      start = slots[cursor];
    let lowest = Infinity,
      best = cursor;
    for (const i of board.available) {
      const { x, y } = slots[i],
        ax = x - start.x,
        ay = y - start.y,
        forward = dx * ax + dy * ay,
        side = Math.abs(dx * ay - dy * ax);
      if (forward > 0 && forward + side * 3 < lowest) {
        best = i;
        lowest = forward + side * 3;
      }
    }
    cursor = best;
    showKeys = true;
    render();
  }
  return {
    start() {
      start(
        mode,
        validIndex(saved.mjLayout, gardens.length),
        !ctx.restart,
        ctx.seed,
      );
    },
    pause() {
      paused = true;
      persist();
    },
    resume() {
      paused = false;
    },
    resize() {
      if (board) resize();
    },
    draw() {},
    update(dt) {
      if (stopped || paused) return;
      if (!overlay.hidden) {
        if (input.tap("ok") || input.tap("boost")) {
          const current = document.activeElement;
          if (current instanceof HTMLButtonElement && current.dataset.op)
            action(current.dataset.op);
        }
        return;
      }
      board.state.elapsed += dt;
      if (mode === "timed") {
        clock();
        if (left() <= 0) {
          finish(false);
          return;
        }
      }
      if (input.tap("left")) move(-1, 0);
      if (input.tap("right")) move(1, 0);
      if (input.tap("up") || input.tap("gas")) move(0, -1);
      if (input.tap("down") || input.tap("brake")) move(0, 1);
      if (input.tap("secondary")) action("hint");
      if (input.tap("use")) action("undo");
      if (input.tap("ok") || input.tap("boost")) {
        const button = document.activeElement;
        if (button instanceof HTMLButtonElement && button.dataset.op)
          action(button.dataset.op);
        else {
          showKeys = true;
          choose(cursor);
        }
      }
    },
    snapshot() {
      return {
        layout: board.state.layout,
        mode,
        remaining: board.remaining,
        score: board.score,
        elapsed: board.state.elapsed,
        selected,
      };
    },
    destroy() {
      if (modified) persist();
      abort.abort();
      root.remove();
    },
  };
}
