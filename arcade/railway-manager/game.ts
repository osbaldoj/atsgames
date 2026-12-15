import type { Game, GameContext } from "../kit/core";
import { ensureInteractiveStyle } from "../kit/game-style";
import { Dispatch, actions, shifts, trains, type Order } from "./dispatch";
import { Play } from "./classic";
import { Valley, width, height } from "./valley";
import { dashboard, sheet, target, type Panel } from "./ui";
import listing from "./listing.json";

let showMenu = false;
export async function create(ctx: GameContext): Promise<Game> {
  const { canvas, hud, input, saved, save, t, audio, seed, reducedMotion } =
    ctx;
  const root = document.createElement("section"),
    overlay = document.createElement("div");
  root.className = "quick-play rm";
  root.classList.toggle("rm-reduced", reducedMotion);
  root.style.setProperty("--ink", "#ffcd61");
  overlay.className = "rm-modal";
  overlay.hidden = true;
  hud.append(root, overlay);
  await ensureInteractiveStyle(listing.id, root);
  const c = canvas.getContext("2d")!,
    scope = new AbortController();
  let d = Dispatch.restore(saved),
    parked: Dispatch | undefined,
    classic: Play | undefined;
  let valley = new Valley(),
    panel: Panel | undefined,
    rect: DOMRect,
    map: HTMLElement,
    dpr = 1,
    done = false,
    step = -1;
  const resize = () => {
    rect = map.getBoundingClientRect();
  };
  // Changes in orientation and in the height of the desk can happen between
  // frames. Re-align the map before the browser paints the station labels.
  function fit() {
    const w = Math.floor(canvas.clientWidth * dpr),
      h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    resize();
    draw();
  }
  const observer = new ResizeObserver(fit);
  observer.observe(canvas);
  const buttons = () =>
    Array.from(
      (panel ? overlay : root).querySelectorAll<HTMLButtonElement>(
        "button:enabled",
      ),
    );
  function persist() {
    if (parked) return;
    save({
      ...d.save(),
      rmClassic: 0,
      decisions: Math.max(
        saved.campaign ? saved.turn : 0,
        d.history.length,
        d.index ? 1 : 0,
      ),
    });
  }
  function loadClassic(restart = false) {
    if (restart)
      save({ campaign: 0, decisions: d.index || d.history.length ? 1 : 0 });
    const play = new Play(seed, t, "#ffd576");
    play.init(saved, (values) =>
      save({
        ...values,
        rmClassic: 1,
        decisions: Math.max(
          values.decisions,
          d.index || d.history.length ? 1 : 0,
        ),
      }),
    );
    play.sound = (pitch) => audio.tone(pitch * 0.8, pitch, 0.12);
    classic = play;
    save({ rmClassic: 1 });
    refresh();
  }
  // An order is committed once on departure. Keep its controls and tutorial
  // visible until arrival so a second tap cannot dispatch the next train.
  function arrive() {
    const late = d.last.some((r) => r.late);
    if (late) {
      audio.tone(310, 196, 0.17, 0.08, "triangle");
      audio.tone(196, 138, 0.21, 0.07, "triangle", 0.15);
    } else {
      audio.tone(660, 660, 0.14, 0.06, "sine");
      audio.tone(880, 880, 0.2, 0.055, "sine", 0.1);
      if (d.last.length === 2 || step === 2)
        audio.tone(1100, 1100, 0.2, 0.05, "sine", 0.19);
    }
  }
  function depart(order: Order, approach: boolean) {
    input.reset();
    const pair = order === "loop";
    audio.noise(0.14, 0.032, 940);
    audio.tone(pair ? 420 : 340, pair ? 650 : 440, 0.145, 0.07, "triangle");
    if (pair) audio.tone(480, 720, 0.16, 0.06, "triangle", 0.15);
    if (reducedMotion) {
      if (!approach) arrive();
      refresh();
      return;
    }
    if (panel) {
      panel = undefined;
      overlay.hidden = true;
      overlay.replaceChildren();
      root.inert = false;
    }
    valley.play(d, approach);
    root.classList.add("rm-moving");
    for (const b of buttons()) {
      const cmd = b.dataset.rail;
      if (cmd === "menu" || cmd === "dismiss") continue;
      b.disabled = true;
      b.classList.toggle(
        "rm-sent",
        cmd === order || (pair && b.classList.contains("rm-card")),
      );
    }
    const status = map.querySelector<HTMLElement>(".rm-receipt")!;
    const run = valley.sequence[0];
    status.textContent = approach
      ? t("Approaching signal", "Hasta la señal")
      : pair
        ? t("⇄ Both crossing", "⇄ Cruzan ambos")
        : t(...trains[run.type].name) +
          (run.side ? " ← " : " → ") +
          t("Crossing", "En tránsito");
    status.dataset.late = "false";
    const message = root.querySelector<HTMLElement>("#rm-message");
    if (message) {
      message.dataset.previous = message.textContent ?? "";
      const cue = document.createElement("span");
      cue.textContent = approach
        ? t(
            "The freight will wait at the signal.",
            "La carga esperará junto a la señal.",
          )
        : t(
            "Green signal. Watch the train cross the bridge.",
            "Señal verde. El tren está cruzando el puente.",
          );
      message.replaceChildren(cue);
    }
  }
  function refresh(next?: Panel) {
    valley.sequence = [];
    root.classList.remove("rm-moving");
    panel =
      next ??
      (!classic && d.finished && !valley.sequence.length
        ? "results"
        : undefined);
    input.reset();
    if (map) observer.unobserve(map);
    root.inert = !!panel;
    root.classList.toggle("rm-classic", !!classic);
    step =
      !classic && !panel && (parked || !saved.rmGuide) ? d.tutorialStep : -1;
    if (classic) {
      root.innerHTML = `<div class="rm-header"><button class="rm-brand" data-rail="return">‹ ${t("Dispatch", "Despacho")}</button></div><div class="rm-stats"><span>${classic.status}</span> <strong>${classic.score}</strong></div><div class="well"><div class="rm-map"></div></div><div class="rm-desk">${classic.hint}</div>`;
    } else root.innerHTML = dashboard(d, t, step, !!parked);
    overlay.hidden = !panel;
    overlay.innerHTML = panel
      ? sheet(d, t, panel, saved.campaign ? saved.day : 0)
      : "";
    if (panel)
      overlay
        .querySelector<HTMLButtonElement>("button:enabled")
        ?.focus({ preventScroll: true });
    if (step >= 0)
      for (const b of buttons()) {
        const cmd = b.dataset.rail!;
        if (cmd === target[step]) {
          b.classList.add("rm-target");
          b.setAttribute("aria-describedby", "rm-message");
        } else if (!["menu", "dismiss"].includes(cmd)) b.disabled = true;
      }
    map = root.querySelector<HTMLElement>(".rm-map")!;
    observer.observe(map);
    resize();
  }
  function leavePractice() {
    if (!parked) return;
    d = parked;
    parked = undefined;
    valley = new Valley();
    refresh();
  }
  function back() {
    if (panel && panel !== "results") {
      refresh(panel === "help" || panel === "restart" ? "menu" : undefined);
      return true;
    }
    if (parked) {
      leavePractice();
      return true;
    }
    if (classic) {
      classic = undefined;
      persist();
      refresh("menu");
      return true;
    }
    return false;
  }
  function click(cmd: string) {
    if (!input.playing || done) return;
    if (valley.sequence.length && cmd !== "menu" && cmd !== "dismiss") return;
    if (!panel && d.finished && !classic && cmd !== "menu") return;
    if (cmd === "return" || cmd === "close") {
      back();
      return;
    }
    if (cmd === "menu" && parked) {
      leavePractice();
      return;
    }
    if (cmd === "dismiss") {
      if (parked) leavePractice();
      else {
        save({ rmGuide: 1 });
        refresh();
      }
      return;
    }
    if (cmd === "practice") {
      parked = d;
      d = new Dispatch();
      valley = new Valley();
      refresh();
      return;
    }
    if (cmd === "quit") {
      ctx.quit?.();
      return;
    }
    if (cmd === "classic") {
      loadClassic();
      return;
    }
    if (
      cmd === "table" ||
      cmd === "menu" ||
      cmd === "help" ||
      cmd === "restart"
    ) {
      refresh(cmd);
      return;
    }
    if (cmd === "offer") {
      refresh("cargo");
      return;
    }
    if (cmd === "end" && d.won && d.index === shifts.length - 1) {
      done = true;
      overlay.hidden = true;
      save({
        ...new Dispatch().save(),
        decisions: saved.campaign ? saved.turn : 0,
      });
      ctx.finish(
        d.score,
        d.medals + d.stars + " / " + shifts.length * 3 + " ★ · $" + d.score,
        true,
      );
      return;
    }
    if (cmd === "undo" || cmd === "retry" || cmd === "next") {
      d = cmd === "undo" ? d.undo() : cmd === "retry" ? d.restart() : d.next();
      valley = new Valley();
    } else {
      if (!actions.includes(cmd as Order)) return;
      const approach = !d.launched;
      if (!d.act(cmd as Order)) return;
      persist();
      depart(cmd as Order, approach);
      return;
    }
    persist();
    refresh();
  }
  const handle = (event: MouseEvent) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-rail]",
    );
    if (button && !button.disabled) {
      click(button.dataset.rail!);
      return;
    }
    if (panel || !input.playing || !map.contains(event.target as Node)) return;
    if (classic) {
      classic.pointer(
        "start",
        ((event.clientX - rect.left) * 360) / rect.width,
        ((event.clientY - rect.top) * 408) / rect.height,
      );
      refresh();
    } else {
      const x = (event.clientX - rect.left) / rect.width,
        y = (event.clientY - rect.top) / rect.height;
      const fromWest = x < 0.5;
      if (
        valley.sequence.length ||
        (fromWest
          ? x > 0.4 || y < 0.23 || y > 0.57
          : x < 0.6 || y < 0.43 || y > 0.82)
      )
        return;
      root
        .querySelector<HTMLButtonElement>(
          '[data-rail="' + (fromWest ? "west" : "east") + '"]',
        )
        ?.click();
    }
  };
  for (const host of [root, overlay])
    host.addEventListener("click", handle, { signal: scope.signal });
  function keys() {
    if (input.tap("secondary")) {
      if (!back()) refresh("menu");
      return;
    }
    const dir =
      Number(input.tap("right") || input.tap("brake") || input.tap("down")) -
      Number(input.tap("left") || input.tap("gas") || input.tap("up"));
    const ok = input.tap("ok") || input.tap("boost");
    if ((!dir && !ok) || valley.sequence.length) return;
    const list = buttons(),
      i = list.indexOf(document.activeElement as HTMLButtonElement);
    if (dir) {
      list[i < 0 ? 0 : (i + dir + list.length) % list.length]?.focus();
      return;
    }
    const selected =
      list[i] ??
      list.find((b) => b.classList.contains("rm-target")) ??
      (!panel
        ? list.find((b) => b.classList.contains("rm-card"))
        : undefined) ??
      list[0];
    selected?.click();
  }
  if (saved.rmClassic === 1) loadClassic(!!ctx.restart);
  else {
    if (ctx.restart) {
      d = d.restart();
      persist();
    }
    const migrated = saved.campaign === 1 && !saved.rmVersion;
    if (migrated) persist();
    refresh(migrated ? "welcome" : undefined);
  }
  if (showMenu) {
    showMenu = false;
    classic = undefined;
    refresh("menu");
  }
  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    c.save();
    c.translate(rect.x, rect.y);
    c.beginPath();
    c.roundRect(0, 0, rect.width, rect.height, 14);
    c.clip();
    if (classic) {
      c.scale(rect.width / 360, rect.height / 408);
      classic.paint(c);
    } else {
      c.scale(rect.width / width, rect.height / height);
      valley.paint(c, d);
    }
    c.restore();
  }
  return {
    start() {
      draw();
    },
    resize(scale) {
      dpr = scale;
      fit();
    },
    draw,
    update(dt) {
      if (done) return;
      if (classic) {
        if (classic.over) {
          done = true;
          ctx.finish(classic.score, classic.status, classic.won);
          return;
        }
        if (panel) {
          keys();
          return;
        }
        if (input.tap("secondary")) {
          back();
          return;
        }
        for (const [key, cmd] of [
          ["gas", "up"],
          ["brake", "down"],
          ["left", "left"],
          ["right", "right"],
          ["ok", "ok"],
          ["boost", "boost"],
        ] as const)
          if (input.tap(key)) {
            classic.key(cmd);
            refresh();
          }
        classic.step(dt);
        return;
      }
      keys();
      if (!panel && !reducedMotion) {
        const moving = valley.sequence.length > 0;
        valley.step(dt);
        if (moving && !valley.sequence.length) {
          if (!valley.approach) arrive();
          refresh();
        }
      }
    },
    back,
    pause() {},
    resume() {
      resize();
    },
    panel(host, kind, resume) {
      if (kind === "end") {
        const home = document.createElement("button");
        home.textContent = t("Game menu", "Menú del juego");
        home.onclick = () => {
          showMenu = true;
          ctx.openGameMenu?.();
        };
        if (ctx.openGameMenu) host.querySelector("#restart")?.after(home);
        return;
      }
      const restart = host.querySelector<HTMLButtonElement>("#restart")!;
      restart.hidden = !!parked;
      if (!classic && !parked && d.history.length) {
        restart.onclick = () => {
          resume();
          refresh("restart");
        };
      } else if (classic && saved.turn) {
        const reset = restart.onclick;
        restart.onclick = (e) => {
          if (restart.dataset.confirm) reset?.call(restart, e);
          else {
            restart.dataset.confirm = "true";
            restart.textContent = t("Confirm restart", "Confirmar reinicio");
          }
        };
      }
      if (!classic) restart.textContent = t("Restart shift", "Reiniciar turno");
      const menu = document.createElement("button");
      menu.id = "rmHome";
      menu.textContent = parked
        ? t("My game", "Mi partida")
        : t("Game menu", "Menú del juego");
      menu.onclick = () => {
        resume();
        if (classic) back();
        else click("menu");
      };
      restart.before(menu);
    },
    recordKey: () => (classic ? "best" : "dispatchBest"),
    destroy() {
      observer.disconnect();
      scope.abort();
      root.remove();
      overlay.remove();
    },
    snapshot: () => ({
      active: true,
      over: done,
      score: classic?.score ?? d.score,
      moves: d.history.length,
      turn: d.history.length,
      area: [rect.x, rect.y, rect.width / width],
      customPoster: true,
      step,
      panel,
      ...d.save(),
      punctual: d.punctual,
      clock: d.slots,
      classic: classic?.s,
    }),
  };
}
