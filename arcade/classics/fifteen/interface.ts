import { rateButton } from "../../kit/rate";
import type { Copy } from "../../kit/core";
import { chapters, seas, tide } from "./levels";
import { starKey, bestKey, storedCount, type Run } from "./run";
export const marks = (n: number) => "★".repeat(n) + "☆".repeat(3 - n);
export const seaName = (zone: number, t: Copy) =>
  t(seas[zone].name[0], seas[zone].name[1]);
export const pattern = (shape: number, t: Copy) =>
  [t("Rows", "Filas"), t("Zigzag", "Zigzag"), t("Spiral", "Espiral")][shape];
export const title = (slot: number, t: Copy) =>
  !slot
    ? t("Classic", "Clásico")
    : slot === tide
      ? t("Daily dive", "Inmersión diaria")
      : "#" + slot + " · " + seaName(chapters[slot - 1].zone, t);
export const count = (n: number, t: Copy) =>
  n + (n === 1 ? t(" move", " jugada") : t(" moves", " jugadas"));
export function confirm(
  parent: HTMLElement,
  t: Copy,
  question: string,
  info: string,
  yes: () => void,
) {
  const d = document.createElement("dialog");
  d.className = "ft-pop ft-confirm";
  d.innerHTML = `<h2 id="ftQuestion">${question}</h2><p>${info}</p><footer><button id="ftCancel">${t("Cancel", "Cancelar")}</button><button id="ftAccept">${t("Confirm", "Confirmar")}</button></footer>`;
  d.setAttribute("aria-labelledby", "ftQuestion");
  parent.append(d);
  d.onclose = () => d.remove();
  d.querySelector<HTMLButtonElement>("#ftCancel")!.onclick = () => d.close();
  d.querySelector<HTMLButtonElement>("#ftAccept")!.onclick = () => {
    d.close();
    yes();
  };
  d.showModal();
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
  d.className = "ft-pop ft-chart";
  d.setAttribute("aria-labelledby", "ftTitle");
  let zone = run.level.zone;
  const total = chapters.reduce(
    (s, _, i) => s + (saved[starKey(i + 1)] || 0),
    0,
  );
  function render() {
    const sea = seas[zone];
    const slots = chapters
      .flatMap((stage, i) => {
        if (stage.zone !== zone) return [];
        const id = i + 1,
          best = saved[bestKey(id)],
          progress = storedCount(id),
          rating = saved[starKey(id)] || 0;
        return [
          `<button data-stage="${id}" aria-current="${active === id}"><strong>${id}</strong><span>${progress ? "▶ " + progress : best ? "✓ " + best : "◎ " + stage.par}</span><em>${marks(rating)}</em></button>`,
        ];
      })
      .join("");
    d.innerHTML = `<header><h2 id="ftTitle">${t("Dive log", "Bitácora")}</h2><strong>★ ${total}/${chapters.length * 3}</strong></header>
 <button id="ftContinue">${t("Continue", "Continuar")} · ${title(active, t)} · ${run.log.length}</button>${rateButton(t)}
 <div class="ft-switch"><button data-stage="0">${title(0, t)}${storedCount(0) ? " ▶" : ""}</button><button data-stage="${tide}">${title(tide, t)}${storedCount(tide) ? " ▶" : ""}</button><button id="ftTeach">${t("Guide", "Guía")}</button></div>
 <div class="ft-zone"><button data-dir="-1" aria-label="${t("Previous", "Anterior")}">‹</button><div><b>${zone + 1}/${seas.length} · ${seaName(zone, t)}</b><small>${sea.size}×${sea.size} · ${pattern(sea.shape, t)}</small></div><button data-dir="1" aria-label="${t("Next", "Siguiente")}">›</button></div>
 <div class="ft-levels">${slots}</div>
 <p>${t("◎ Minimum · ▶ In progress · ✓ Best. Earn three stars by matching the minimum without hints.", "◎ Mínimo · ▶ En curso · ✓ Récord. Logra tres estrellas con el mínimo sin pistas.")}</p>
 <button id="ftNew">${t("Shuffle classic", "Nueva mezcla clásica")}</button>`;
  }
  render();
  d.onclick = (e) => {
    if (d.querySelector("dialog[open]")) return;
    const el = (e.target as HTMLElement).closest("button");
    if (!el) return;
    const dir = el.dataset.dir;
    if (dir) {
      zone = (zone + Number(dir) + seas.length) % seas.length;
      render();
      d.querySelector<HTMLButtonElement>('[data-dir="' + dir + '"]')?.focus();
    } else if (el.dataset.stage !== undefined) select(Number(el.dataset.stage));
    else if (el.id === "ftNew") {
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
    } else if (el.id === "ftTeach") practice();
    else if (el.id === "ftContinue") close();
  };
  d.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  return d;
}
