import { variants, disciplines, type Variant } from "./variants";
import type { GameContext, Game } from "../kit/core";
import { adaptLegacyPause } from "../kit/pause";
import { prefersTouch } from "../kit/input";
import { club, badgeKey } from "./club";
import { drill, setup, result, utcDay, total } from "./drills";
import {
  courseSlot,
  readCourse,
  storeRack,
  rackFor,
  write,
  validStroke,
  type Course,
  type Stroke,
} from "./session";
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
  const ui = club(ctx, names);
  const variantName = (v: Variant) =>
    t(disciplines[v].name[0], disciplines[v].name[1]);
  const initial = () => variants[pick(saved.poolVariant, variants.length)];
  let chosen = initial(),
    welcome = false;
  const clubName = t("ATS Billiards", "Billar ATS");
  let course: Course | undefined;
  let guidance = !saved.poolTaught;
  let fine = 0,
    held = 0;
  const option = (s: string, n: number) => `<option value="${n}">${s}</option>`;
  const teams = [t("Solids", "Lisas"), t("Stripes", "Rayadas")];
  hud.innerHTML = `<section class="pool-game">
 <div class="pb-title"><button id="pb-options" aria-label="${t("Game modes and rules", "Modos de juego y reglas")}"><i>8</i> <span></span><strong>☰</strong></button><small></small></div>
 <div class="pb-felt"></div>
 <div class="pb-console">
 <div class="pb-guide" hidden><span></span><button id="pb-guide"></button></div>
 <div class="pb-turn" role="status"><b></b><div class="pb-targets"></div><span></span></div>
 <div class="pb-row">
 <div class="pb-wheel"><button id="pb-minus" aria-label="${t("Aim left", "Ajustar a la izquierda")}">‹</button><button id="pb-plus" aria-label="${t("Aim right", "Ajustar a la derecha")}">›</button></div>
 <label class="pb-force"><span>${t("Power", "Fuerza")} <b></b></span><input type="range" min="1" max="100" step="1" value="100"></label>
 <button id="pb-spin" aria-label="${t("Spin control", "Ajustar efecto")}"><i></i></button>
 <button id="pb-shoot"></button></div></div>
 <div class="pb-dialog" hidden><section role="dialog" aria-modal="true" aria-label="${clubName}">
 <header><i>8</i><div><small>${t("Pool hall", "Salón de juego")}</small><h2>${clubName}</h2></div><button id="pb-close">${t("Continue", "Continuar")}</button></header>
 <div class="pb-home">
 <div class="pb-variants">${variants.map((v) => '<button data-variant="' + v + '"><i>' + disciplines[v].number + "</i>" + variantName(v) + "</button>").join("")}</div>
 <p class="pb-goal"></p>
 <div class="pb-links"><button id="pb-school">${t("Shot school", "Escuela de tiro")} <small></small></button><button id="pb-daily"></button></div>
 <div class="pb-fields">
 <label>${t("Mode", "Modo")}<select id="pb-mode">${names.map(option).join("")}</select></label>
 <label>${t("Difficulty", "Dificultad")}<select id="pb-level">${levels
   .map((l) => t(l.en, l.es))
   .map(option)
   .join("")}</select></label>
 <label>${t("Cloth", "Paño")}<select id="pb-theme">${themes
   .map((l) => t(l.en, l.es))
   .map(option)
   .join("")}</select></label>
 </div>
 <div class="pb-actions"><small class="pb-current"></small><button id="pb-resume"></button><button id="pb-start">${t("New rack", "Nueva mesa")}</button></div>
 <div class="pb-more"><button id="pb-teach">${t("How to play", "Cómo jugar")}</button><button id="pb-rules">${t("House rules", "Reglas")}</button></div>
 <div class="pb-copy" hidden><p>${t("Tap the table to aim. Slide for power. Touch the white ball control for spin. Fine aim with ‹ ›. After a foul, place the cue ball and confirm.", "Toca la mesa para apuntar. Desliza para ajustar fuerza y toca la bola blanca del panel para dar efecto. Afina con ‹ ›. Tras una falta coloca la blanca y confirma.")}</p>
 <p>${t("Break by potting a ball or driving four object balls to rails. The 8 is respotted on the break. The first legal pot after the break sets groups. Hit your group first, then pot or touch a rail. Fouls give ball in hand. Clear your group before potting the 8 in any pocket. An early or foul 8 loses. Practice allows any order and free placement.", "En el saque deben entrar bolas o tocar banda cuatro bolas de color. La 8 se repone en el saque. La primera bola embocada legalmente después del saque fija los grupos. Golpea primero tu grupo y luego toca banda o emboca. Una falta da bola en mano. Vacía tu grupo antes de meter la 8 en cualquier tronera. Pierdes si la metes antes o con falta. En práctica vale cualquier orden y colocación.")}</p></div></div>
 <div class="pb-school" hidden></div>
 <div class="pb-confirm" hidden><p></p><div class="pb-actions"><button id="pb-cancel">${t("Cancel", "Cancelar")}</button><button id="pb-yes">${t("Replace rack", "Reemplazar mesa")}</button></div></div>
 <div class="pb-done" hidden><h3></h3><p></p><div class="pb-actions"><button id="pb-again">${t("Retry", "Repetir")}</button><button id="pb-next"></button></div></div>
 </section></div></section>`;
  const root = q(".pool-game"),
    area = q(".pb-felt"),
    dialog = q(".pb-dialog");
  const rules = q(".pb-copy p:last-child");
  const classicRules = rules.textContent;
  const modeSel = q<HTMLSelectElement>("#pb-mode"),
    skillSel = q<HTMLSelectElement>("#pb-level"),
    clothSel = q<HTMLSelectElement>("#pb-theme");
  const force = q<HTMLInputElement>(".pb-force input"),
    spinner = q("#pb-spin"),
    shoot = q<HTMLButtonElement>("#pb-shoot");
  const sounds: Signal = (event, speed, x, y, id) => {
    if (
      !ctx.reducedMotion &&
      (event === "sink" || event === "strike" || speed > 190)
    )
      view.impact(event, x, y, id);
    const pan = (x / W) * 2 - 1;
    if (event === "sink") {
      audio.tone(id ? 155 : 105, 70, 0.23, 0.14);
      audio.tone(id ? 495 : 196, id ? 540 : 83, 0.13, 0.07, "sine", 0.065);
      audio.noise(0.24, 0.09, 950, (x / W) * 2 - 1);
      return;
    }
    if (event === "strike") {
      audio.tone(
        420 + speed * 0.21,
        206,
        0.082,
        0.09 + speed * 0.000065,
        "triangle",
      );
      audio.noise(0.048, 0.18, 2550);
      return;
    }
    if (cool > 0 || speed < 22) return;
    cool = 0.038;
    const freq = event === "rail" ? 165 + speed * 0.06 : 805 + speed * 0.17;
    audio.tone(
      freq,
      freq * 0.72,
      0.058,
      clamp(speed / 3500, 0.035, 0.18),
      "triangle",
    );
    audio.noise(
      0.033,
      clamp(speed / 6900, 0.014, 0.085),
      event === "rail" ? 830 : 2250,
      pan,
    );
  };
  function save(flying = false) {
    if (m.table.rolling) return;
    const stroke = { angle, power, side, top, placing, flying };
    if (course) {
      course.stroke = stroke;
      write(courseSlot(course), course);
      return;
    }
    if (welcome) return;
    storeRack(m, stroke);
    const turns = m.ended ? 0 : m.shots;
    if (saved.poolTurns !== turns) ctx.save({ poolTurns: turns });
  }
  function restoreStroke(s: Stroke) {
    ({ angle, power, side, top } = s);
    placing = !!s.placing && m.hand && !m.computer;
    save(s.flying);
    if (s.flying) m.shoot(angle, power, side, top);
    status();
  }
  function guide() {
    const d = view.lesson;
    const bar = q(".pb-guide");
    bar.hidden = !d && !guidance;
    if (bar.hidden) return;
    q("#pb-guide").textContent = d
      ? view.hint
        ? t("Hide", "Ocultar")
        : t("Hint", "Pista")
      : t("Skip", "Omitir");
    q(".pb-guide span").textContent = d
      ? view.hint
        ? ui.help(d)
        : ui.intro[d.chapter]
      : m.table.rolling
        ? t(
            "Watch where the cue ball stops.",
            "Fíjate dónde se queda la blanca.",
          )
        : placing
          ? t(
              "Tap a free spot, then press Set.",
              "Toca un lugar libre y pulsa Fijar.",
            )
          : m.computer
            ? t(
                "Watch the CPU’s first contact.",
                "Observa qué bola toca la CPU.",
              )
            : m.breaking
              ? trace(m.balls, angle).hit
                ? t(
                    "Break the rack at full power.",
                    "Saca con la fuerza al máximo.",
                  )
                : t(
                    "Aim at the triangle before shooting.",
                    "Apunta al triángulo antes de tirar.",
                  )
              : m.variant !== "eight" && m.mode !== "practice"
                ? t(
                    disciplines[m.variant].goal[0],
                    disciplines[m.variant].goal[1],
                  )
                : prefersTouch()
                  ? t(
                      "Tap to aim. Hold ‹ › to fine-tune.",
                      "Toca para apuntar. Mantén ‹ › para afinar.",
                    )
                  : t(
                      "Arrows aim and set power. Space shoots.",
                      "Flechas para apuntar y dar fuerza. Espacio para tirar.",
                    );
  }
  q("#pb-guide").onclick = () => {
    if (course) {
      view.hint = !view.hint;
      if (view.hint) course.hint = true;
      save();
    } else {
      guidance = false;
      ctx.save({ poolTaught: 1 });
    }
    guide();
    dirty = true;
  };
  function openLesson(index: number, day?: number, resume = false) {
    const previous = resume ? readCourse(day !== undefined) : undefined;
    course =
      previous && previous.index === index && previous.day === day
        ? previous
        : { index, day, hint: false, attempts: 0 };
    const d = (view.lesson = drill(index, day));
    view.hint = course.hint;
    view.clear();
    m = setup(d, sounds);
    ctx.save({ poolCourse: day === undefined ? 1 : 2 });
    placing = dragging = false;
    angle =
      Math.atan2(d.object.y - d.cue.y, d.object.x - d.cue.x) +
      (index === 0 ? 0 : 0.05);
    power = 0.48;
    side = top = 0;
    if (validStroke(course.stroke) && !course.won) restoreStroke(course.stroke);
    else {
      status();
      save();
    }
    if (course.won) showWin();
  }
  function showWin() {
    const c = course!;
    configure();
    screen("done");
    q(".pb-done h3").textContent = (c.hint ? "✓ " : "★ ") + ui.failures.win;
    q(".pb-done p").textContent =
      ui.label(view.lesson!) +
      " · " +
      (c.hint ? t("With help", "Con pista") : t("No hints", "Sin pista")) +
      " · " +
      c.attempts +
      (c.attempts === 1
        ? t(" attempt", " intento")
        : t(" attempts", " intentos"));
    q("#pb-next").textContent =
      c.day !== undefined || c.index === total - 1
        ? t("Shot school", "Escuela de tiro")
        : t("Next shot", "Siguiente tiro");
    q("#pb-next").focus();
  }
  function finishLesson() {
    const c = course!,
      d = view.lesson!;
    const reason = result(d, m.table);
    c.attempts++;
    if (reason === "win") {
      c.won = true;
      const name = badgeKey(c.index);
      if (c.day === undefined)
        ctx.save({ [name]: Math.max(saved[name] || 0, c.hint ? 1 : 2) });
      else if (c.day > (saved.poolDay || 0)) ctx.save({ poolDay: c.day });
      audio.tone(523, 554, 0.15, 0.09);
      audio.tone(784, 824, 0.28, 0.1, "sine", 0.09);
      save();
      showWin();
    } else {
      audio.tone(270, 132, 0.16, 0.07);
      m = setup(d, sounds);
      status(ui.failures[reason]);
      save();
    }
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
    if (m.variant !== "eight") {
      const next = m.legal()[0]?.id;
      const line =
        m.variant === "rotation"
          ? m.scores.join(" – ")
          : variantName(m.variant);
      return (
        who +
        " · " +
        line +
        (next !== undefined ? " · " + t("Hit ", "Toca ") + next : "")
      );
    }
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
    const d = view.lesson;
    const turn = d ? ui.label(d) : title();
    q(".pb-turn b").textContent = turn;
    const targets = q(".pb-targets");
    const legal =
      m.suit() >= 0 || (m.variant !== "eight" && m.mode !== "practice")
        ? m.legal().sort((a, b) => a.id - b.id)
        : [];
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
    q(".pb-title span").textContent = d
      ? t("Shot school", "Escuela de tiro")
      : variantName(m.variant);
    q("#pb-options i").textContent = d
      ? "★"
      : String(disciplines[m.variant].number);
    q("#pb-options").setAttribute(
      "aria-label",
      t("Main menu", "Menú principal") +
        " · " +
        q(".pb-title span").textContent,
    );
    q(".pb-title small").textContent =
      d && course
        ? t("Attempts ", "Intentos ") + course.attempts
        : names[modes.indexOf(m.mode)] + " · " + m.shots;
    const error = m.foul ? foulText[m.foul] : null;
    q(".pb-turn span").textContent =
      note ||
      (rolling
        ? t("Rolling…", "En juego…")
        : d
          ? t("Gold pocket", "Tronera dorada")
          : m.computer
            ? (error ? t(error[0], error[1]) + " · " : "") +
              t("CPU aiming", "CPU apunta")
            : placing
              ? (error ? t(error[0], error[1]) + " · " : "") +
                t("Tap to place", "Toca para colocar")
              : m.breaking
                ? t("Shoot to break", "Tira para sacar")
                : t("Tap to aim", "Toca para apuntar"));
    guide();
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
    if (course && view.lesson) {
      finishLesson();
      return;
    }

    if (m.foul) audio.tone(245, 104, 0.19, 0.09, "triangle");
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
        "poolBest_" +
        (m.variant === "eight" ? "" : m.variant + "_") +
        m.mode +
        "_" +
        (m.mode === "cpu" ? m.skill : 0);
      if (win && pts > (saved[record] || 0)) ctx.save({ [record]: pts });
      ctx.finish(
        pts,
        player(m.winner as Side) +
          " · " +
          m.shots +
          " " +
          t("shots", "tiros") +
          " · " +
          (m.mode === "practice"
            ? t("Table cleared", "Mesa limpia")
            : m.variant === "nine"
              ? t("Legal 9", "9 legal")
              : m.variant === "rotation"
                ? m.scores.join(" – ")
                : m.foul === "wrong" && !m.targets.includes(8)
                  ? t("Early 8", "8 prematura")
                  : m.foul
                    ? t(foulText[m.foul][0], foulText[m.foul][1])
                    : m.winner === m.turn
                      ? t("Legal 8", "8 legal")
                      : t("Early 8", "8 prematura")),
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
    m = new Match(seed, mode, skill, sounds, chosen);
    course = undefined;
    view.lesson = undefined;
    view.clear();
    const restored = data && m.restore(data);
    ctx.save({
      poolVariant: variants.indexOf(chosen),
      poolMode: modes.indexOf(mode),
      poolSkill: skill,
    });
    next();
    const stroke = restored
      ? (data as RecordState & { stroke?: Stroke }).stroke
      : undefined;
    if (validStroke(stroke)) restoreStroke(stroke);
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
      save();
      status();
      return;
    }
    if (guidance && !course && !m.breaking) {
      guidance = false;
      ctx.save({ poolTaught: 1 });
    }
    fine = 0;
    save(true);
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
      if (
        !course &&
        m.mode === "practice" &&
        m.hand &&
        distance(p, b) < R * 1.4
      )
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
      if (view.lesson && view.hint) {
        const diff = angle - view.lesson.angle;
        if (Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff))) < 0.024)
          angle = view.lesson.angle;
      }
      if (!course && guidance) guide();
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
  ] as const) {
    const button = q(sel);
    button.onpointerdown = (e) => {
      if (!canAim() || placing) return;
      fine = sign;
      held = 0;
      button.setPointerCapture(e.pointerId);
    };
    button.onlostpointercapture = () => {
      fine = 0;
    };
    button.onclick = (e) => {
      if (canAim() && !placing && (!e.detail || held <= 0.23)) {
        angle += sign * 0.001;
        dirty = true;
      }
    };
  }
  function close() {
    welcome = false;
    dialog.hidden = true;
    q(".pb-console").inert = q(".pb-title").inert = false;
    q("#pb-options").focus({ preventScroll: true });
    dirty = true;
  }
  function screen(page: "home" | "school" | "confirm" | "done") {
    for (const name of ["home", "school", "confirm", "done"])
      q(".pb-" + name).hidden = page !== name;
    q("#pb-close").toggleAttribute("data-welcome", page === "home" && welcome);
    q("#pb-close").textContent =
      page === "home"
        ? welcome
          ? t("Exit", "Salir")
          : course?.won
            ? t("Result", "Resultado")
            : t("Continue", "Continuar")
        : page === "done"
          ? t("Menu", "Menú")
          : t("Back", "Volver");
    dialog.querySelector("section")!.scrollTop = 0;
    q(welcome && page === "home" ? "#pb-start" : "#pb-close").focus({
      preventScroll: true,
    });
  }
  function back() {
    if (!q(".pb-home").hidden) {
      if (welcome && ctx.quit) {
        ctx.quit();
        return;
      }
      if (course?.won) showWin();
      else close();
    } else screen("home");
  }
  function refresh() {
    const mode = +modeSel.value,
      skill = +skillSel.value;
    for (const button of root.querySelectorAll<HTMLElement>("[data-variant]"))
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.variant === chosen),
      );
    const goal = disciplines[chosen].goal;
    q(".pb-goal").textContent =
      mode === 2
        ? t(
            "Free order. Drag the cue ball after the break.",
            "Orden libre. Arrastra la blanca tras el saque.",
          )
        : t(goal[0], goal[1]);
    rules.textContent =
      chosen === "eight"
        ? classicRules
        : t(goal[0], goal[1]) +
          " " +
          t(
            "Pot a ball or send four balls to a rail on the break. After contact, pot a ball or hit a rail. A legal pot keeps the turn. Fouls give ball in hand. ",
            "Saca embocando o llevando cuatro bolas a banda. Tras el contacto emboca o toca banda. Si embocas legalmente sigues tirando. Una falta concede bola en mano. ",
          ) +
          (chosen === "nine"
            ? t("A foul 9 is respotted.", "Si entra la 9 con falta, se repone.")
            : t(
                "Foul pots are respotted. At 60–60, play the 15 again.",
                "Se reponen las bolas que entren con falta. Con empate a 60, se repone la 15.",
              ));
    q("#pb-start").textContent = t("Play ", "Jugar ") + variantName(chosen);

    skillSel.disabled = mode !== 0;
    skillSel.parentElement!.hidden = skillSel.disabled;
    const s = rackFor(modes[mode], skill, chosen);
    const same =
      !course &&
      !welcome &&
      chosen === m.variant &&
      m.mode === modes[mode] &&
      (mode !== 0 || m.skill === skill);
    const pending = !!s && (!!s.shots || !!s.stroke?.flying);
    q("#pb-resume").hidden = same || !pending;
    if (pending) q("#pb-start").textContent = t("New rack", "Nueva mesa");
    q("#pb-start").toggleAttribute("data-replace", pending);
    q(".pb-current").textContent =
      same && pending ? ui.caption(mode, skill, chosen) : "";
    q(".pb-current").hidden = !same || !pending;
    q("#pb-resume").textContent =
      t("Resume", "Retomar") + " · " + ui.caption(mode, skill, chosen);
  }
  function configure() {
    if (paused || (m.ended && !course)) return;
    save();
    fine = 0;
    dragging = false;
    chosen = initial();
    modeSel.value = String(pick(saved.poolMode, modes.length));
    skillSel.value = String(pick(saved.poolSkill, levels.length, 1));
    clothSel.value = String(theme);
    dialog.hidden = false;
    q(".pb-console").inert = q(".pb-title").inert = true;
    q(".pb-copy").hidden = true;
    q("#pb-school small").textContent =
      Array.from({ length: total }, (_, i) => saved[badgeKey(i)]).filter(
        Boolean,
      ).length +
      " / " +
      total;
    q("#pb-daily").textContent = ui.daily();
    refresh();
    screen("home");
  }
  for (const [i, v] of variants.entries())
    q('[data-variant="' + v + '"]').onclick = () => {
      chosen = variants[i];
      refresh();
    };
  modeSel.onchange = skillSel.onchange = refresh;
  clothSel.onchange = () => {
    theme = +clothSel.value;
    ctx.save({ poolTheme: theme });
    view.cache = undefined;
    view.resize(area, view.dpr, theme);
    dirty = true;
  };
  function school() {
    const list = q(".pb-school");
    list.innerHTML = ui.grid();
    screen("school");
    const current = readCourse(false);
    list
      .querySelector<HTMLElement>(
        '[data-lesson="' + (current?.index ?? 0) + '"]',
      )
      ?.focus();
  }
  q(".pb-school").onclick = (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-lesson]");
    if (!btn) return;
    const i = Number(btn.dataset.lesson);
    close();
    openLesson(i, undefined, !readCourse(false)?.won);
  };
  q("#pb-school").onclick = school;
  q("#pb-daily").onclick = () => {
    const day = utcDay();
    close();
    openLesson(day % total, day, !readCourse(true)?.won);
  };
  q("#pb-again").onclick = () => {
    close();
    openLesson(course!.index, course!.day);
  };
  q("#pb-next").onclick = () => {
    if (course!.day !== undefined || course!.index === total - 1) school();
    else {
      close();
      openLesson(course!.index + 1);
    }
  };
  q("#pb-options").onclick = configure;
  q("#pb-close").onclick = back;
  q("#pb-cancel").onclick = () => screen("home");
  q("#pb-rules").onclick = () => {
    const el = q(".pb-copy");
    el.hidden = !el.hidden;
    if (!el.hidden) el.scrollIntoView({ block: "nearest" });
  };
  q("#pb-teach").onclick = () => {
    if (welcome) {
      guidance = true;
      q("#pb-start").click();
      return;
    }
    if (course) {
      if (course.won) {
        school();
        return;
      }
      close();
      view.hint = true;
      course.hint = true;
      guide();
      save();
    } else {
      guidance = true;
      close();
      guide();
    }
  };
  function switchTable(resume: boolean) {
    const mode = modes[+modeSel.value],
      skill = +skillSel.value;
    if (
      resume &&
      !course &&
      m.variant === chosen &&
      m.mode === mode &&
      (mode !== "cpu" || m.skill === skill)
    ) {
      close();
      return;
    }
    const s = resume ? rackFor(mode, skill, chosen) : undefined;
    close();
    ctx.save({ poolCourse: 0 });
    launch(mode, s?.skill ?? skill, s?.seed ?? (m.seed + 1) >>> 0, s);
  }
  q("#pb-start").onclick = () => {
    if (q("#pb-start").hasAttribute("data-replace")) {
      screen("confirm");
      q(".pb-confirm p").textContent =
        t("Replace this saved rack? ", "¿Reemplazar esta mesa guardada? ") +
        ui.caption(+modeSel.value, +skillSel.value, chosen);
      q("#pb-cancel").focus();
      return;
    }
    switchTable(false);
  };
  q("#pb-yes").onclick = () => switchTable(false);
  q("#pb-resume").onclick = () => switchTable(true);
  function panel(
    container: HTMLElement,
    kind: "paused" | "end",
    resume: () => void,
  ) {
    const restart = container.querySelector<HTMLButtonElement>("#restart");
    if (!restart || container.querySelector("#pb-home")) return;
    const menu = document.createElement("button");
    menu.id = "pb-home";
    menu.textContent = t("Main menu", "Menú principal");
    restart.before(menu);
    menu.onclick = () => {
      if (kind === "end") {
        ctx.save({ poolOpen: 1 });
        ctx.openGameMenu?.();
        return;
      }
      resume();
      configure();
    };
    const summary = container.querySelector("p");
    if (kind === "paused" && summary)
      summary.textContent = view.lesson
        ? ui.label(view.lesson)
        : variantName(m.variant) + " · " + title();
    if (kind === "end" && m.mode === "local") {
      const heading = container.querySelector("h2");
      if (heading)
        heading.textContent =
          t("Winner · ", "Gana · ") + player(m.winner as Side);
    }
    if (kind === "paused" && !course && (m.shots || m.table.rolling)) {
      const reset = restart.onclick;
      restart.onclick = (e) => {
        if (restart.dataset.sure) {
          reset?.call(restart, e);
          return;
        }
        restart.dataset.sure = "1";
        restart.textContent = t(
          "Discard rack and restart?",
          "¿Descartar mesa y reiniciar?",
        );
      };
    }
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (paused || !started || (m.ended && !course)) return;
      if (!dialog.hidden && e.code !== "Escape") {
        e.stopImmediatePropagation();
        if (e.code === "Tab") {
          const controls = [
            ...dialog.querySelectorAll<HTMLElement>(
              "button:not(:disabled),select:not(:disabled)",
            ),
          ].filter((el) => el.offsetWidth);
          const first = controls[0],
            last = controls[controls.length - 1];
          if (
            (e.shiftKey && e.target === first) ||
            (!e.shiftKey && e.target === last)
          ) {
            e.preventDefault();
            (e.shiftKey ? last : first).focus();
          }
        }
        return;
      }
      if (e.target === force && e.code === "Space") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) fire();
        return;
      }
      if (e.target === force && e.code === "Escape") {
        force.blur();
        e.stopImmediatePropagation();
        input.edges.add("pause");
        return;
      }
      const focused = e.target;
      if (!dialog.hidden && e.code === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        back();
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
  const observer = new ResizeObserver(() => {
    if (started) {
      view.resize(area, view.dpr, theme);
      dirty = true;
    }
  });
  observer.observe(area);
  return {
    start() {
      started = true;
      const mode = modes[pick(saved.poolMode, modes.length)];
      const skill = pick(saved.poolSkill, levels.length, 1);
      const pending = saved.poolCourse
        ? readCourse(saved.poolCourse === 2)
        : undefined;
      if (pending) {
        openLesson(pending.index, pending.day, !ctx.restart);
      } else {
        const data = !ctx.restart ? rackFor(mode, skill, chosen) : undefined;
        welcome = !ctx.restart && !data && !saved.poolOpen;
        launch(mode, data?.skill ?? skill, data?.seed ?? ctx.seed, data);
        if (welcome) configure();
      }
      if (saved.poolOpen) {
        ctx.save({ poolOpen: 0 });
        configure();
      }
    },
    recordKey: () =>
      m.variant === "eight" ? "best" : "poolRecord_" + m.variant,
    panel,
    back() {
      if (dialog.hidden) return false;
      back();
      return true;
    },
    resize(dpr) {
      view.resize(area, dpr, theme);
      dirty = true;
    },
    update(dt) {
      if (paused) return;
      if (!dialog.hidden) {
        if (input.method === "pad") {
          const choices = [
            ...dialog.querySelectorAll<HTMLElement>(
              "button:not(:disabled),select:not(:disabled)",
            ),
          ].filter((el) => el.offsetWidth);
          const i = choices.indexOf(document.activeElement as HTMLElement);
          const move = Number(input.tap("down")) - Number(input.tap("up"));
          const change = Number(input.tap("right")) - Number(input.tap("left"));
          if (change && choices[i] instanceof HTMLSelectElement) {
            const select = choices[i] as HTMLSelectElement;
            select.selectedIndex =
              (select.selectedIndex + change + select.length) % select.length;
            select.dispatchEvent(new Event("change"));
          } else if (move || change)
            choices[
              (i + (move || change) + choices.length) % choices.length
            ]?.focus();
          if (input.tap("boost")) choices[i]?.click();
        }
        return;
      }
      if (view.advance(dt)) dirty = true;
      if (m.ended) return;
      if (fine && canAim() && !placing) {
        held += dt;
        if (held > 0.23) {
          angle += fine * dt * (held > 0.85 ? 0.4 : 0.085);
          dirty = true;
        }
      }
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
          save(true);
          m.shoot(angle, power);
          status();
        }
        return;
      }
      const x =
          Number(input.down("right") || input.tap("right")) -
          Number(input.down("left") || input.tap("left")),
        y =
          Number(input.down("gas") || input.tap("gas") || input.down("up")) -
          Number(
            input.down("brake") || input.tap("brake") || input.down("down"),
          );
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
          angle += x * dt * (active > 0.38 ? 1.15 : 0.115);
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
      fine = 0;
      adaptLegacyPause(hud, panel);
      dragging = false;
      save();
    },
    resume() {
      paused = false;
      dirty = true;
    },
    destroy() {
      if (started) save();
      observer.disconnect();
      view.clear();
      abort.abort();
      root.remove();
      view.cache = undefined;
    },
    snapshot() {
      return {
        mode: m.mode,
        variant: m.variant,
        scores: m.scores,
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
