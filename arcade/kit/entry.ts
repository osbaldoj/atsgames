import { arcadePath } from "../metadata.mjs";
import {
  locales,
  domain,
  defaultLocale,
  studioPath,
  apps,
} from "../../content/site.json";

const primaryDomain = new URL(domain);
export const canonicalOrigin =
  location.hostname === "www." + primaryDomain.hostname
    ? primaryDomain.origin
    : location.origin;
export const appScope = "/games/";
const editions = locales.map(({ code, prefix }) => ({
  code,
  path: prefix ? "/" + prefix + "/" : "/",
}));
export const primaryHome = editions.find((e) => e.code === defaultLocale)!.path;
export const homeEdition = (path = location.pathname) =>
  editions.find((e) => e.path === path);
export const isHome = (path = location.pathname) =>
  path === appScope || !!homeEdition(path);
export const siteHome = (code: string) =>
  editions.find((e) => e.code === code)?.path ?? primaryHome;
export const studio = (code: string) => siteHome(code) + studioPath + "/";

// Fragments never reach a server. Only move previously published studio
// anchors on its old landing URLs. Game challenges own their own fragments.
export function legacyStudioTarget(url: URL) {
  const edition = homeEdition(url.pathname);
  if (!edition || !url.hash) return;
  const anchors = [
    "work",
    "games",
    "apps",
    "contact",
    ...apps.map((a) => a.id),
  ];
  if (!anchors.includes(url.hash.slice(1))) return;
  const next = new URL(url);
  next.pathname = studio(edition.code);
  return next.href;
}

export function setAlternates(id: string | null) {
  for (const node of document.head.querySelectorAll("link[hreflang]"))
    node.remove();
  if (id === null) return;
  for (const { code, path } of [
    ...editions,
    { code: "x-default", path: primaryHome },
  ]) {
    const link = document.createElement("link");
    link.rel = "alternate";
    link.hreflang = code;
    link.href = canonicalOrigin + (id ? arcadePath(id, code === 'x-default' ? defaultLocale : code) : path);
    document.head.append(link);
  }
}
