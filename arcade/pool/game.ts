import type { GameContext, Game } from "../kit/core";
import { View, themes, colours } from "./art";
import {
  Match,
  modes,
  plan,
  levels,
  foulText,
  type RecordState,
  type Mode,
  type Side,
} from "./match";
import { clamp, W, H, R, distance, trace, type Signal } from "./physics";

const pick = (n: number, length: number, fallback = 0) =>
  Number.isInteger(n) && n >= 0 && n < length ? n : fallback;
const key = "ats.billiards.1";
const pct = (n: number) => Math.round(n * 100) + "%";
export async function create(ctx: GameContext): Promise<Game> {
  const { canvas, hud, input, t, saved, audio } = ctx,
    view = new View(canvas);
  const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
    hud.querySelector<T>(selector)!;
  const abort = new AbortController(),
    opts = { signal: abort.signal };
  let m: Match,
    theme = pick(saved.poolTheme, themes.length);
  let dirty = true,
    paused = false,
    started = false,
    placing = false,
    dragging = false;
  let angle = 0,
    power = 1,
    side = 0,
    top = 0,
    delay = 0,
    cool = 0,
    active = 0;
  const names = [
    t("Solo vs CPU", "Contra la CPU"),
    t("Pass and play", "Dos jugadores"),
    t("Practice", "Práctica"),
  ];
  const option = (s: string, n: number) => `<option value="${n}">${s}</option>`;
  const teams = [t("Solids", "Lisas"), t("Stripes", "Rayadas")];
  hud.innerHTML = `<section class="pool-game">
 <div class="pb-title"><button id="pb-options" aria-label="${t("Game modes and rules", "Modos de juego y reglas")}">⚙ <span></span></button><small></small></div>
 <div class="pb-felt"></div>
 <div class="pb-console">
 <div class="pb-turn" role="status"><b></b><div class="pb-targets"></div><span></span></div>
 <div class="pb-row">
 <div class="pb-wheel"><button id="pb-minus" aria-label="${t("Aim left", "Ajustar a la izquierda")}">‹</button><button id="pb-plus" aria-label="${t("Aim right", "Ajustar a la derecha")}">›</button></div>
 <label class="pb-force"><span>${t("Power", "Fuerza")} <b></b></span><input type="range" min="1" max="100" step="1" value="100"></label>
 <button id="pb-spin" aria-label="${t("Spin control", "Ajustar efecto")}"><i></i></button>
 <button id="pb-shoot"></button></div></div>
 <div class="pb-dialog" hidden><section role="dialog" aria-modal="true" aria-label="8 Ball Pool">
 <h2>8 Ball Pool</h2>
 <label>${t("Mode", "Modo")}<select id="pb-mode">${names.map(option).join("")}</select></label>
 <label>${t("Difficulty", "Dificultad")}<select id="pb-level">${levels
   .map((l) => t(l.en, l.es))
   .map(option)
   .join("")}</select></label>
 <label>${t("Cloth", "Paño")}<select id="pb-theme">${themes
   .map((l) => t(l.en, l.es))
   .map(option)
   .join("")}</select></label>
 <p>${t("Tap the table to aim. Slide for power. Touch the white ball control for spin. Fine aim with ‹ ›. After a foul, place the cue ball and confirm.", "Toca la mesa para apuntar. Desliza para ajustar fuerza y toca la bola blanca del panel para dar efecto. Afina con ‹ ›. Tras una falta coloca la blanca y confirma.")}</p>
 <details><summary>${t("House rules", "Reglas de la casa")}</summary><p>${t("Break by potting a ball or driving four object balls to rails. The 8 is respotted on the break. The first legal pot after the break sets groups. Hit your group first, then pot or touch a rail. Fouls give ball in hand. Clear your group before potting the 8 in any pocket. An early or foul 8 loses. Practice allows any order and free placement.", "En el saque deben entrar bolas o tocar banda cuatro bolas de color. La 8 se repone en el saque. La primera bola embocada legalmente después del saque fija los grupos. Golpea primero tu grupo y luego toca banda o emboca. Una falta da bola en mano. Vacía tu grupo antes de meter la 8 en cualquier tronera. Pierdes si la metes antes o con falta. En práctica vale cualquier orden y colocación.")}</p></details>
 <div><button id="pb-close">${t("Back", "Volver")}</button><button id="pb-start">${t("New rack", "Nueva mesa")}</button></div>
 </section></div></section>`;
  const root = q(".pool-game"),
    area = q(".pb-felt"),
    dialog = q(".pb-dialog");
  const modeSel = q<HTMLSelectElement>("#pb-mode"),
    skillSel = q<HTMLSelectElement>("#pb-level"),
    clothSel = q<HTMLSelectElement>("#pb-theme");
  const force = q<HTMLInputElement>(".pb-force input"),
    spinner = q("#pb-spin"),
    shoot = q<HTMLButtonElement>("#pb-shoot");
  const sounds: Signal = (event, speed, x) => {
    if (event === "sink") {
      audio.tone(155, 70, 0.23, 0.14);
      audio.noise(0.24, 0.09, 950, (x / W) * 2 - 1);
      return;
    }
    if (event === "strike") {
      audio.tone(725, 256, 0.082, 0.19, "triangle");
      audio.noise(0.048, 0.18, 2550);
      return;
    }
    if (cool > 0 || speed < 22) return;
    cool = 0.038;
    const freq = event === "rail" ? 194 : 918;
    audio.tone(
      freq,
      freq * 0.72,
      0.058,
      clamp(speed / 3500, 0.035, 0.18),
      "triangle",
    );
    audio.noise(0.036, 0.09, 1850, (x / W) * 2 - 1);
  };
  function save() {
    if (m.table.rolling) return;
    let turns = 0;
    try {
      if (m.ended) localStorage.removeItem(key);
      else {
        localStorage.setItem(key, JSON.stringify(m.pack()));
        turns = m.shots;
      }
    } catch {}
    if (saved.poolTurns !== turns) ctx.save({ poolTurns: turns });
  }
  const player = (n: Side) =>
    m.mode === "practice"
      ? names[2]
      : n === 1 && m.mode === "cpu"
        ? "CPU"
        : t("Player ", "Jugador ") + (n + 1);
  function title() {
    const who = player(m.turn);
    if (m.mode === "practice") return who;
    const team = m.suit();
    return (
      who +
      " · " +
      (team === -1
        ? t("Open", "Libre")
        : m.remaining().length
          ? teams[team] + " " + m.remaining().length
          : "8")
    );
  }
  function updateControls() {
    force.value = String(Math.max(1, Math.round(power * 100)));
    q(".pb-force b").textContent = pct(power);
    q("#pb-spin i").style.transform =
      `translate(${side * 15}px,${-top * 15}px)`;
    spinner.setAttribute("aria-description", pct(side) + " / " + pct(top));
    dirty = true;
  }
  function status(note = "") {
    const rolling = m.table.rolling;
    const turn = title();
    q(".pb-turn b").textContent = turn;
    const targets = q(".pb-targets");
    const legal = m.suit() >= 0 ? m.legal().sort((a, b) => a.id - b.id) : [];
    targets.hidden = !legal.length;
    targets.innerHTML = legal
      .map(({ id }) => `<i data-id="${id}">${id}</i>`)
      .join("");
    for (const item of targets.querySelectorAll("i")) {
      const id = Number(item.dataset.id),
        color = colours[id > 8 ? id - 8 : id];
      item.style.background =
        id > 8
          ? "linear-gradient(white 18%," + color + " 18% 82%,white 82%)"
          : color;
    }
    q(".pb-title span").textContent = names[modes.indexOf(m.mode)];
    q(".pb-title small").textContent = t("Shots ", "Tiros ") + m.shots;
    const error = m.foul ? foulText[m.foul] : null;
    q(".pb-turn span").textContent =
      note ||
      (rolling
        ? t("Rolling…", "En juego…")
        : m.computer
          ? (error ? t(error[0], error[1]) + " · " : "") +
            t("CPU aiming", "CPU apunta")
          : placing
            ? (error ? t(error[0], error[1]) + " · " : "") +
              t("Tap to place", "Toca para colocar")
            : m.breaking
              ? t("Shoot to break", "Tira para sacar")
              : t("Tap to aim", "Toca para apuntar"));
    shoot.textContent =
      rolling || m.computer
        ? "•••"
        : placing
          ? t("Set", "Fijar")
          : t("Shoot", "Tirar");
    const lock = rolling || m.computer || m.ended;
    shoot.disabled = lock;
    for (const control of root.querySelectorAll<
      HTMLButtonElement | HTMLInputElement
    >(".pb-row button:not(#pb-shoot),.pb-row input"))
      control.disabled = lock || placing;
    updateControls();
  }
  function defaultAim() {
    if (m.breaking) return 0;
    const b = m.balls[0],
      to = (target: { x: number; y: number }) =>
        Math.atan2(target.y - b.y, target.x - b.x);
    const candidates = m
      .legal()
      .sort((a, c) => distance(a, b) - distance(c, b));
    const target =
      candidates.find((c) => trace(m.balls, to(c)).hit === c) ?? candidates[0];
    return target ? to(target) : 0;
  }
  function next() {
    if (m.ended) {
      save();
      status(t("Rack complete", "Mesa terminada"));
      root.inert = true;
      const win = m.mode !== "cpu" || m.winner === 0;
      const pts = win
        ? Math.max(
            1,
            (m.mode === "cpu"
              ? 1750 + 250 * m.skill
              : m.mode === "local"
                ? 1500
                : 1000) -
              m.shots * 14,
          )
        : 0;
      const record =
        "poolBest_" + m.mode + "_" + (m.mode === "cpu" ? m.skill : 0);
      if (win && pts > (saved[record] || 0)) ctx.save({ [record]: pts });
      ctx.finish(
        pts,
        player(m.winner as Side) + " · " + m.shots + " " + t("shots", "tiros"),
        win,
      );
      return;
    }
    const line = m.computer ? plan(m) : undefined;
    if (line && m.hand) m.place(line.place);
    angle = line?.angle ?? defaultAim();
    power = line?.power ?? (m.breaking ? 1 : 0.48);
    side = top = 0;
    delay = m.computer ? 1.1 : 0;
    placing = m.hand && !m.computer && m.mode !== "practice";
    dragging = false;
    status();
    save();
  }
  function launch(mode: Mode, skill: number, seed: number, data?: RecordState) {
    m = new Match(seed, mode, skill, sounds);
    if (data) m.restore(data);
    ctx.save({ poolMode: modes.indexOf(mode), poolSkill: skill });
    next();
  }
  function canAim() {
    return (
      started &&
      !paused &&
      dialog.hidden &&
      !m.computer &&
      !m.table.rolling &&
      !m.ended
    );
  }
  function fire() {
    if (!canAim()) return;
    if (placing) {
      placing = false;
      dragging = false;
      angle = defaultAim();
      status();
      return;
    }
    m.shoot(angle, power, side, top);
    status();
  }
  function tableInput(e: PointerEvent, first: boolean) {
    if (!canAim()) return;
    const p = view.point(e.clientX, e.clientY),
      b = m.balls[0];
    if (first) {
      if (p.x < -R || p.x > W + R || p.y < -R || p.y > H + R) return;
      canvas.setPointerCapture(e.pointerId);
      dragging = true;
      if (m.mode === "practice" && m.hand && distance(p, b) < R * 1.4)
        placing = true;
    }
    if (!dragging || !canvas.hasPointerCapture(e.pointerId)) return;
    if (placing) {
      status(
        m.place(p)
          ? t("Confirm position", "Confirma la posición")
          : t("Occupied · try another spot", "Ocupado · elige otra posición"),
      );
    } else if (distance(b, p) > 2) {
      angle = Math.atan2(p.y - b.y, p.x - b.x);
      dirty = true;
    }
  }
  canvas.addEventListener("pointerdown", (e) => tableInput(e, true), opts);
  canvas.addEventListener("pointermove", (e) => tableInput(e, false), opts);
  canvas.addEventListener("lostpointercapture", () => (dragging = false), opts);
  function spin(e: PointerEvent) {
    const r = spinner.getBoundingClientRect(),
      a = (e.clientX - r.left - r.width / 2) / 17,
      b = -(e.clientY - r.top - r.height / 2) / 17;
    const len = Math.max(1, Math.hypot(a, b));
    side = a / len;
    top = b / len;
    if (Math.hypot(a, b) < 0.22) side = top = 0;
    updateControls();
  }
  spinner.onpointerdown = (e) => {
    if (canAim()) {
      spinner.setPointerCapture(e.pointerId);
      spin(e);
    }
  };
  spinner.onpointermove = (e) => {
    if (spinner.hasPointerCapture(e.pointerId) && canAim()) spin(e);
  };
  spinner.onclick = (e) => {
    if (e.detail === 0) {
      side = 0;
      top = top > 0.5 ? -1 : top < -0.5 ? 0 : 1;
      updateControls();
    }
  };
  force.oninput = () => {
    power = Number(force.value) / 100;
    updateControls();
  };
  shoot.onclick = fire;
  for (const [sel, sign] of [
    ["#pb-minus", -1],
    ["#pb-plus", 1],
  ] as const)
    q(sel).onclick = () => {
      angle += sign * 0.006;
      dirty = true;
    };
  function close() {
    dialog.hidden = true;
    q(".pb-console").inert = false;
    q("#pb-options").focus({ preventScroll: true });
    dirty = true;
  }
  function configure() {
    if (m.ended || paused) return;
    modeSel.value = String(modes.indexOf(m.mode));
    skillSel.value = String(m.skill);
    skillSel.disabled = m.mode !== "cpu";
    clothSel.value = String(theme);
    dialog.hidden = false;
    q(".pb-console").inert = true;
    q("#pb-close").focus({ preventScroll: true });
  }
  modeSel.onchange = () => (skillSel.disabled = +modeSel.value !== 0);
  clothSel.onchange = () => {
    theme = +clothSel.value;
    ctx.save({ poolTheme: theme });
    view.cache = undefined;
    view.resize(area, view.dpr, theme);
    dirty = true;
  };
  q("#pb-options").onclick = configure;
  q("#pb-close").onclick = close;
  q("#pb-start").onclick = () => {
    close();
    launch(modes[+modeSel.value], +skillSel.value, (m.seed + 1) >>> 0);
  };
  window.addEventListener(
    "keydown",
    (e) => {
      if (paused || !started || m.ended) return;
      const focused = e.target;
      if (!dialog.hidden && e.code === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
        return;
      }
      if (
        focused instanceof HTMLSelectElement ||
        (focused === force && e.code.startsWith("Arrow")) ||
        (focused instanceof HTMLButtonElement && e.code === "Enter") ||
        (focused instanceof HTMLElement &&
          focused.tagName === "SUMMARY" &&
          ["Space", "Enter"].includes(e.code))
      )
        e.stopImmediatePropagation();
    },
    { ...opts, capture: true },
  );
  window.addEventListener(
    "pagehide",
    () => {
      if (started) save();
    },
    opts,
  );
  return {
    start() {
      started = true;
      let data: RecordState | undefined;
      try {
        if (!ctx.restart)
          data = JSON.parse(localStorage.getItem(key) || "null");
      } catch {}
      launch(
        modes[pick(saved.poolMode, modes.length)],
        pick(saved.poolSkill, levels.length, 1),
        data && Number.isSafeInteger(data.seed) ? data.seed : ctx.seed,
        data,
      );
    },
    resize(dpr) {
      view.resize(area, dpr, theme);
      dirty = true;
    },
    update(dt) {
      if (paused || m.ended || !dialog.hidden) return;
      cool -= dt;
      if (m.table.rolling) {
        dirty = true;
        if (m.step(dt)) {
          if (m.ended) view.paint(m, angle, power, false);
          next();
        }
        return;
      }
      if (m.computer) {
        delay -= dt;
        if (delay <= 0) {
          m.shoot(angle, power);
          status();
        }
        return;
      }
      const x =
          Number(input.down("right") || input.tap("right")) -
          Number(input.down("left") || input.tap("left")),
        y =
          Number(input.down("gas") || input.tap("gas")) -
          Number(input.down("brake") || input.tap("brake"));
      if (x || y) {
        active += dt;
        if (placing) {
          const p = m.balls[0],
            d = dt * 195;
          m.place({
            x: p.x + (view.vertical ? y : x) * d,
            y: p.y + (view.vertical ? x : -y) * d,
          });
        } else {
          angle += x * dt * (active > 0.3 ? 1.28 : 0.34);
          power = clamp(power + y * dt * 0.57, 0.01, 1);
          updateControls();
        }
        dirty = true;
      } else active = 0;
      if (input.tap("boost") || input.tap("ok")) fire();
      if (input.tap("use")) configure();
    },
    draw() {
      if (dirty) {
        view.paint(m, angle, power, placing);
        dirty = false;
      }
    },
    pause() {
      paused = true;
      dragging = false;
      save();
    },
    resume() {
      paused = false;
      dirty = true;
    },
    destroy() {
      if (started) save();
      abort.abort();
      root.remove();
      view.cache = undefined;
    },
    snapshot() {
      return {
        mode: m.mode,
        turn: m.turn,
        shots: m.shots,
        rolling: m.table.rolling,
        placing,
        foul: m.foul,
        remaining: m.remaining().length,
        angle,
        power,
        side,
        top,
      };
    },
  };
}
