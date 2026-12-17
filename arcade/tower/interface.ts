import { rateButton } from "../kit/rate";
import type { GameContext } from "../kit/core";
import {
  remix,
  zones,
  perZone,
  stageCount,
  blueprint,
  stageSeed,
} from "./plans";
import { savedRun, starKey } from "./journal";
import type { Stack } from "./sim";

export function controls(ctx: GameContext) {
  const { hud, t } = ctx;
  hud.innerHTML = `<section class="tower">
 <header><button id="towerMenu" aria-label="${t("Game menu", "Menú del juego")}">☰</button><div id="tally"></div></header>
 <div class="tw-brief"><span id="area"></span><span id="objective"></span></div>
 <div class="tw-info"><span id="piece"></span><span id="gust"></span></div>
 <div id="tmsg" role="status"></div>
 <div class="tw-dock">
 <div class="tw-guide"><b></b><button id="skipTip">${t("Skip", "Omitir")}</button></div>
 <div class="tw-scale" aria-hidden="true"><i></i><em></em><strong></strong></div>
 <div class="tw-actions"><button id="dropFloor"></button><button id="towerBrake"></button></div>
 </div></section>`;
  const get = <T extends HTMLElement = HTMLElement>(sel: string) =>
    hud.querySelector<T>(sel)!;
  const root = get(".tower"),
    drop = get<HTMLButtonElement>("#dropFloor"),
    brake = get<HTMLButtonElement>("#towerBrake"),
    menu = get<HTMLButtonElement>("#towerMenu"),
    skip = get<HTMLButtonElement>("#skipTip"),
    scale = get(".tw-scale"),
    tip = get(".tw-guide b"),
    message = get("#tmsg");
  let label = "",
    lastMethod = "",
    notice = 0;
  function update(s: Stack, teaching: boolean) {
    const district = zones[s.district].name[+t("0", "1")];
    const work = s.plan;
    get("#area").textContent =
      (s.stage === remix ? t("Mix", "Mezcla") : work ? "#" + s.stage : "") +
      (work ? " · " : "") +
      district;
    get("#objective").textContent = work
      ? "◎ " +
        (s.hits >= work.minimum ? "✓ " + s.hits : s.hits + "/" + work.minimum)
      : ctx.dailyTarget
        ? t("Goal ", "Meta ") + ctx.dailyTarget
        : t("Best ", "Récord ") + (ctx.saved.floors ?? 0);
    get("#tally").innerHTML =
      `<b>${s.built}${work ? "/" + work.floors : ""} ${s.built === 1 ? t("floor", "piso") : t("floors", "pisos")}</b><span>${s.score} pts</span>`;
    get("#piece").textContent = [
      t("Standard", "Normal"),
      t("Heavy", "Pesado"),
      t("Light", "Ligero"),
    ][s.kind];
    get("#gust").textContent =
      Math.abs(s.gust) < 0.05
        ? t("Calm", "Calma")
        : (s.gust > 0 ? "→ " : "← ") +
          Math.round(Math.abs(s.gust) * 40) +
          " km/h";
    root.dataset.zone = String(s.district);
    root.classList.toggle("tw-end", s.done);
    brake.disabled = !!s.slow || !s.charges || s.done || s.flight >= 0;
    brake.textContent = s.slow
      ? t("Slowed", "Frenado")
      : (ctx.input.method === "pad" ? "X · " : "") +
        t("Brake", "Freno") +
        " ×" +
        s.charges;
    drop.hidden = s.done;
    if (s.done) return;
    skip.hidden = !teaching;
    const text = teaching
      ? [
          t("Match the diamond, then drop", "Alinea el rombo y suelta"),
          t(
            "Line up both marks for a combo",
            "Junta las marcas para encadenar",
          ),
          t("Brake slows the next swing", "Frena para apuntar con calma"),
          t("The marker includes wind drift", "La marca ya compensa el viento"),
          t("Red means the tower will tip", "En rojo la torre se cae"),
        ][s.count]
      : undefined;
    tip.textContent =
      text ??
      (work
        ? t("Hit the gold marks", "Acierta en las marcas doradas")
        : s.level
          ? t("Magnet ", "Imán ") + s.level
          : "");
    const pct = (x: number) => Math.max(0, Math.min(100, 50 + x * 7.9)) + "%";
    scale.style.setProperty("--left", pct(s.safe.left));
    scale.style.setProperty("--right", pct(s.safe.right));
    scale.style.setProperty("--goal", pct(s.target));
    scale.style.setProperty("--window", s.tolerance * 15.8 + "%");
    label = "";
    lastMethod = ctx.input.method;
  }
  function tell(text: string, duration = 1.1) {
    message.textContent = text;
    notice = duration;
  }
  function draw(s: Stack, dt: number, teaching: boolean) {
    if (notice > 0 && (notice -= dt) <= 0) message.textContent = "";
    if (s.done) return;
    if (lastMethod !== ctx.input.method) update(s, teaching);
    const aligned = s.ready && s.aligned && s.stable;
    const mode = !s.ready
      ? "flight"
      : !s.stable
        ? "risk"
        : aligned
          ? "aligned"
          : "ready";
    if (mode !== label) {
      label = mode;
      root.dataset.signal = mode;
      drop.classList.toggle("aligned", aligned);
      drop.textContent =
        mode === "flight"
          ? t("Landing…", "Bajando…")
          : aligned
            ? t("Drop now!", "¡Suelta ya!")
            : mode === "risk"
              ? t("Risk · Wait", "Riesgo · Espera")
              : ctx.input.method === "pad"
                ? t("A · Drop", "A · Soltar")
                : t("Drop floor", "Soltar piso");
    }
    scale.style.setProperty("--pos", 50 + s.predicted * 7.9 + "%");
  }
  return { root, drop, brake, menu, skip, update, tell, draw };
}

