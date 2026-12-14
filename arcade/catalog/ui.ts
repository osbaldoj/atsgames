import type { Copy } from "../kit/core";
import type { Listing } from "../kit/library";
import { devices, labels } from "./model";
export const ui = "/games/art/ui/";
export const esc = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
export const icon = (id: string) =>
  `<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><use href="${ui}icons.svg#${id}"/></svg>`;
export const toy = (key: string) =>
  `<img class="toy" alt="" src="${ui}${key}.webp">`;
export const brand = `<img class="wordmark" src="${ui}brand.svg" alt="ats.Games">`;
export const deviceIcons: Record<string, string> = {
  mobile: "smartphone",
  desktop: "monitor",
  gamepad: "gamepad-2",
};
export function badges(g: Listing, t: Copy) {
  const l = labels(t),
    names: Record<string, string> = { ...l.device, ...l.input };
  return `<span class="badges">${[...devices(g), ...g.inputs]
    .filter((k) => deviceIcons[k])
    .map(
      (k) =>
        `<span role="img" title="${names[k]}" aria-label="${names[k]}">${icon(deviceIcons[k])}</span>`,
    )
    .join("")}</span>`;
}
