import type { Copy } from "../kit/core";
import { span } from "../quick/shapes";
import {
  families,
  fullMask,
  minimumShapes,
  originalMask,
  fourMask,
  selected,
  turns,
  pieceColor,
} from "./pieces";

export function mini(id: number) {
  if (id < 0) return "—";
  const piece = turns[id][0];
  const w = span(piece),
    h = span(piece, 1);
  const side = Math.max(w, h, 3);
  return `<svg class="fb-c${pieceColor(id)}" viewBox="${(w - side) * 10} ${(h - side) * 10} ${side * 20} ${side * 20}" aria-hidden="true">${piece.map(([x, y]) => `<rect width="18" height="18" rx="3" x="${1 + x * 20}" y="${1 + y * 20}" fill="currentColor"/>`).join("")}</svg>`;
}
export const mixName = (mask: number, t: Copy) =>
  mask === originalMask
    ? t("Classic", "Clásico")
    : mask === fourMask
      ? t("4 blocks", "4 bloques")
      : mask === fullMask
        ? t("All shapes", "Todas")
        : t("My mix", "Mi mezcla");

export function preview(mask: number, t: Copy) {
  const active = selected(mask);
  return `<button id="fbPieces" aria-haspopup="dialog"><span>${t("Choose pieces", "Elegir piezas")} <small>· ${active.length}/${families.length}</small></span><span class="fb-strip">${active.map((f) => mini(f.ids[0])).join("")}</span><b aria-hidden="true">›</b></button>`;
}

export function pickerHTML(t: Copy) {
  const presets: [string, number][] = [
    ["ATS", originalMask],
    [t("4 blocks", "4 bloques"), fourMask],
    [t("All", "Todas"), fullMask],
  ];
  return `<div class="fb-picker">
 <div class="fb-intro"><small>${t("CLASSIC", "CLÁSICO")}</small><h2>${t("Choose pieces", "Elegir piezas")}</h2>
 <p>${t("Pick at least " + minimumShapes + " shapes. Mirrors are automatic.", "Elige al menos " + minimumShapes + " formas. Incluimos sus reflejos.")}</p></div>
 <div class="fb-presets">${presets.map(([label, mask]) => `<button data-preset="${mask}">${label}</button>`).join("")}</div>
 <div class="fb-families">${families.map((f) => `<button data-family="${f.bit}"><span>${f.ids.map(mini).join("")}</span>${t(...f.name)}<i aria-hidden="true"></i></button>`).join("")}</div>
 <div class="fb-count" role="status"></div>
 <footer><button id="fbMixBack">${t("Back", "Volver")}</button><button class="fb-primary" id="fbMixPlay"></button></footer></div>`;
}

export function bindPicker(
  el: HTMLDialogElement,
  initial: number,
  t: Copy,
  back: () => void,
  apply: (mask: number) => void,
  sound: () => void,
) {
  let draft = initial;
  const play = el.querySelector<HTMLButtonElement>("#fbMixPlay")!;
  const count = el.querySelector<HTMLElement>(".fb-count")!;
  const update = () => {
    const active = selected(draft);
    const mirrors = active.reduce((n, f) => n + f.ids.length - 1, 0);
    const missing = minimumShapes - active.length;
    for (const b of el.querySelectorAll<HTMLButtonElement>(
      "[data-family],[data-preset]",
    )) {
      const on = b.dataset.family
        ? !!(draft & Number(b.dataset.family))
        : draft === Number(b.dataset.preset);
      b.setAttribute("aria-pressed", String(on));
    }
    play.disabled = missing > 0;
    play.textContent = t("Play", "Jugar") + " · " + mixName(draft, t);
    count.classList.toggle("fb-missing", play.disabled);
    count.textContent =
      missing > 0
        ? active.length +
          "/" +
          minimumShapes +
          " · " +
          t(
            "Choose " + missing + " more to play",
            "Elige " + missing + " más para jugar",
          )
        : active.length +
          t(" shapes", " formas") +
          " + " +
          mirrors +
          (mirrors === 1
            ? t(" mirror", " reflejo")
            : t(" mirrors", " reflejos")) +
          " · " +
          (active.length + mirrors) +
          t(" pieces", " piezas");
  };
  el.onclick = (e) => {
    const b = (e.target as Element).closest("button");
    if (!b) return;
    if (b.id === "fbMixBack") return back();
    if (b === play) {
      if (!play.disabled) apply(draft);
      return;
    }
    if (b.dataset.family) draft ^= Number(b.dataset.family);
    else if (b.dataset.preset) draft = Number(b.dataset.preset);
    else return;
    update();
    sound();
  };
  update();
}
