import type { Copy } from "../kit/core";
import type { Listing } from "../kit/library";
import { labels, duration, options } from "./model";
import { ui, icon, toy, badges, esc } from "./ui";
import { summary } from "./ratings";
export function banner(
  t: Copy,
  variant: keyof typeof options.banners = "surprise",
  target = "random",
  browseHref?: string,
) {
  const [en, es, pose] = options.banners[variant];
  const explore = browseHref
    ? `<a href="${browseHref}" class="initial-action">${icon("gamepad-2")}${t("Explore games", "Explorar juegos")}${icon("chevron-right")}</a>`
    : "";
  const action = `${explore}<button ${browseHref ? "disabled" : `data-act="${target}"`}>${icon("dice-5")}${target === "random" ? t("Surprise me", "Sorpréndeme") : t("Explore", "Explorar")}${icon("chevron-right")}</button>`;
  return `<section class="cosmos"><div><strong>${t(en, es)}</strong>${action}</div>${pose === "controller" ? `<span class="mascot toy"><img src="${ui}${pose}.webp" alt=""></span>` : toy(pose)}</section>`;
}

export const art = (file: string) => "/games/art/" + file;
export function posterImage(g: Listing, n: number, responsive: boolean) {
  return `<img ${n >= 10 ? 'loading="lazy"' : ""} src="${art(g.thumbnail || g.cover)}" ${g.small && responsive ? `srcset="${art(g.small)} 300w, ${art(g.thumbnail!)} 520w" sizes="(max-width:600px) 45vw, 330px"` : ""} width="520" height="260" alt="">`;
}
export function posterCaption(g: Listing, t: Copy) {
  const info = labels(t).time[duration(g)];
  const title = esc(g.title);
  return `<b>${title}</b><div class="facts">${summary(g.id, info)}${badges(g, t)}</div>`;
}
