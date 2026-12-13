import { type GameContext, type Game } from "../kit/core";
import { Flight, petalTrail } from "./sim";
import { Apiary } from "./art";
export async function create(ctx: GameContext): Promise<Game> {
  const { canvas, hud, t, input, audio } = ctx,
    c = canvas.getContext("2d")!,
    view = new Apiary(c);
  const wardrobe = [0, 12, 42],
    bank = ctx.saved.honey || 0;
  const found = ctx.saved.petals || 0;
  let showPetal = 0;
  let skin = ctx.saved.skin || 0,
    showSecret = 0;
  const run = new Flight(ctx.seed, (s) => {
    if (s === "petal") {
      showPetal = 1.6;
      ctx.save({ petals: found + run.petals });
      audio.tone(660, 880, 0.21, 0.1, "triangle");
      audio.tone(990, 1320, 0.27, 0.1, "sine", 0.11);
      if (!ctx.reducedMotion) view.burst(run.y, "#d7a9ff");
    }
    if (s === "take") {
      const note = 522 * Math.pow(2, [0, 4, 7, 12, 16][run.chain % 5] / 12);
      audio.tone(note * 0.72, note, 0.16, 0.17);
      audio.tone(note * 1.5, note * 1.97, 0.21, 0.071, "triangle", 0.035);
      audio.noise(0.11, 0.097, 3100);
      view.burst(run.y, "#fff780");
    }
    if (s === "secret") showSecret = 1.4;
    if (s === "power" || s === "secret") {
      for (let i = 0; i < 4; i++)
        audio.tone(
          330 * 1.32 ** i,
          490 * 1.32 ** i,
          0.32,
          0.21,
          "triangle",
          i * 0.07,
        );
      audio.noise(0.43, 0.15, 2200);
      view.burst(run.y, "#ffffff");
    }
    if (s === "hit") {
      view.burst(run.y, "#ed4149");
      audio.noise(0.29, 0.33, 740);
    }

    if (s === "hit") audio.tone(180, 64, 0.31);
  });
  hud.innerHTML =
    '<div id="honey"><div class="bee-points"><b></b><span></span></div><div class="bee-intro"></div><div class="bee-meter"><button class="bee-skin"></button><span></span> <progress max="12"></progress></div></div>';
  const title = hud.querySelector("b")!,
    stats = hud.querySelector("span")!,
    info = hud.querySelector(".bee-intro")!,
    progress = hud.querySelector("progress")!;
  let w = 0,
    h = 0,
    press = false,
    held = false,
    pointer: number | null = null,
    clock = 0;
  const meter = hud.querySelector(".bee-meter span")!,
    look = hud.querySelector("button")!;
  progress.setAttribute("aria-label", t("Nectar charge", "Carga de néctar"));
  const looks = wardrobe.map((_, i) => i).filter((i) => wardrobe[i] <= bank);
  if (found >= petalTrail.unlock) looks.push(wardrobe.length);
  if (!looks.includes(skin)) skin = looks[0];
  const count = looks.length;
  const cycle = () => {
    skin = looks[(looks.indexOf(skin) + 1) % count];
    ctx.save({ skin });
    audio.tone(410, 695);
  };
  look.onclick = cycle;
  const scope = new AbortController();
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!input.playing || pointer !== null) return;
      pointer = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
      held = press = true;
    },
    { signal: scope.signal },
  );
  for (const name of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    canvas.addEventListener(
      name,
      (e) => {
        if (e.pointerId !== pointer) return;
        pointer = null;
        held = false;
      },
      { signal: scope.signal },
    );
  return {
    start() {},
    pause() {
      pointer = null;
      held = press = false;
    },
    resume() {},
    destroy() {
      scope.abort();
    },
    resize(dpr) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    },
    snapshot() {
      return {
        score: run.score,
        x: run.x,
        y: run.y,
        life: run.life,
        passed: run.passed,
        honey: run.honey,
        petals: run.petals,
      };
    },
    update(dt) {
      clock += dt;
      showSecret -= dt;
      showPetal -= dt;
      if (!run.active && (input.tap("secondary") || input.tap("right")))
        cycle();
      const rise = input.tap("boost") || press;
      run.step(held || input.down("boost"), rise);
      press = false;
      if (rise) {
        audio.noise(0.095, 0.11, 1180);
        audio.tone(132, 221, 0.139, 0.08, "triangle");
      }
      view.animate(dt, run.y);

      if (run.life <= 0) {
        ctx.save({ honey: (ctx.saved.honey || 0) + run.honey });
        ctx.finish(
          run.score,
          run.honey +
            " " +
            t("honey drops", "gotas de miel") +
            (run.petals
              ? " · " +
                t("Petals", "Pétalos") +
                " " +
                (found + run.petals) +
                (found + run.petals < petalTrail.unlock
                  ? "/" + petalTrail.unlock
                  : "")
              : ""),
        );
      }
    },
    draw() {
      view.draw(run, w, h, ctx.reducedMotion ? 0 : clock, skin);
      look.hidden = run.active;
      look.disabled = count === 1;
      look.textContent =
        count === 1
          ? t("New look at 12 ◆", "Nuevo traje a las 12 ◆")
          : [
              t("Amber", "Ámbar"),
              t("Blossom", "Flor"),
              t("Mint", "Menta"),
              t("Violet", "Violeta"),
            ][skin] + " ↻";
      meter.textContent = run.active
        ? run.power
          ? t("Comet", "Cometa") + " · " + Math.ceil(run.power) + " s"
          : t("Nectar", "Néctar") + " · " + run.nectar + "/" + progress.max
        : bank + " ◆";
      title.textContent = String(run.score).padStart(5, "0");
      stats.textContent = "♥".repeat(run.life) + "  ·  " + run.honey + " ◆";
      info.textContent = run.active
        ? ""
        : t(
            "Hold to fly · Release to dive",
            "Pulsa para subir · Suelta para bajar",
          );
      progress.value = run.power ? run.power * 3 : run.nectar;
      if (run.active)
        info.textContent =
          showSecret > 0
            ? t("Hidden bloom +300", "Flor secreta +300")
            : showPetal > 0
              ? found + run.petals === petalTrail.unlock
                ? t("Violet unlocked!", "¡Violeta disponible!")
                : t("Petals", "Pétalos") +
                  " · " +
                  (found + run.petals) +
                  (found + run.petals < petalTrail.unlock
                    ? "/" + petalTrail.unlock
                    : "")
              : run.cool > 0
                ? t("Ouch!", "¡Ay!")
                : run.power
                  ? t("Golden comet!", "¡Cometa dorado!")
                  : run.chain >= 5
                    ? "×" +
                      Math.min(5, 1 + Math.floor(run.chain / 5)) +
                      " " +
                      t("combo", "racha")
                    : "";
    },
  };
}
