import { rateButton } from "../kit/rate";
import { bodies } from "./body";
import type { DriveAudio } from "./audio";
import type { WebGLRenderer } from "three";
import type { GameContext } from "../kit/core";
import { cars } from "./garage";
import {
  active,
  catalog,
  categories,
  cost,
  design,
  labels,
  quote,
  requirement,
  slots,
  stock,
  tint,
  type Part,
} from "./custom";
import { Studio } from "./studio";

const symbols = [
  "M5 5l3-3 10 10-7 7-9-9 5-5M3 12h14m3 3q-4 6 0 6t0-6",
  "M3 19 10 5h4L7 19zm8 0 7-14h3l-7 14z",
  "M12 3a9 9 0 1 0 .01 0M12 11V4m0 7 7-2m-7 2-7-2m7 2 5 8m-5-8-5 8",
  "M2 16v-4l5-1 4-4h6l3 5 2 1v3h-2m-5 0H9m-1-1a2 2 0 1 0 0 1m11-1a2 2 0 1 0 0 1M17 6h5",
  "M13 5c-13 1-13 13 0 14zM16 7l6-2m-6 7h6m-6 5 6 2",
  "M14 2 4 4q8 12-5 16c2-4 0-7-2-9 0 3-2 4-2 8Q-1 16 7 6l1 5q6-4 6-9z",
];
function icon(i: number) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
    symbols[i] +
    '"/></svg>'
  );
}
// Use the actual chassis dimensions for the six selector silhouettes.
function profile(index: number) {
  const {
    cabin: [a, b, c, e],
    axle,
    r,
    roof,
    nose,
    deck,
    length: l,
  } = bodies[index];
  const color = tint(stock(index), "paint").toString(16).padStart(6, "0");
  return `<svg aria-hidden="true" viewBox="-2.45 -2.08 4.9 2.25">
 <g transform="scale(1 -1)">
 <path fill="#${color}" d="M-${l} .24V${nose * 0.77}Q-${l} ${nose} ${a} .89 L${b} ${roof} H${c} L${e} ${deck} H${l} V.24Z"/>
 <path fill="#121828" d="M${a + 0.16} .94L${b + 0.04} ${roof - 0.08} H${c - 0.05} L${e - 0.17} .94Z"/>
 <path stroke="#fff" stroke-width=".052" d="M-${l} .65h.35"/>
 ${[-axle, axle].map((x) => `<circle cx="${x}" cy="${r}" r="${r}" fill="#080914"/><circle cx="${x}" cy="${r}" r="${r * 0.58}" fill="#a2b6d1"/>`).join("")}
 </g></svg>`;
}
export function workshop(
  ctx: GameContext,
  renderer: WebGLRenderer,
  shop: HTMLElement,
  challenge: string,
  mix: DriveAudio,
  apply: (car: number) => void,
  exit: () => void,
) {
  const { saved, t } = ctx;
  const get = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
    shop.querySelector<T>("#" + id)!;
  shop.innerHTML = `<div id="preview"><div class="shopTop"><div><h2 id="garageTitle">${t("Custom Garage", "Taller")}</h2><span id="currentRun"></span></div><b id="wallet"></b></div>
 <div class="orbitHint">${t("Drag to rotate", "Arrastra para girar")}</div><div class="viewControls"><button id="sun"></button><button id="angle" title="${t("Camera angle", "Ángulo de cámara")}">${t("View", "Vista")}</button><button id="rev">${t("Rev", "Acelerar")}</button><button id="compare"></button></div></div>
 <div class="bench"><div class="selection"><button id="prevCar" aria-label="${t("Previous car", "Auto anterior")}">‹</button><button id="swap"></button><button id="nextModel" aria-label="${t("Next car", "Auto siguiente")}">›</button></div>
 <div id="lineup" ${challenge ? "hidden" : ""}>${cars.map((model, i) => `<button data-model="${i}" title="${model.name}" aria-label="${model.name}">${profile(i)}</button>`).join("")}</div>
 <div id="progression"><span id="nextCar"></span><progress id="garageGoal" aria-labelledby="nextCar"></progress></div>
 <div class="rackScroll"><div id="overview">
 <div id="builds"><b>${t("Design", "Diseño")}</b>${Array.from({ length: slots }, (_, i) => `<button data-slot="${i}">${String.fromCharCode(65 + i)}</button>`).join("")}</div>
 <div class="categories">${categories.map((x, i) => `<button ${i ? "" : 'id="respray"'} data-tab="${i}">${icon(i)}${t(...x.label)}</button>`).join("")}</div>
 <div class="specs"></div>
 </div><div id="editor" hidden><div class="editorTop"><button id="done">‹ ${t("Garage", "Taller")}</button><strong></strong></div><div id="pickers"></div></div></div>
 <div class="checkout"><span id="detail" role="status"></span><div class="checkoutRow"><button id="undo">${t("Cancel", "Cancelar")}</button><button id="saveDesign">${t("Save", "Guardar")}</button><button id="goDrive"></button></div>
 <div class="outlets">${challenge ? `<button id="leaveRace">${t("Leave challenge", "Salir del reto")}</button>` : ""}${rateButton(t)}<button id="backArcade">${t("Back to Arcade", "Volver al catálogo")}</button></div></div></div>`;
  let studio: Studio | undefined,
    car = 0,
    slot = 0,
    source = 0,
    tab = -1,
    draft = stock(0),
    compare = false,
    confirming = "",
    resume = false;
  const drafts = new Map<string, ReturnType<typeof stock>>();
  const drive = get("goDrive"),
    editor = get("editor"),
    detail = get("detail"),
    pickers = get("pickers"),
    rack = shop.querySelector<HTMLElement>(".rackScroll")!;
  const goal = get<HTMLProgressElement>("garageGoal");
  function display() {
    get("compare").textContent = compare
      ? t("My design", "Mi diseño")
      : t("Compare", "Comparar");
    shop.classList.toggle("comparing", compare);
    get("compare").setAttribute("aria-pressed", String(compare));
    studio!.show(car, compare ? stock(car) : draft, !compare && tab === 5);
  }
  function lighting(i: number) {
    studio!.lighting(i);
    get("sun").textContent = [
      "☀ " + t("Day", "Día"),
      "◒ " + t("Sunset", "Ocaso"),
      "☾ " + t("Night", "Noche"),
    ][i];
  }
  function refresh() {
    confirming = "";
    compare = false;
    drafts.set(car + "_" + slot, draft);
    const model = cars[car],
      best = saved.distance || 0,
      locked = best < model.record;
    const next = locked ? model : cars.find((c) => c.record > best);
    shop.dataset.car = String(car);
    shop.classList.toggle("lockedModel", locked);
    get("lineup")
      .querySelectorAll("button")
      .forEach((button, i) => {
        button.setAttribute("aria-pressed", String(i === car));
        button.classList.toggle("locked", best < cars[i].record);
        button.setAttribute(
          "aria-label",
          cars[i].name +
            (best < cars[i].record ? " · " + cars[i].record + " m" : ""),
        );
      });
    get("wallet").textContent = "◆ " + (saved.coins || 0);
    get("swap").innerHTML =
      `<small>${challenge || t(model.type[0], model.type[1]) + " · 0" + (car + 1) + " / 0" + cars.length}</small>${model.name}`;
    for (const id of ["swap", "nextModel", "prevCar"])
      get(id).disabled = !!challenge;
    get("nextCar").textContent = next
      ? next.name + " · " + best + " / " + next.record + " m"
      : t("All cars unlocked", "Todos los autos disponibles");
    goal.hidden = !next;
    if (next) {
      goal.max = next.record;
      goal.value = best;
    }
    shop
      .querySelectorAll<HTMLButtonElement>("[data-slot]")
      .forEach((el) =>
        el.setAttribute("aria-pressed", String(+el.dataset.slot! === slot)),
      );
    shop.querySelector(".specs")!.innerHTML = [
      [t("Accel.", "Acel."), model.push / 15],
      [t("Grip", "Agarre"), model.grip / 1.12],
      ["Nitro", model.boost / 19],
    ]
      .map(
        ([label, value]) =>
          `<div>${label} <b>${Math.round(Number(value) * 100)}</b><progress aria-label="${label}" value="${value}"></progress></div>`,
      )
      .join("");
    get("overview").hidden = tab >= 0;
    editor.hidden = tab < 0;
    if (tab >= 0) {
      editor.querySelector("strong")!.textContent = t(...categories[tab].label);
      for (const p of categories[tab].parts) {
        const current = catalog[p][draft[p]];
        pickers.querySelector("[data-name=" + p + "]")!.textContent =
          t(...labels[p]) + " · " + t(...current.label);
      }
      pickers
        .querySelectorAll<HTMLButtonElement>("[data-part]")
        .forEach((el) => {
          const p = el.dataset.part! as Part,
            i = +el.dataset.i!;
          el.setAttribute("aria-pressed", String(draft[p] === i));
        });
    }
    const { total, update } = quote(saved, car, slot, draft, !!challenge);
    const original = design(saved, car, slot),
      keys = Object.keys(draft) as Part[];
    const changed =
      car !== source ||
      slot !== active(saved, car) ||
      keys.some((p) => draft[p] !== original[p]);
    const blocked = keys.find(
      (p) => cost(saved, car, p, draft[p]) === Infinity,
    );
    detail.textContent = locked
      ? t("Unlock at ", "Disponible a los ") + model.record + " m"
      : blocked
        ? requirement(saved, car, catalog[blocked][draft[blocked]].goal!, t)
        : total && !update
          ? t("Need ", "Faltan ") + (total - (saved.coins || 0)) + " ◆"
          : changed
            ? t("Design ", "Diseño ") +
              String.fromCharCode(65 + slot) +
              " · " +
              model.name
            : "";
    detail.hidden = !detail.textContent;
    get("undo").hidden = !changed;
    get("saveDesign").hidden = !changed || !update;
    get("saveDesign").textContent = t("Save", "Guardar");
    get("saveDesign").title = t("Save and stay", "Guardar sin salir");
    drive.disabled = !update;
    drive.textContent =
      total && update
        ? t("Buy", "Comprar") + " · " + total + " ◆"
        : !update
          ? t("Locked", "Bloqueado")
          : changed
            ? t("Drive", "Conducir")
            : resume
              ? t("Continue", "Continuar")
              : t("Drive", "Conducir");
    display();
  }
  function edit(i: number) {
    tab = i;
    shop.classList.toggle("editing", i >= 0);
    shop.classList.toggle("fxTab", i === 5);
    if (i >= 0) {
      pickers.innerHTML = categories[i].parts
        .map(
          (p) =>
            `<div data-name="${p}"></div><div class="opts ${p === "paint" ? "swatches" : ""}">${catalog[
              p
            ]
              .map((o, j) => {
                const price = cost(saved, car, p, j),
                  label = t(...o.label),
                  tag = price === Infinity ? "◈" : price ? price + " ◆" : "";
                return `<button data-part="${p}" data-i="${j}" aria-label="${label} ${tag}" title="${label} ${tag}" ${o.color !== undefined ? 'data-color="' + o.color.toString(16).padStart(6, "0") + '"' : ""}>${p === "paint" ? "" : label}${tag ? "<small>" + tag + "</small>" : ""}</button>`;
              })
              .join("")}</div>`,
        )
        .join("");
      for (const swatch of pickers.querySelectorAll<HTMLElement>(
        "[data-color]",
      ))
        swatch.style.setProperty("--swatch", "#" + swatch.dataset.color);
      if (i === 4) lighting(2);
    }
    rack.scrollTop = 0;
    studio!.focus(categories[i]?.angle ?? 0.85);
    refresh();
  }
  function select(index: number, target = active(saved, index)) {
    angle = remaining = rev = 0;
    get("rev").classList.remove("revving");
    car = index;
    slot = target;
    draft = drafts.get(index + "_" + target) ?? design(saved, index, target);
    edit(-1);
  }
  function cycle(n: number) {
    if (!challenge) select((car + n + cars.length) % cars.length);
  }
  let angle = 0,
    remaining = 0,
    rev = 0;
  const views = [0.95, 1.57, 2.48, Math.PI, 0];
  shop.addEventListener(
    "click",
    (e) => {
      if ((e.target as Element).closest("button:not([data-part]):not(#rev)"))
        mix.play("tap");
    },
    true,
  );
  get("angle").onclick = () =>
    studio!.focus(views[(angle = (angle + 1) % views.length)]);
  get("rev").onclick = () => {
    remaining = 1.55;
    mix.play("shift", 0, 0.45);
  };
  get("lineup").onclick = (e) => {
    const item = (e.target as Element).closest<HTMLButtonElement>(
      "[data-model]",
    );
    if (!challenge && item) select(+item.dataset.model!);
  };
  get("prevCar").onclick = () => cycle(-1);
  get("nextModel").onclick = get("swap").onclick = () => cycle(1);
  get("sun").onclick = () => lighting((studio!.light + 1) % 3);
  get("compare").onclick = () => {
    if (confirming) refresh();
    if (compare) {
      refresh();
      return;
    }
    compare = true;
    drive.disabled = false;
    drive.textContent = t("My design", "Mi diseño");
    get("saveDesign").hidden = true;
    display();
  };
  get("undo").onclick = () => {
    drafts.delete(car + "_" + slot);
    select(source);
  };
  get("done").onclick = () => {
    const prev = tab;
    edit(-1);
    shop.querySelector<HTMLButtonElement>('[data-tab="' + prev + '"]')?.focus();
  };
  get("builds").onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-slot]",
    );
    if (el) select(car, +el.dataset.slot!);
  };
  shop.querySelector<HTMLElement>(".categories")!.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-tab]",
    );
    if (el) {
      edit(+el.dataset.tab!);
      get("done").focus({ preventScroll: true });
    }
  };
  pickers.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-part]",
    );
    if (!el) return;
    draft[el.dataset.part! as Part] = +el.dataset.i!;
    refresh();
    mix.play("install");
  };
  function commit(stay: boolean) {
    if (compare) {
      refresh();
      return;
    }
    const { total, update } = quote(saved, car, slot, draft, !!challenge);
    if (!update) return;
    const action = stay ? "saveDesign" : "goDrive";
    if (total && confirming !== action) {
      refresh();
      confirming = action;
      get(action).textContent =
        t("Confirm", "Confirmar") + " · " + total + " ◆";
      return;
    }
    mix.play(total ? "unlock" : "install");
    ctx.save(update);
    apply(car);
    if (stay) {
      source = car;
      select(car);
      detail.hidden = false;
      detail.textContent =
        t("Design saved", "Diseño guardado") +
        " · " +
        String.fromCharCode(65 + slot);
      drive.focus({ preventScroll: true });
    } else exit();
  }
  drive.onclick = () => commit(false);
  get("saveDesign").onclick = () => commit(true);
  return {
    get car() {
      return car;
    },
    get rev() {
      return rev;
    },
    open(index: number, running: boolean) {
      drafts.clear();
      source = index;
      resume = running;
      studio ??= new Studio(renderer, get("preview"), ctx.reducedMotion);
      lighting(0);
      select(index);
      drive.focus({ preventScroll: true });
    },
    back() {
      if (confirming) refresh();
      else if (tab >= 0) get("done").click();
      else if (!get("undo").hidden) get("undo").click();
      else exit();
    },
    draw(dt: number) {
      const old = remaining;
      remaining = Math.max(0, remaining - dt);
      rev = Math.min(1, (1.55 - remaining) * 3.4, remaining * 1.22);
      if (old > 0.68 && remaining <= 0.68) mix.play("vent");
      if (old !== remaining)
        get("rev").classList.toggle("revving", remaining > 0);
      studio?.draw(dt, rev);
    },
    resize() {
      if (studio) studio.dirty = true;
    },
    destroy() {
      studio?.destroy();
    },
  };
}
