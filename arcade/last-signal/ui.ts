import type { Game, GameContext } from "../kit/core";
import { today } from "../kit/daily";
import type { Play } from "./game";
import {
  Journey,
  historyLimit,
  names,
  intervals,
  link,
  parseCustom,
  type Mode,
  type Custom,
} from "./session";
import { chapters, difficulties, span, total } from "./chapters";
import { signals } from "./levels";
import { generation } from "./generator";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
// Only a platform restart within this launch should reuse the mode.
// Persistent campaign and endless progress live in the player profile.
const launches = new WeakMap<
  GameContext["saved"],
  { mode: Mode; index: number; duration: number; custom: Custom }
>();
export function attach(ctx: GameContext, run: Play, game: Game) {
  const { hud, t, saved: s } = ctx;
  const root = hud.querySelector<HTMLElement>(".quick-play")!;
  root.classList.add("signal");
  root.querySelector("p")!.setAttribute("aria-live", "polite");
  const nav = el("nav"),
    sheet = el("div"),
    card = el("section"),
    body = el("div");
  sheet.className = "signal-sheet";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  root.append(nav);
  const j = (run.journey = new Journey(ctx.seed, s));
  j.save = ctx.save;
  j.badge = (id) => ctx.badge?.(id);
  j.day = ctx.dailyDay ?? today();
  if (!s.signalOpen) {
    // In 1.x a victory meant completing the whole introductory sequence.
    const cleared = s.victories ? signals.length : 0;
    j.write({ signalOpen: cleared + 1, signalCurrent: cleared });
  }
  const title = (mode: Mode) => t(...names[mode]);
  const chapter = (n: number) => t(chapters[n][0], chapters[n][1]);
  const difficulty = difficulties.map(([en, es]) => t(en, es));
  const current = () =>
    Math.max(0, Math.min(j.unlocked - 1, Math.floor(s.signalCurrent || 0)));
  function button(id: string, name: string, fn: () => void) {
    const b = el("button", name);
    b.dataset.signal = id;
    b.onkeydown = (e) => {
      if ([" ", "Enter"].includes(e.key)) e.stopPropagation();
      else if (!sheet.contains(b) && e.key.startsWith("Arrow")) b.blur();
    };
    b.onclick = () => {
      b.blur();
      if (ctx.input.playing && !run.over) fn();
    };
    return b;
  }
  function close() {
    sheet.remove();
    j.paused = false;
    root.inert = false;
  }
  function screen(name: string, back?: () => void) {
    root.inert = true;
    j.paused = true;
    const top = el("div");
    top.className = "signal-top";
    if (back) top.append(button("back", "←", back));
    const dismiss = button("close", "×", close);
    dismiss.ariaLabel = t("Close", "Cerrar");
    top.append(el("h3", name), dismiss);
    card.ariaLabel = name;
    body.replaceChildren();
    card.replaceChildren(top, body);
    sheet.replaceChildren(card);
    hud.append(sheet);
    card.scrollTop = 0;
    dismiss.focus({ preventScroll: true });
  }
  sheet.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
    if (e.key === "Tab") {
      const a = Array.from(
        card.querySelectorAll<HTMLElement>("button:enabled,select,input"),
      );
      if (document.activeElement === a[e.shiftKey ? 0 : a.length - 1]) {
        e.preventDefault();
        a[e.shiftKey ? a.length - 1 : 0].focus();
      }
    }
    e.stopPropagation();
  };
  function enter(mode: Mode, index = 0, resume = false) {
    close();
    run.startMode(mode, index, resume);
  }
  function opt(id: string, name: string, go: () => void, note = "") {
    const b = button(id, name, go);
    if (note) b.append(el("small", note));
    body.append(b);
    return b;
  }
  function info(text: string) {
    body.append(el("p", text));
  }
  function field(name: string, values: string[], index: number) {
    const label = el("label", name),
      select = el("select");
    for (const v of values) select.append(el("option", v));
    select.selectedIndex = index;
    label.append(select);
    body.append(label);
    return select;
  }
  function share(text: string) {
    const b = opt("share", t("Copy challenge", "Copiar reto"), () =>
      copyText(b, text),
    );
    return b;
  }
  async function copyText(b: HTMLButtonElement, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      b.textContent = t("Copied ✓", "Copiado ✓");
    } catch {
      const input = el("input");
      input.value = text;
      b.replaceWith(input);
      input.select();
    }
  }
  function guide() {
    screen(t("Field guide", "Guía de juego"), menu);
    info(
      t(
        "One tap turns a mirror or a linked pair by 90°. Undo removes one turn. Light every ring at once.",
        "Un toque gira un espejo o una pareja enlazada 90°. Deshacer resta un giro. Enciende todos los aros a la vez.",
      ),
    );
    info(
      t(
        "★ Solve · ★★ optimal + 2 or less · ★★★ optimal. Ask again to see the turn, then once more to perform it.",
        "★ Resuelve · ★★ hasta dos giros extra · ★★★ mínimo. Otra pista muestra el giro y la siguiente lo hace.",
      ),
    );
    info(
      t(
        "Gold bars are fixed. Purple links turn together. × absorbs light. Arrows pass light in one direction only. ▲ red · ■ blue · ◆ violet.",
        "Las barras doradas son fijas. Los eslabones violetas giran juntos. × absorbe la luz. Las flechas solo dejan pasar en su dirección. ▲ rojo · ■ azul · ◆ violeta.",
      ),
    );
    for (const [en, es, a, b] of chapters) info(t(en, es) + " · " + t(a, b));
  }
  function levels(n: number) {
    screen(chapter(n), map);
    info(t(chapters[n][2], chapters[n][3]));
    for (let k = 0; k < span; k++) {
      const i = n * span + k,
        stars = s["star" + i] || 0;
      const note = stars
        ? s["moves" + i] +
          (s["moves" + i] === 1
            ? t(" turn · ", " giro · ")
            : t(" turns · ", " giros · ")) +
          (s["ms" + i] / 1000).toFixed(1) +
          " s · " +
          (s["hints" + i] || 0) +
          t(" hints", " pistas")
        : i < j.unlocked
          ? t("Play", "Jugar")
          : t("Locked", "Bloqueado");
      opt(
        "level-" + (i + 1),
        i + 1 + "  " + "★".repeat(stars) + "☆".repeat(3 - stars),
        () => enter("campaign", i),
        note,
      ).disabled = i >= j.unlocked;
    }
  }
  function map() {
    screen(
      title("campaign") + " · " + j.progress + "/" + total * 3 + " ★",
      menu,
    );
    if (j.unlocked > current() + 1)
      opt("furthest", t("Latest relay ", "Último enlace ") + j.unlocked, () =>
        enter("campaign", j.unlocked - 1),
      );
    opt("continue", t("Continue", "Continuar") + " · " + (current() + 1), () =>
      enter("campaign", current()),
    ).className = "primary";
    chapters.forEach((_, n) => {
      let stars = 0;
      for (let k = 0; k < span; k++) stars += s["star" + (n * span + k)] || 0;
      const b = opt(
        "chapter-" + (n + 1),
        n + 1 + " · " + chapter(n),
        () => levels(n),
        n * span +
          1 +
          "–" +
          (n + 1) * span +
          "   ·   " +
          stars +
          "/" +
          span * 3 +
          " ★",
      );
      b.style.borderLeft = "4px solid " + chapters[n][4];
      b.disabled = n * span >= j.unlocked;
    });
  }
  function infinite() {
    screen(title("infinite"), menu);
    info(
      (s.stream || 0) +
        t(" completed · Best ", " resueltos · Récord ") +
        (s.streamBest || 0),
    );
    const d = field(
      t("Difficulty", "Dificultad"),
      [t("Progressive", "Progresiva"), ...difficulty],
      (s.streamFixed ?? -1) + 1,
    );
    if (s.streamMask !== undefined && s.streamSeed >= 0)
      info(
        t(
          "Changing difficulty starts a fresh puzzle.",
          "Cambiar la dificultad reemplaza el tablero actual.",
        ),
      );
    opt("stream", t("Continue", "Continuar") + "  →", () => {
      const fixed = d.selectedIndex - 1;
      const resume = fixed === (s.streamFixed ?? -1);
      j.write({ streamFixed: fixed, ...(resume ? {} : { streamSeed: -1 }) });
      enter("infinite", 0, resume);
    }).className = "primary";
    if (s.stream)
      info(t("Recent puzzles · Replay", "Historial · Volver a jugar"));
    for (let i = s.stream - 1; i >= Math.max(0, s.stream - historyLimit); i--) {
      const k = i % historyLimit;
      opt(
        "history-" + k,
        "#" + (i + 1) + " · " + chapter(s["theme" + k]),
        () => {
          j.custom = {
            seed: s["seed" + k],
            theme: s["theme" + k],
            difficulty: s["diff" + k],
            size: s["size" + k],
          };
          enter("custom");
        },
        s["turn" + k] + t(" turns", " giros"),
      );
    }
  }
  function attack() {
    screen(title("attack"), menu);
    info(
      t(
        "Finish within one extra turn to build a combo. +40 per combo step, up to +400. No hints.",
        "Resuelve con un giro extra como máximo para sumar combo. +40 por paso, hasta +400. Sin pistas.",
      ),
    );
    for (const seconds of intervals)
      opt(
        "time-" + seconds,
        seconds + " s",
        () => {
          j.duration = seconds;
          enter("attack");
        },
        t("Best ", "Récord ") + (s["rush" + seconds] || 0),
      );
  }
  function custom() {
    screen(title("custom"), menu);
    const p = j.custom;
    const sizes = [5, 6, 7];
    const size = field(
      t("Board", "Tablero"),
      sizes.map((x) => x + " × " + x),
      sizes.indexOf(p.size),
    );
    const d = field(t("Difficulty", "Dificultad"), difficulty, p.difficulty);
    const kind = field(
      t("Mechanisms", "Mecanismos"),
      chapters.map((_, i) => chapter(i)),
      p.theme,
    );
    const help = el("p");
    body.append(help);
    const describe = () => {
      const row = chapters[kind.selectedIndex];
      help.textContent = t(row[2], row[3]);
    };
    describe();
    kind.onchange = describe;
    const caption = el("label", t("Seed", "Semilla") + " · v" + generation),
      seed = el("input");
    seed.inputMode = "numeric";
    seed.value = String(p.seed);
    seed.maxLength = 10;
    caption.append(seed);
    body.append(caption);
    const read = (): Custom => ({
      size: sizes[size.selectedIndex],
      difficulty: d.selectedIndex,
      theme: kind.selectedIndex,
      seed: Number(seed.value),
    });
    const start = opt("generate", t("Play", "Jugar"), () => {
      j.custom = read();
      enter("custom");
    });
    start.className = "primary";
    const copy = share("");
    const update = () => {
      const ok =
        /^\d{1,10}$/.test(seed.value) && Number(seed.value) <= 0xffffffff;
      start.disabled = copy.disabled = !ok;
      copy.onclick = () =>
        copyText(copy, new URL(link(read()), location.href).href);
    };
    seed.oninput = update;
    update();
  }
  function menu() {
    screen(t("Signal console", "Consola de señal"));
    if (j.fixed)
      opt("return", t("Exit challenge", "Salir del reto"), () =>
        location.assign(location.pathname),
      );
    else {
      opt(
        "campaign",
        title("campaign") + "   →",
        map,
        current() + 1 + " / " + total + "   ·   " + j.progress + " ★",
      ).className = "primary";
      opt(
        "infinite",
        title("infinite"),
        infinite,
        (s.stream || 0) + t(" solved", " resueltos"),
      );
      const done = s.signalDay === today();
      opt(
        "daily",
        title("daily"),
        () => location.assign("?daily=" + today()),
        done
          ? "✓ " +
              s.signalDaily +
              t(" turns", " giros") +
              " · " +
              s.signalStreak +
              t(" days", " días")
          : "ATS Daily",
      );
      if (done)
        share(
          "Last Signal · " +
            s.signalDaily +
            t(" turns ", " giros ") +
            new URL("?daily=" + today(), location.href).href,
        );
      opt("attack", title("attack"), attack, "60 / 120 / 180 s");
      opt(
        "perfect",
        title("perfect"),
        () => enter("perfect"),
        t("Minimum turns", "Giros mínimos") + " · " + (s.perfectCount || 0),
      );
      opt(
        "zen",
        title("zen"),
        () => enter("zen"),
        t("No clock or score", "Sin reloj ni puntos"),
      );
      opt(
        "custom",
        title("custom"),
        custom,
        t("Mechanisms and seed", "Mecanismos y semilla"),
      );
      if (j.mode === "custom")
        share(new URL(link(j.custom), location.href).href);
    }
    opt("guide", t("Field guide", "Guía de juego"), guide);
  }
  const menuKey = button("menu", t("Menu", "Menú"), menu);
  const hint = button("hint", t("Hint", "Pista"), () => run.help());
  const undo = button("secondary", t("Undo", "Deshacer"), () =>
    run.key("secondary"),
  );
  const reset = button("use", t("Reset", "Reiniciar"), () => run.key("use"));
  const next = button("boost", "", () => run.key("boost"));
  run.onChange = () => {
    root.classList.toggle("linked", run.ready);
    root.classList.toggle("calm", j.mode === "zen" || j.mode === "custom");
    undo.disabled = !run.history.length;
    hint.disabled = j.timed;
    if (run.over) nav.replaceChildren();
    else if (run.solved) {
      if (nav.lastChild !== next) nav.replaceChildren(menuKey, next);
      next.textContent = !run.ready
        ? t("Skip", "Omitir")
        : run.perfectMiss || j.mode === "custom"
          ? t("Retry", "Reintentar")
          : t("Next relay →", "Siguiente →");
    } else if (nav.lastChild !== reset)
      nav.replaceChildren(menuKey, hint, undo, reset);
  };
  const customSpec = parseCustom(location.search);
  if (customSpec) j.custom = customSpec;
  const prior = ctx.restart ? launches.get(s) : undefined;
  if (prior) {
    j.duration = prior.duration;
    j.custom = prior.custom;
  }
  const mode =
    ctx.variant ?? prior?.mode ?? (customSpec ? "custom" : "campaign");
  run.startMode(mode, mode === "campaign" ? (prior?.index ?? current()) : 0);
  const music = () => {
    const k = run.board.theme,
      zen = j.mode === "zen";
    ctx.audio.arrange(
      [0, 3, 5, 7, -2, 4, -5, 2, 0, 5, 7, -3][k],
      zen ? 0.76 : 1 + k * 0.018,
      zen ? 0.5 : 1 + k * 0.035,
    );
  };
  let lastTheme = run.board.theme,
    lastMode = j.mode;
  run.onLoad = () => {
    if (lastTheme === run.board.theme && lastMode === j.mode) return;
    lastTheme = run.board.theme;
    lastMode = j.mode;
    ctx.audio.play("last-signal");
    music();
  };
  return {
    ...game,
    music,
    shareResult: () =>
      j.mode === "daily"
        ? {
            text:
              "Last Signal · " +
              run.turns +
              t(" turns", " giros") +
              " · " +
              run.board.par +
              t(" optimal", " óptimo"),
            url: new URL("?daily=" + j.day, location.href).href,
          }
        : undefined,
    destroy() {
      launches.set(s, {
        mode: j.mode,
        index: j.index,
        duration: j.duration,
        custom: j.custom,
      });
      close();
      game.destroy();
    },
    recordKey: () => j.recordKey,
    canChallenge: () => j.mode === "friend",
  };
}
