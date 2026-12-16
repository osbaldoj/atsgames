import type { Copy, Game } from "../../kit/core";
import { piece } from "../../classics/rules/chess";
import { palettes, type Options } from "../config";
import { stylePieces } from "./art";

export function preview(root: HTMLElement, o: Options) {
  const box = root.querySelector<HTMLElement>(".piece-sample");
  if (!box) return;
  const colors = palettes[o.palette];
  box.style.setProperty("--light", colors[2]);
  box.style.setProperty("--dark", colors[3]);
  box.dataset.pieces = String(o.pieces);
  box.innerHTML = [6, -2, 5].map((n) => `<i>${piece(n)}</i>`).join("");
  stylePieces(box, o.pieces);
}

export function confirmChange(
  root: HTMLElement,
  t: Copy,
  restart: boolean,
  accept: () => void,
) {
  const dialog = document.createElement("dialog");
  dialog.className = "change-game";
  dialog.innerHTML = `<h2>${restart ? t("Restart this game?", "¿Reiniciar esta partida?") : t("Replace your game?", "¿Reemplazar la partida?")}</h2>
 <p>${t("You’ll lose the moves in the current game.", "Perderás las jugadas de la partida actual.")}</p>
 <button autofocus data-keep>${t("Cancel", "Cancelar")}</button><button data-replace>${restart ? t("Restart", "Reiniciar") : t("Replace", "Reemplazar")}</button>`;
  root.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.querySelector<HTMLButtonElement>("[data-keep]")!.onclick = () =>
    dialog.close();
  dialog.querySelector<HTMLButtonElement>("[data-replace]")!.onclick = () => {
    dialog.close();
    accept();
  };
  dialog.showModal();
}

export function clubPanel(
  t: Copy,
  home: () => void,
  restart: () => void,
  canRestart: () => boolean,
  menuId = "chessHome",
): NonNullable<Game["panel"]> {
  return (panel, kind, resume) => {
    if (kind !== "paused" || panel.querySelector("#" + menuId)) return;
    const reset = panel.querySelector<HTMLButtonElement>("#restart")!;
    const menu = document.createElement("button");
    menu.id = menuId;
    menu.textContent = t("Main menu", "Menú principal");
    menu.onclick = () => {
      home();
      resume();
    };
    reset.before(menu);
    if (!canRestart()) reset.remove();
    else
      reset.onclick = () =>
        confirmChange(panel, t, true, () => {
          restart();
          resume();
        });
  };
}
