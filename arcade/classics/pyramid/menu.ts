import { rateButton } from "../../kit/rate";
import type { Copy } from "../../kit/core";
import type { Book } from "./progress";
import { dayAt, todaySlot, trail } from "./strategy";
export const chapters = (t: Copy) => [
  t("Oasis", "Oasis"),
  t("River", "Río"),
  t("Summit", "Cima"),
];
export const chapterSize = trail.length / 3;
export const chapterOf = (slot: number) => Math.floor((slot - 1) / chapterSize);
export const nameOf = (slot: number, t: Copy) =>
  slot === todaySlot
    ? t("Daily deal", "Reto diario")
    : slot
      ? chapters(t)[chapterOf(slot)] + " · " + slot
      : t("Classic", "Clásico");
export function menu(
  book: Book,
  t: Copy,
  open: (slot: number, reset: boolean) => void,
  resume: () => void,
  complete: boolean,
) {
  const dialog = document.createElement("dialog"),
    slot = book.slot;
  dialog.className = "py-dialog";
  dialog.setAttribute("aria-labelledby", "py-heading");
  let chapter = trail[slot - 1] ? chapterOf(slot) : 0;
  const render = () => {
    const levels = trail.slice(
      chapter * chapterSize,
      (chapter + 1) * chapterSize,
    );
    const label = t("Expedition", "Expedición");
    dialog.innerHTML = `<h2 id="py-heading">${label}<small>★ ${book.stars.reduce((a, b) => a + b, 0)} / ${trail.length * 3}</small></h2>
 <button id="pyContinue">${complete ? t("Replay", "Repetir") : t("Continue", "Continuar")} · ${nameOf(slot, t)}</button>${rateButton(t)}
 <nav>${chapters(t)
   .map(
     (title, i) =>
       `<button data-chapter="${i}" aria-pressed="${chapter === i}">${title}</button>`,
   )
   .join("")}</nav>
 <p>${[t("Start with pairs and lone kings.", "Empieza con parejas y reyes solos."), t("Uncover several discards in a row.", "Libera varios descartes seguidos."), t("Sometimes it pays to draw before pairing.", "A veces conviene robar antes de emparejar.")][chapter]}</p>
 <div class="py-levels">${levels
   .map((_, i) => {
     const n = chapter * chapterSize + i,
       k = book.stars[n];
     return `<button data-level="${n}" aria-current="${slot === n + 1}" aria-label="${t("Stage", "Etapa")} ${n + 1} · ${k}/3">${n + 1}<span>${"★".repeat(k) + "☆".repeat(3 - k)}</span></button>`;
   })
   .join("")}</div>
 <p>${t("★ Clear · ★ Meet the draw goal · ★ No hints", "★ Vaciar · ★ Meta de robos · ★ Sin pistas")}</p>
 <footer><button id="pyDaily">${nameOf(todaySlot, t)}${book.won === dayAt() ? " ✓" : ""}</button><button id="pyClassic">${nameOf(0, t)}</button>${!slot ? `<button id="pyFresh">${t("New deal", "Otro reparto")}</button>` : ""}</footer>`;
  };
  dialog.oncancel = (e) => {
    e.preventDefault();
    resume();
  };
  dialog.onclick = (e) => {
    const el = (e.target as Element).closest("button");
    if (!el) return;
    const { level, chapter: tab } = el.dataset;
    if (tab !== undefined) {
      chapter = Number(tab);
      render();
      dialog
        .querySelector<HTMLButtonElement>('[data-chapter="' + tab + '"]')
        ?.focus();
      return;
    }
    if (level !== undefined) return open(Number(level) + 1, false);
    if (el.id === "pyContinue") resume();
    if (el.id === "pyDaily") open(todaySlot, false);
    if (el.id === "pyClassic") open(0, false);
    if (el.id === "pyFresh") {
      dialog.innerHTML = `<h2>${t("Replace this deal?", "¿Cambiar el reparto?")}</h2><p>${t("Your current classic game will be lost.", "Se perderá la partida clásica actual.")}</p><footer><button id="pyCancel">${t("Cancel", "Cancelar")}</button><button id="pyConfirm">${t("Deal", "Repartir")}</button></footer>`;
      dialog.querySelector("button")?.focus();
    }
    if (el.id === "pyCancel") {
      render();
      dialog.querySelector("button")?.focus();
    }
    if (el.id === "pyConfirm") open(0, true);
  };
  render();
  return dialog;
}
