import type { Copy } from "./core";

export const rateLabel = (t: Copy) => "★ " + t("Rate game", "Valorar");

export const rateButton = (t: Copy) =>
  `<button type="button" data-rate-game aria-haspopup="dialog">${rateLabel(t)}</button>`;
