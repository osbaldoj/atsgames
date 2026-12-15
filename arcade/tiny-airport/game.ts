import type { Game, GameContext } from "../kit/core";
import { ensureInteractiveStyle } from "../kit/game-style";
import { Scene, width, height } from "./art";
import { Airport, type Action } from "./sim";
import { lesson, type Lesson } from "./tutorial";
import { dashboard, modal, type Panel } from "./ui";
import { gates, pricing, works } from "./data";
import listing from "./listing.json";
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, t, input, audio, canvas, save, saved, seed, reducedMotion } =
    ctx;
  let a = Airport.restore(saved, seed),
    parked: Airport | undefined,
    guide: Lesson | undefined,
    scene = new Scene(),
    panel: Panel | undefined,
    index = -1,
    notice = "",
    hold = 0,
    report = 0,
    finished = false;
  const root = document.createElement("section"),
    overlay = document.createElement("div");
  root.className = "quick-play at";
  root.style.setProperty("--ink", "#62eed8");
  overlay.className = "at-modal";
  overlay.hidden = true;
  hud.append(root, overlay);
  await ensureInteractiveStyle(listing.id, root);
  const c = canvas.getContext("2d")!;
  let dpr = 1,
    map: HTMLElement,
    rect: DOMRect;
  const measure = () => {
    rect = map.getBoundingClientRect();
  };
  const observer = new ResizeObserver(measure);
  const scope = new AbortController();
  function persist() {
    if (!parked) save(a.save());
  }
  function buttons() {
    return Array.from(
      (panel ? overlay : root).querySelectorAll<HTMLButtonElement>(
        "button:not(:disabled)",
      ),
    );
  }
  function refresh(focus?: string) {
    root.inert = !!panel;
    if (map) observer.unobserve(map);
    const training = !!parked;
    guide =
      (training || !saved.taGuided) && (!panel || panel === "shop")
        ? lesson(a, t, panel === "shop")
        : undefined;
    if (panel === "shop" && !guide?.target.startsWith("build:"))
      guide = undefined;
    root.innerHTML = dashboard(
      a,
      t,
      notice,
      panel ? undefined : guide,
      training,
    );
    map = root.querySelector<HTMLElement>(".at-map")!;
    observer.observe(map);
    measure();
    overlay.hidden = !panel;
    overlay.innerHTML = panel ? modal(a, t, panel, index, guide, training) : "";
    if (guide) {
      for (const button of buttons()) {
        const id = button.dataset.air!;
        if (id === guide.target) {
          button.classList.add("at-target");
          button.setAttribute("aria-describedby", "at-instruction");
        } else if (
          !["dismiss", "menu", "close"].includes(id) &&
          !(
            id.startsWith("gate:") &&
            a.jobs[Number(id.split(":")[1])]?.booked === a.s.hour
          )
        ) {
          button.disabled = true;
        }
      }
    }
    if (panel === "shop" && index >= 0)
      overlay.querySelector(".at-focus")?.scrollIntoView({ block: "nearest" });
    if (focus) {
      const list = buttons(),
        picked = list.find((b) => b.dataset.air === focus) ?? list[0];
      picked?.focus({ preventScroll: true });
    }
  }
  function open(next?: Panel, selection = -1) {
    if (parked && next === "menu") {
      endPractice();
      return;
    }
    panel = next ?? (a.planning ? "deal" : undefined);
    index = selection;
    input.reset();
    refresh();
  }
  function close() {
    if (!panel) return false;
    if (panel === "summary" || panel === "deal") {
      open("menu");
      return true;
    }
    open(a.done ? "summary" : undefined);
    return true;
  }
  function endPractice() {
    if (!parked) return;
    const original = parked;
    parked = undefined;
    replace(original, false);
  }
  function replace(g: Airport, write = true) {
    a = g;
    scene = new Scene();
    hold = report = 0;
    notice = "";
    if (write) persist();
    open(a.done ? "summary" : undefined);
  }
  function updateAct(action: Action) {
    const gate = a.free;
    const r = a.act(action);
    if (!r) return;
    persist();
    panel = undefined;
    report = 0;
    notice = "";
    hold = 0;
    if (action.kind === "accept") {
      if (!reducedMotion) scene.arrive(gate);
      audio.tone(410, 620, 0.13);
      audio.tone(780, 780, 0.13, 0.085, "sine", 0.1);
    } else if (action.kind === "next" && r !== true) {
      if (!reducedMotion) scene.depart(r.out);
      if (r.out.length) {
        notice =
          "+" +
          r.seats +
          t(" passengers", " pasajeros") +
          "   ·   +$" +
          r.pay +
          (r.bonus ? t(" · Contract ✓", " · Contrato ✓") : "");
        audio.noise(0.65, 0.06, 1250);
        audio.tone(225, 690, 0.45, 0.07, "triangle");
        audio.tone(760, 860, 0.12, 0.12, "sine", 0.44);
      } else {
        notice = t(
          "Service in progress · 1 h less",
          "En preparación · 1 h menos",
        );
        audio.tone(440, 530, 0.12);
      }
      if (a.done) report = Math.max(scene.motion, 0.75);
    } else {
      audio.tone(520, 840, 0.21, 0.1, "triangle");
      if (action.kind === "build")
        notice =
          t("Upgrade complete", "Mejora instalada") +
          " · −$" +
          works[action.index].price;
      if (action.kind === "rush")
        notice = t("Express · −1 h", "Exprés · −1 h") + " · −$" + pricing.rush;
      if (action.kind === "retry" || action.kind === "continue") {
        scene = new Scene();
        panel = a.planning ? "deal" : undefined;
        notice = t(...a.day.name);
      }
      if (action.kind === "cancel") scene.motion = 0;
    }
    if (notice) hold = 2.2;
    refresh();
  }
  function click(cmd: string) {
    if (!input.playing || finished || (!panel && a.done)) return;
    const [id, raw] = cmd.split(":"),
      i = Number(raw);
    if (id === "practice") {
      parked = a;
      replace(new Airport(seed));
      return;
    }
    if (id === "dismiss") {
      if (parked) endPractice();
      else {
        save({ taGuided: 1 });
        open();
      }
      return;
    }
    if (id === "close") {
      close();
      return;
    }
    if (id === "mode") {
      const challenge = !!i;
      if (challenge === a.challenge) {
        close();
        return;
      }
      persist();
      replace(Airport.restore(saved, seed, challenge));
      return;
    }
    if (id === "exit") {
      ctx.quit?.();
      return;
    }
    if (id === "end") {
      // Consume a finished run once. Preserve the other mode and its progress.
      save({ ...new Airport(seed, a.challenge).save(), decisions: 0 });
      overlay.hidden = true;
      finished = true;
      ctx.finish(
        a.score,
        (a.challenge
          ? t("850 challenge", "Reto 850")
          : t("7 days", "7 jornadas")) +
          " · " +
          (a.s.stars + a.grade) +
          " ★ · " +
          a.score +
          t(" passengers", " pasajeros"),
        true,
      );
      return;
    }
    if (id === "fresh") {
      replace(new Airport(ctx.seed, a.challenge));
      return;
    }
    if (id === "reset") {
      open(a.complete ? "new" : "reset");
      return;
    }
    if (id === "menu" || id === "help" || id === "day" || id === "shop") {
      open(id);
      return;
    }
    if (id === "gate") {
      if (i >= a.capacity) open("shop", i - 1);
      else if (a.jobs[i]) open("gate", i);
      else {
        const first = buttons().find((b) =>
          b.dataset.air?.startsWith("flight:"),
        );

        notice = t("Choose a flight below", "Elige un vuelo en el panel");
        hold = 1.8;
        refresh(first?.dataset.air);
      }
      return;
    }
    if (id === "flight") {
      updateAct({ kind: "accept", index: i });
      return;
    }
    if (id === "sign" || id === "rush" || id === "cancel" || id === "build") {
      updateAct({ kind: id, index: i });
      return;
    }
    if (id === "next" || id === "continue" || id === "retry")
      updateAct({ kind: id });
  }
  const route = (e: Event) => {
    const command = (e.target as HTMLElement).closest<HTMLElement>("[data-air]")
      ?.dataset.air;
    if (command) click(command);
    else if (e.target === overlay) close();
  };
  for (const elm of [root, overlay])
    elm.addEventListener("click", route, { signal: scope.signal });
  root.addEventListener(
    "click",
    (e) => {
      if (e.target !== map || panel || a.done || !input.playing) return;
      const i = Math.floor(((e.clientX - rect.x) / rect.width) * gates.length);
      if (
        i >= 0 &&
        i < gates.length &&
        e.clientY > rect.top + rect.height * 0.4
      )
        root
          .querySelector<HTMLButtonElement>('[data-air="gate:' + i + '"]')
          ?.click();
    },
    { signal: scope.signal },
  );
  function keys() {
    if (input.tap("secondary")) {
      if (!close()) open("menu");
      return;
    }
    const dir =
      Number(input.tap("down") || input.tap("brake") || input.tap("right")) -
      Number(input.tap("up") || input.tap("gas") || input.tap("left"));
    const confirm = input.tap("boost") || input.tap("ok");
    if (!dir && !confirm) return;
    const list = buttons(),
      active = list.indexOf(document.activeElement as HTMLButtonElement);
    if (dir && list.length) {
      list[active < 0 ? 0 : (active + dir + list.length) % list.length].focus();
      return;
    }
    if (confirm) {
      let target: HTMLButtonElement | undefined = list[active];
      if (!target && guide)
        target = list.find((el) => el.dataset.air === guide?.target);
      if (!target && !panel)
        target =
          list.find((el) => el.dataset.air?.startsWith("flight:")) ??
          list.find((el) => el.dataset.air === "next");

      (target ?? list[0])?.click();
    }
  }
  function draw() {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.save();
    c.beginPath();
    c.roundRect(rect.x, rect.y, rect.width, rect.height, 14);
    c.clip();
    const sx = rect.width / width,
      sy = rect.height / height;
    c.translate(rect.left, rect.top);
    // Size the coastal panorama to the actual gate strip in both orientations.
    c.scale(sx, sy);
    scene.paint(c, a, reducedMotion);
    c.restore();
  }
  const migrated = !saved.taVersion && saved.campaign === 1 && a.challenge;
  if (ctx.restart) {
    if (a.complete) a = new Airport(seed, a.challenge);
    else a.act({ kind: "retry" });
    persist();
  } else if (migrated) persist();
  open(migrated && !ctx.restart ? "welcome" : a.done ? "summary" : undefined);
  return {
    start() {
      draw();
    },
    resize(d) {
      dpr = d;
      canvas.width = canvas.clientWidth * d;
      canvas.height = canvas.clientHeight * d;
      measure();
    },
    update(dt) {
      if (finished) return;
      keys();
      if (panel) return;
      scene.step(dt);
      if (hold > 0 && (hold -= dt) <= 0) {
        notice = "";
        map.querySelector(".at-receipt")?.remove();
      }
      if (report > 0 && (report -= dt) <= 0) open("summary");
    },
    pause() {},
    resume() {
      measure();
    },
    back() {
      if (close()) return true;
      if (!parked) return false;
      endPractice();
      return true;
    },
    recordKey: () => (a.challenge ? "best" : "careerBest"),
    panel(host, kind, resume) {
      const restart = host.querySelector<HTMLButtonElement>("#restart")!;
      restart.textContent =
        kind === "paused"
          ? t("Restart shift", "Reiniciar jornada")
          : t("Play again", "Volver a jugar");
      if (kind === "paused") {
        const menu = document.createElement("button");
        restart.hidden = !!parked;
        menu.textContent = parked
          ? t("Back to my game", "Volver a mi partida")
          : t("Game menu", "Menú del juego");
        menu.onclick = () => {
          resume();
          open("menu");
        };
        restart.before(menu);
      }
    },
    draw,
    destroy() {
      observer.disconnect();
      scope.abort();
      root.remove();
      overlay.remove();
      scene.bg = undefined;
    },
    snapshot() {
      return {
        ...a.s,
        score: a.score,
        active: true,
        moves: a.s.moves,
        turn: a.s.moves,
        customPoster: true,
        over: finished,
        area: [rect.x, rect.y, rect.width / width],
        jobs: a.jobs,
        mode: a.challenge,
        panel,
        goal: a.day.goal,
      };
    },
  };
}