export function districtMenu(
  ctx: GameContext,
  s: Stack,
  choose: (n: number, newSeed?: boolean) => void,
  resume: () => void,
  teach: () => void,
) {
  const { t, saved } = ctx;
  let zone = s.plan?.district ?? s.district;
  const dialog = document.createElement("dialog");
  dialog.className = "tw-menu";
  dialog.setAttribute("aria-labelledby", "tw-title");
  const text = (n: number) => zones[n].name[+t("0", "1")];
  const starTotal = Array.from(
    { length: stageCount },
    (_, i) => saved[starKey(i + 1)] || 0,
  ).reduce((a, b) => a + b, 0);
  function render() {
    const entries = Array.from({ length: perZone }, (_, i) => {
      const stage = zone * perZone + i + 1,
        plan = blueprint(stage, stageSeed(stage)),
        stars = saved[starKey(stage)] || 0;
      const progress = stage === s.stage ? s : savedRun(stage);
      return `<button data-stage="${stage}" aria-current="${stage === s.stage}"><b>${stage}</b>
 <small>${progress?.built ? progress.built + "/" : ""}${plan.floors} ${t("floors", "pisos")} · ◎ ${plan.minimum}</small><span>${"★".repeat(stars) + "☆".repeat(3 - stars)}</span></button>`;
    });
    dialog.innerHTML = `<header><h2 id="tw-title">Tower Builder</h2><b>★ ${starTotal}/${stageCount * 3}</b></header>
 <button id="towerContinue">${t("Continue", "Continuar")} · ${text(s.district)} · ${s.built}</button>${rateButton(t)}
 <div class="tw-modes"><button data-stage="0">${t("Endless", "Sin fin")}</button><button data-stage="${remix}">${t("Shuffle", "Mezcla")}</button><button id="towerTeach">${t("Guide", "Guía")}</button></div>
 <nav><button data-dir="-1" aria-label="${t("Previous district", "Distrito anterior")}">‹</button><strong>${text(zone)} · ${zone + 1}/${zones.length}</strong><button data-dir="1" aria-label="${t("Next district", "Distrito siguiente")}">›</button></nav>
 <div class="tw-jobs">${entries.join("")}</div>
 <p>${t("Finish the tower with enough bullseyes ◎. Extra stars for hitting every mark and for building without brakes.", "Termina la torre con los aciertos ◎ pedidos. Gana estrellas extra por acertar todas las marcas y por construir sin freno.")}</p>
 ${s.stage === remix ? `<button id="newPlan">${t("New blueprint", "Otro plano")}</button>` : ""}`;
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    resume();
  };
  dialog.onclick = (e) => {
    const b = (e.target as Element).closest("button");
    if (!b) return;
    if (b.dataset.dir) {
      zone = (zone + Number(b.dataset.dir) + zones.length) % zones.length;
      render();
      dialog
        .querySelector<HTMLButtonElement>('[data-dir="' + b.dataset.dir + '"]')
        ?.focus();
    } else if (b.dataset.stage !== undefined) choose(Number(b.dataset.stage));
    else if (b.id === "towerContinue") resume();
    else if (b.id === "towerTeach") teach();
    else if (b.id === "newPlan") choose(remix, true);
  };
  render();
  return dialog;
}

export function confirmReset(
  parent: HTMLElement,
  ctx: GameContext,
  accept: () => void,
  leaving = false,
) {
  const { t } = ctx,
    d = document.createElement("dialog");
  d.className = "tw-menu tw-confirm";
  d.innerHTML = `<h2>${leaving ? t("Leave challenge?", "¿Salir del reto?") : t("Start over?", "¿Empezar de nuevo?")}</h2><p>${leaving ? t("Reopen this challenge to resume your tower.", "Vuelve a abrir este reto para continuar la torre.") : t("This tower will be replaced. Keep your stars and records.", "Se borrará esta torre. Conservas las estrellas y los récords.")}</p>
 <div class="tw-modes"><button id="towerKeep">${t("Cancel", "Cancelar")}</button><button id="towerReset">${leaving ? t("Leave", "Salir") : t("Start over", "Reiniciar")}</button></div>`;
  parent.append(d);
  d.onclose = () => d.remove();
  d.querySelector<HTMLButtonElement>("#towerKeep")!.onclick = () => d.close();
  d.querySelector<HTMLButtonElement>("#towerReset")!.onclick = () => {
    d.close();
    accept();
  };
  d.showModal();
  return d;
}
