import { rateButton } from "../../kit/rate";
import type { Copy } from "../../kit/core";
import { stages, skies, daily, make, seedFor } from "./puzzle";
import { starKey, bestKey, storedCount, type Run } from "./run";
export const marks = (n: number) => "★".repeat(n) + "☆".repeat(3 - n);
export const skyName = (zone: number, t: Copy) =>
  t(skies[zone].name[0], skies[zone].name[1]);
export const title = (slot: number, t: Copy) =>
  !slot
    ? t("Classic", "Clásico")
    : slot === daily
      ? t("Daily sky", "Cielo diario")
      : "#" + slot + " · " + skyName(stages[slot - 1].zone, t);
export const count = (n: number, t: Copy) =>
  n + (n === 1 ? t(" swap", " cambio") : t(" swaps", " cambios"));
export function confirm(
  parent: HTMLElement,
  t: Copy,
  question: string,
  info: string,
  yes: () => void,
) {
  const d = document.createElement("dialog");
  d.className = "ms-pop ms-confirm";
  d.innerHTML = `<h2 id="msQuestion">${question}</h2><p>${info}</p><footer><button id="msCancel">${t("Cancel", "Cancelar")}</button><button id="msAccept">${t("Confirm", "Confirmar")}</button></footer>`;
  d.setAttribute("aria-labelledby", "msQuestion");
  parent.append(d);
  d.onclose = () => d.remove();
  d.querySelector<HTMLButtonElement>("#msCancel")!.onclick = () => d.close();
  d.querySelector<HTMLButtonElement>("#msAccept")!.onclick = () => {
    d.close();
    yes();
  };
  d.showModal();
}
const par = new Map<number, number>();
function minimum(id: number) {
  if (!par.has(id)) par.set(id, make(id, seedFor(id)).par);
  return par.get(id)!;
}
export function chart(
  run: Run,
  saved: Record<string, number>,
  t: Copy,
  select: (slot: number, shuffle?: boolean) => void,
  practice: () => void,
  close: () => void,
) {
  const d = document.createElement("dialog"),
    active = run.level.slot;
  d.className = "ms-pop ms-chart";
  d.setAttribute("aria-labelledby", "msTitle");
  let zone = run.level.zone;
  const total = stages.reduce((s, _, i) => s + (saved[starKey(i + 1)] || 0), 0);
  function render() {
    const sky = skies[zone];
    const slots = stages
      .flatMap((stage, i) => {
        if (stage.zone !== zone) return [];
        const id = i + 1,
          best = saved[bestKey(id)],
          progress = storedCount(id),
          rating = saved[starKey(id)] || 0;
        return [
          `<button data-stage="${id}" aria-current="${active === id}"><strong>${id}</strong><span>${progress ? "▶ " + progress : best ? "✓ " + best : "◎ " + minimum(id)}</span><em>${marks(rating)}</em></button>`,
        ];
      })
      .join("");
    d.innerHTML = `<header><h2 id="msTitle">${t("Star map", "Mapa estelar")}</h2><strong>★ ${total}/${stages.length * 3}</strong></header>
 <button id="msContinue">${t("Continue", "Continuar")} · ${title(active, t)} · ${run.steps}</button>${rateButton(t)}
 <div class="ms-switch"><button data-stage="0">${title(0, t)}${storedCount(0) ? " ▶" : ""}</button><button data-stage="${daily}">${title(daily, t)}${storedCount(daily) ? " ▶" : ""}</button><button id="msTeach">${t("Guide", "Guía")}</button></div>
 <div class="ms-zone"><button data-dir="-1" aria-label="${t("Previous", "Anterior")}">‹</button><div><b>${zone + 1}/${skies.length} · ${skyName(zone, t)}</b><small>${sky.size}×${sky.size} · ${"finalLocks" in sky ? t("Free + fixed", "Libres y fijas") : sky.seals ? t("Pairs", "Parejas") : sky.locks ? t("Fixed", "Fijas") : t("Free", "Libres")}</small></div><button data-dir="1" aria-label="${t("Next", "Siguiente")}">›</button></div>
 <div class="ms-levels">${slots}</div>
 <p>${t("◎ Minimum · ▶ In progress · ✓ Best. Earn three stars by matching the minimum without hints.", "◎ Mínimo · ▶ En curso · ✓ Récord. Logra tres estrellas con el mínimo sin pistas.")}</p>
 <button id="msNew">${t("Shuffle classic", "Nueva mezcla clásica")}</button>`;
  }
  render();
  d.onclick = (e) => {
    if (d.querySelector("dialog[open]")) return;
    const el = (e.target as HTMLElement).closest("button");
    if (!el) return;
    const dir = el.dataset.dir;
    if (dir) {
      zone = (zone + Number(dir) + skies.length) % skies.length;
      render();
      d.querySelector<HTMLButtonElement>('[data-dir="' + dir + '"]')?.focus();
    } else if (el.dataset.stage !== undefined) select(Number(el.dataset.stage));
    else if (el.id === "msNew") {
      if (storedCount(0))
        confirm(
          d,
          t,
          t("New shuffle?", "¿Nueva mezcla?"),
          t(
            "This replaces your current classic board.",
            "Se sustituirá tu partida clásica.",
          ),
          () => select(0, true),
        );
      else select(0, true);
    } else if (el.id === "msTeach") practice();
    else if (el.id === "msContinue") close();
  };
  d.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  return d;
}
