import type { Game, GameContext } from "../kit/core";
import { Stack, districts, margin, height } from "./sim";
import { Skyline } from "./view";
export async function create(ctx: GameContext): Promise<Game> {
  const { input, t, hud, canvas, audio } = ctx,
    s = new Stack(ctx.seed),
    view = new Skyline(canvas, s);
  let fall = 0;
  hud.innerHTML =
    '<div class="tower"><div id="tally"></div><div id="gust"></div><div id="tmsg"></div><button id="dropFloor"></button></div>';
  const label = hud.querySelector("#tally")!,
    wind = hud.querySelector("#gust")!,
    msg = hud.querySelector("#tmsg")!,
    button = hud.querySelector<HTMLButtonElement>("#dropFloor")!;
  const alignment = t("Drop now!", "¡Suelta ya!");
  const dropLabel = t("Drop floor", "Soltar piso");
  button.setAttribute("aria-label", dropLabel);
  function ui() {
    const floors = s.count - (s.failed ? 1 : 0);
    label.innerHTML =
      "<b>" +
      floors +
      " " +
      (floors === 1 ? t("floor", "piso") : t("floors", "pisos")) +
      "</b> · " +
      s.score +
      "<br>" +
      districts[s.district].name[+t("0", "1")] +
      (s.level ? " · " + t("Magnet", "Imán") + " " + s.level : "");
    button.hidden = !!s.failed;
    const balance = margin(s.pieces);
    wind.textContent = s.failed
      ? ""
      : (balance.worst < 0.42 ? t("⚠ Balance ", "⚠ Equilibrio ") : "") +
        (Math.abs(s.gust) > 0.05
          ? (s.gust > 0 ? "→" : "←") +
            " " +
            Math.round(Math.abs(s.gust) * 40) +
            " km/h"
          : "");
    button.textContent =
      input.method === "pad" ? t("A · Drop", "A · Soltar") : dropLabel;
  }
  function drop() {
    if (input.playing && s.drop()) audio.tone(760, 120, 0.3, 0.13, "triangle");
  }
  const scope = new AbortController();
  button.onpointerdown = drop;
  button.onclick = (e) => {
    if (e.detail === 0) drop();
  };
  canvas.addEventListener("pointerdown", drop, { signal: scope.signal });
  return {
    start() {
      ui();
    },
    update(dt) {
      if (input.tap("boost") || input.tap("ok")) drop();
      if (s.failed) {
        fall += dt;
        if (fall > 1.55) {
          ctx.save({ floors: Math.max(s.count - 1, ctx.saved.floors || 0) });
          ctx.finish(s.score, s.count - 1 + " " + t("floors", "pisos"));
        }
        return;
      }
      if (s.step(dt)) {
        const mass = s.top.mass;
        audio.tone(195 / mass, 64 / mass, 0.24, 0.23, "triangle");
        audio.noise(0.24, 0.18, 1120 / mass);
        if (!ctx.reducedMotion)
          view.dust.burst(s.top.x, s.count * height, !!s.failed, s.perfect);
        if (s.failed) {
          audio.noise(1.36, 0.24, 840);
          for (let i = 0; i < 8; i++)
            audio.tone(
              120 + Math.sin(i) * 33,
              34,
              0.24,
              0.16,
              "triangle",
              0.13 * i,
            );
        } else if (s.perfect) {
          const pitch = [330, 370, 416, 495, 554, 660][(s.combo - 1) % 6];
          audio.tone(pitch, pitch, 0.18, 0.15, "sine", 0.04);
          audio.tone(pitch * 1.5, pitch * 2, 0.19, 0.06, "sine", 0.13);
        }
        msg.textContent = s.failed
          ? t("Collapse", "Derrumbe")
          : s.perfect
            ? t("Perfect!", "¡Perfecto!") + " ×" + s.combo
            : s.kind === 1
              ? t("Heavy floor", "Piso pesado")
              : s.kind === 2
                ? t("Light floor", "Piso ligero")
                : "";
        ui();
      }
    },
    draw(dt) {
      const aligned =
        !s.failed &&
        s.flight < 0 &&
        s.cool <= 0 &&
        Math.abs(s.predicted - s.top.x) < s.tolerance;
      button.classList.toggle("aligned", aligned);
      const next = aligned
        ? alignment
        : input.method === "pad"
          ? t("A · Drop", "A · Soltar")
          : dropLabel;
      if (button.textContent !== next) button.textContent = next;
      view.draw(dt, fall);
    },
    resize(n) {
      view.resize(n);
    },
    pause() {},
    resume() {},
    destroy() {
      scope.abort();
      view.destroy();
    },
    snapshot: () => ({
      count: s.count,
      score: s.score,
      x: s.predicted,
      top: s.top.x,
      flight: s.flight,
      ready: s.cool <= 0 && s.flight < 0,
      failed: s.failed,
    }),
  };
}
