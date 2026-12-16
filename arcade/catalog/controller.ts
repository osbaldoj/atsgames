import { type Copy } from "../kit/core";
import { type Listing, art, profile, modeUrl } from "../kit/library";
import { type Profile } from "../kit/profile";
import { href } from "../kit/discovery";
import { ask } from "../kit/downloads";
import { notify } from "../kit/feedback";
import {
  indexGames,
  duration,
  select,
  genres,
  genreOrder,
  genreLabels,
  groups,
  labels,
  sorts,
  has,
  surprise,
} from "./model";
import { read, write, aggregate, totals, summary } from "./ratings";
import { icon, esc, toy, badges } from "./ui";
import {
  discover,
  searchResults,
  favoriteUpdates,
  acknowledge,
} from "./sections";
import { shell, card } from "./view";

type Context = {
  main: HTMLElement;
  p: Profile;
  t: Copy;
  catalog: Listing[];
  save: () => void;
  modal: (s: string) => void;
  settings: () => void;
  install: () => void;
  installed: boolean;
  track: (
    name: string,
    id?: string,
    n?: number,
    source?: string,
    filtered?: boolean,
  ) => void;
};
function historyList(key: string) {
  try {
    return (JSON.parse(read(key)) as string[])
      .filter((v) => typeof v === "string")
      .slice(0, 5);
  } catch {
    return [];
  }
}
export function mountCatalog({
  main,
  p,
  t,
  catalog,
  save,
  modal,
  settings,
  install,
  installed,
  track,
}: Context) {
  const downloaded = new Set<string>();
  let rows = indexGames(catalog, p, t, downloaded);
  main.innerHTML = shell(p, t, rows, installed);
  const root = main.querySelector<HTMLElement>(".catalog")!;
  const get = <T extends HTMLElement = HTMLElement>(s: string) =>
    root.querySelector<T>(s)!;
  const grid = get("#library"),
    highlights = get(".highlights"),
    sheet = get<HTMLDialogElement>(".sheet"),
    menu = get(".account"),
    search = get<HTMLInputElement>("#search"),
    suggestions = get("#suggestions"),
    sort = get<HTMLSelectElement>("#sort"),
    bar = get(".swipe");
  const locale = +(p.language === "es");
  const titles: Record<string, Record<string, string>> = {
    genre: Object.fromEntries(
      genreOrder.slice(1).map((k) => [k, genreLabels[k][locale]]),
    ),
    ...labels(t),
  };
  const sections = groups(t);
  const params = new URLSearchParams();
  for (const [key, val] of new URLSearchParams(location.search)) {
    if (key === "q" && val.trim()) params.set("q", val.slice(0, 70));
    else if (key === "sort" && Object.hasOwn(sorts(t), val))
      params.set(key, val);
    else if (
      Object.hasOwn(titles, key) &&
      Object.hasOwn(titles[key], val) &&
      !params.has(key, val)
    )
      params.append(key, val);
  }
  const image = (key: string) => root.querySelectorAll<HTMLElement>(key);

  const glyph = (key: string) =>
    ["favorites", "recent", "saved"].includes(key) ? key : "home";
  let matches = rows,
    draft = new URLSearchParams(),
    active = -1,
    timeout = 0,
    typing = false;
  const source = () =>
    params.has("q")
      ? "search"
      : params.has("genre")
        ? "category"
        : params.has("other", "saved")
          ? "continue"
          : "browse";
  const filtered = () =>
    [...params.keys()].some((k) => !["q", "sort", "genre"].includes(k));
  const log = (name: string, id = "", n = 0, via = source()) =>
    track(name, id, n, via, filtered());
  const observer = new IntersectionObserver(
    (items) => {
      for (const item of items)
        if (item.isIntersecting && item.intersectionRatio >= 0.5) {
          log("impression", (item.target as HTMLElement).dataset.id);
          observer.unobserve(item.target);
        }
    },
    { threshold: 0.5 },
  );
  function hide() {
    suggestions.hidden = true;
    active = -1;
    search.removeAttribute("aria-activedescendant");
    search.setAttribute("aria-expanded", "false");
  }
  function account(open: boolean) {
    menu.hidden = !open;
    get("#profile").setAttribute("aria-expanded", String(open));
  }
  function remember() {
    const value = search.value.trim();
    if (value)
      write(
        "queries",
        JSON.stringify(
          [value, ...historyList("queries").filter((x) => x !== value)].slice(
            0,
            5,
          ),
        ),
      );
  }
  function suggest() {
    const history = search.value ? [] : historyList("queries");
    suggestions.innerHTML =
      history
        .map(
          (s) =>
            `<button data-term="${esc(s)}">${icon("history")}${esc(s)}</button>`,
        )
        .join("") +
      matches
        .slice(0, 5)
        .map(
          ({ g }) =>
            `<a class="game-link" href="${href(g, p)}"><img src="${art(g.thumbnail || g.cover)}" alt=""><span>${esc(g.title)}<small>${genres[g.category]?.[locale] ?? g.genre[locale]}</small></span>${badges(g, t)}</a>`,
        )
        .join("");
    active = -1;
    Array.from(suggestions.children).forEach((node, i) => {
      node.id = "choice-" + i;
      node.setAttribute("role", "option");
    });
    suggestions.hidden = !suggestions.children.length;
    search.setAttribute("aria-expanded", String(!suggestions.hidden));
  }
  let ranked = false;
  function refresh() {
    ranked = Object.values(totals).some((x) => x.trend > 0 || x.played > 0);
    const filteredRows = select(rows, params, p, t);
    const term = params.get("q")?.trim();
    const global = term
      ? select(
          rows,
          new URLSearchParams({
            q: term,
            sort: params.get("sort") || "recommended",
          }),
          p,
          t,
        )
      : filteredRows;
    matches = global;
    const home = !params.size;
    const lanes = home
      ? discover(matches, p, t)
      : searchResults(filteredRows, global, t);
    get(".cosmos").hidden = !home;
    get(".all-games").hidden = !home;
    get(".all-games").innerHTML =
      `${t("See all", "Ver todos")} · ${matches.length}${icon("chevron-right")}`;
    get("h1").textContent = home
      ? t("Explore all games", "Explorar todos")
      : term
        ? t("Results", "Resultados")
        : t("Explore games", "Explorar juegos");
    const updates = home ? favoriteUpdates(rows, p) : [];
    const news = get(".news");
    news.hidden = !updates.length;
    news.innerHTML = updates.length
      ? `${icon("sparkles")}<button data-act="updates">${t("Updated favorites", "Favoritos actualizados")} · ${updates.length}</button><button data-act="dismiss-updates" aria-label="${t("Dismiss", "Descartar")}">${icon("x")}</button>`
      : "";
    search.value = params.get("q") || "";
    sort.value = params.get("sort") || "recommended";
    const conditions = [...params].filter(([k]) => !["sort", "q"].includes(k));
    const state = params.get("other") || "";
    get('[data-act="reset-search"]').hidden = !search.value;
    for (const el of image("[data-genre]"))
      el.setAttribute(
        "aria-pressed",
        String(
          params.has("genre", el.dataset.genre!) ||
            (!params.has("genre") && el.dataset.genre === "all"),
        ),
      );
    for (const el of image("[data-act]")) {
      const k = el.dataset.act!;
      const selected =
        k === "all"
          ? !conditions.length
          : k === "home"
            ? home
            : k === "catalog"
              ? !home && glyph(state) === "home"
              : k === "filters"
                ? conditions.some(
                    ([a]) => !["device", "input", "genre"].includes(a),
                  )
                : conditions.some(([, x]) => k === x) || k === sort.value;
      el.classList.toggle("on", selected);
      if (el.closest(".quick-filters,.side,.dock"))
        el.setAttribute("aria-pressed", String(selected));
    }
    const fallback =
      ["played", "trend", "best", "votes"].includes(sort.value) &&
      !matches.some(({ g }) => {
        const v = totals[g.id];
        return sort.value === "played"
          ? v?.played
          : sort.value === "trend"
            ? v?.trend
            : v?.count;
      });
    get(".chosen").innerHTML =
      (conditions.length || search.value
        ? `<b>${matches.length} ${matches.length === 1 ? t("game", "juego") : t("games", "juegos")}</b>${conditions.map(([k, v]) => `<button data-remove="${k}" data-value="${v}">${titles[k][v]}${icon("x")}</button>`).join("")}<button data-act="home">${t("Clear all", "Limpiar todo")}</button>`
        : "") +
      (fallback
        ? `<small>${t("Not enough data yet · Editor’s picks", "Aún faltan datos · Selección editorial")}</small>`
        : "");
    observer.disconnect();
    let position = 0;
    const rendered = lanes.map(({ key, title, items }) => {
      const compact = key === "saved" && items.length <= 3;
      const rail = home && key !== "library" && !compact;
      const header =
        title && key !== "library"
          ? `<div class="shelf-heading"><h2>${title}</h2></div>`
          : "";
      const posters = items
        .map((r) =>
          card(
            r,
            p,
            t,
            position++,
            key === "saved" || params.has("other", "saved"),
          ),
        )
        .join("");
      const arrows = rail
        ? [-1, 1]
            .map(
              (dir) =>
                `<button class="slide" data-slide="${dir}" aria-label="${dir < 0 ? t("Previous", "Anterior") : t("Next", "Siguiente")}" hidden>${icon("chevron-right")}</button>`,
            )
            .join("")
        : "";
      return `<section class="shelf-row" data-section="${key}">${header}<div class="shelf-track"><div class="posters${rail ? " strip" : compact ? " save-list" : ""}">${posters}</div>${arrows}</div></section>`;
    });
    const split = home ? lanes.filter((l) => l.key !== "library").length : 0;
    highlights.innerHTML = rendered.slice(0, split).join("");
    highlights.hidden = !split;
    grid.innerHTML =
      rendered.slice(split).join("") ||
      (home
        ? ""
        : `<div class="empty">${toy(search.value ? "search" : "sleep")}<h2>${t("No games found", "No encontramos juegos")}</h2><p>${t("Try another search or clear the filters.", "Prueba otra búsqueda o quita los filtros.")}</p><button data-act="home">${t("Show all", "Ver todos")}</button></div>`);
    for (const strip of image(".strip")) {
      strip.onscroll = () => arrows(strip);
      arrows(strip);
    }
    root.querySelectorAll(".poster").forEach((el) => observer.observe(el));
  }
  function arrows(strip: HTMLElement) {
    const wrap = strip.parentElement!;
    wrap.querySelector<HTMLButtonElement>('[data-slide="-1"]')!.hidden =
      strip.scrollLeft < 2;
    wrap.querySelector<HTMLButtonElement>('[data-slide="1"]')!.hidden =
      strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
  }
  function change(replace = false) {
    const url = new URL(location.href);
    url.search = params.toString();
    if (url.href !== location.href)
      history[replace ? "replaceState" : "pushState"]({}, "", url);
    refresh();
    if (!replace || search === document.activeElement) window.scrollTo(0, 0);
  }
  function toggle(q: URLSearchParams, k: string, v: string) {
    if (q.has(k, v)) {
      q.delete(k, v);
      return;
    }
    if (k === "rating") q.delete(k);
    if (k === "other" && ["recent", "unplayed", "saved"].includes(v)) {
      if (v === "unplayed") {
        q.delete(k, "recent");
        q.delete(k, "saved");
      } else q.delete(k, "unplayed");
    }
    q.append(k, v);
  }
  function clear() {
    for (const k of [...params.keys()]) params.delete(k);
  }
  function facets() {
    get(".facets").innerHTML = Object.entries(sections)
      .map(([key, label]) => {
        const buttons = Object.entries(titles[key])
          .filter(
            ([v]) =>
              key === "rating" ||
              [
                "downloaded",
                "favorites",
                "saved",
                "recent",
                "unplayed",
              ].includes(v) ||
              rows.some((r) => has(r, v, p)),
          )
          .map(
            ([v, s]) =>
              `<button data-group="${key}" data-key="${v}" aria-pressed="${draft.has(key, v)}">${esc(s)}</button>`,
          )
          .join("");
        return buttons
          ? `<fieldset><legend>${label}</legend>${buttons}</fieldset>`
          : "";
      })
      .join("");
    count();
  }
  function count() {
    const n = select(
      rows,
      draft.has("q") ? new URLSearchParams({ q: draft.get("q")! }) : draft,
      p,
      t,
    ).length;
    get("[data-act=apply]").textContent =
      t("Show ", "Ver ") +
      n +
      (n === 1 ? t(" game", " juego") : t(" games", " juegos"));
  }
  function query() {
    const term = search.value;
    if (term) params.set("q", term);
    else params.delete("q");
    change(typing);
    typing = true;
    suggest();
    clearTimeout(timeout);
    timeout = window.setTimeout(
      () =>
        log(
          matches.length ? "search" : "zero",
          matches[0]?.g.id,
          matches.length,
        ),
      450,
    );
  }
  search.oninput = query;
  search.onfocus = suggest;
  search.onkeydown = (e) => {
    if (e.key === "Escape") {
      hide();
      search.blur();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      remember();
      if (active >= 0) (suggestions.children[active] as HTMLElement)?.click();
      else hide();
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    if (suggestions.hidden) suggest();
    const list = suggestions.children;
    if (!list.length) return;
    active =
      (active +
        (e.key === "ArrowDown" ? 1 : active === -1 ? 0 : -1) +
        list.length) %
      list.length;
    for (const node of list)
      node.setAttribute("aria-selected", String(node === list[active]));
    search.setAttribute("aria-activedescendant", list[active].id);
    list[active].scrollIntoView({ block: "nearest" });
  };
  sort.onchange = () => {
    params.set("sort", sort.value);
    change();
    log("sort", "", sort.selectedIndex);
  };
  root.onkeydown = (e) => {
    if (e.key === "Escape") {
      hide();
      account(false);
    }
  };
  root.addEventListener("focusout", (e) => {
    const to = e.relatedTarget as HTMLElement | null;
    if (to && !to.closest(".finder")) hide();
    if (to && !to.closest(".personal")) account(false);
  });
  function collapse(on: boolean) {
    root.classList.toggle("compact", on);
    get("[data-act=collapse]").setAttribute("aria-expanded", String(!on));
  }
  collapse(read("collapsed") === "yes");
  root.onclick = (e) => {
    const el = e.target as Element;
    if (!el.closest(".finder")) {
      hide();
      typing = false;
    }
    const btn = el.closest<HTMLElement>("button,a");
    if (btn?.dataset.act !== "menu") account(false);
    if (!btn) return;
    const { act, genre, group, key, remove, value, term, quick } = btn.dataset;
    if (btn.dataset.slide) {
      const strip = btn.parentElement!.querySelector<HTMLElement>(".strip")!;
      strip.scrollBy({
        left: Number(btn.dataset.slide) * strip.clientWidth,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
      return;
    }
    if (term) {
      search.value = term;
      query();
      hide();
      return;
    }
    if (btn.matches("a.game-link") || quick) {
      const id = (quick || btn.getAttribute("href")!).split("/")[2];
      remember();
      log("click", id, 0, btn.dataset.pick || source());
      if (params.has("other", "saved") || btn.closest('[data-section="saved"]'))
        log("continue", id);
      return;
    }
    if (genre) {
      params.delete("genre");
      if (genre !== "all") params.set("genre", genre);
      change();
      log("category", "", Object.keys(genres).indexOf(genre));
      return;
    }
    if (group && key) {
      toggle(draft, group, key);
      btn.setAttribute("aria-pressed", String(draft.has(group, key)));
      count();
      return;
    }
    if (remove && value) {
      params.delete(remove, value);
      change();
      return;
    }
    if (!act) return;
    log(
      "nav",
      "",
      Array.from(
        new Set(Array.from(image("[data-act]"), (n) => n.dataset.act)),
      ).indexOf(act),
    );
    switch (act) {
      case "updates":
      case "dismiss-updates":
        acknowledge(favoriteUpdates(rows, p));
        if (act === "updates") {
          clear();
          params.append("other", "favorites");
          params.append("other", "updated");
        } else {
          get(".news").hidden = true;
          return;
        }
        break;
      case "catalog":
        clear();
        params.set("sort", "recommended");
        break;
      case "collapse":
        collapse(!root.classList.contains("compact"));
        write("collapsed", root.classList.contains("compact") ? "yes" : "no");
        return;
      case "menu":
        account(menu.hidden);
        return;
      case "profile":
      case "achievements":
        profile(p, t, modal, save, catalog);
        if (act === "achievements")
          document
            .querySelector("dialog[open] #achievements")
            ?.scrollIntoView();
        return;
      case "settings":
      case "language":
        settings();
        if (act === "language")
          document.querySelector<HTMLElement>("#lang")?.focus();
        return;
      case "install":
        install();
        return;
      case "help":
        modal(
          `<h2>${t("Help", "Ayuda")}</h2><p>${t("Tap a cover for controls and instructions. Hearts and progress are saved on this device. Download a game from its page for offline play.", "Toca una portada para ver los controles y las instrucciones. Los favoritos y el progreso se guardan en este dispositivo. Descarga un juego desde su ficha para jugar sin conexión.")}</p><a href="mailto:support@atsgames.com">support@atsgames.com</a>`,
        );
        return;
      case "reset-search":
        search.value = "";
        query();
        hide();
        return;
      case "random": {
        const prev = historyList("surprises"),
          r = surprise(matches, p, prev);
        if (!r) {
          notify(
            t(
              "No compatible games. Try clearing your filters.",
              "Sin juegos compatibles. Prueba a quitar los filtros.",
            ),
          );
          return;
        }
        write("surprises", JSON.stringify([r.g.id, ...prev].slice(0, 4)));
        log("banner", r.g.id);
        log("surprise", r.g.id, 0, "featured");
        const link = document.createElement("a");
        link.href = r.saved ? modeUrl(r.g, r.saved.id) : href(r.g, p);
        link.className = "game-link";
        link.dataset.pick = "featured";
        grid.append(link);
        link.click();
        return;
      }

      case "home":
        clear();
        bar.scrollLeft = 0;
        break;
      case "all":
        for (const k of Object.keys(titles)) params.delete(k);
        break;
      case "filters":
        draft = new URLSearchParams(params);
        facets();
        sheet.showModal();
        get(".facets").scrollTop = 0;
        return;
      case "apply":
        clear();
        draft.forEach((v, k) => params.append(k, v));
        sheet.close();
        log("filter", "", params.size);
        break;
      case "clear":
        draft = new URLSearchParams();
        facets();
        return;
      case "close":
        sheet.close();
        return;
      case "trend":
      case "played":
      case "best":
        params.set("sort", act);
        break;
      case "mobile":
      case "desktop":
      case "gamepad":
        toggle(params, act === "gamepad" ? "input" : "device", act);
        log(act === "gamepad" ? "pad" : "device", "", act === "mobile" ? 1 : 2);
        break;
      default: {
        const k = Object.keys(titles).find((k) =>
          Object.hasOwn(titles[k], act),
        );
        if (k) {
          clear();
          params.set(k, act);
          if (act === "recent") params.set("sort", "recent");
        }
      }
    }
    change();
  };
  const dots = get(".dots");
  function pages() {
    const n = Math.ceil(bar.scrollWidth / Math.max(1, bar.clientWidth));
    const i = Math.round(
      (bar.scrollLeft / Math.max(1, bar.scrollWidth - bar.clientWidth)) *
        (n - 1),
    );
    dots.innerHTML = Array.from(
      { length: n },
      (_, j) => `<i class="${i === j ? "active" : ""}"></i>`,
    ).join("");
  }
  const resize = new ResizeObserver(() => {
    pages();
    image(".strip").forEach(arrows);
  });
  resize.observe(grid);
  resize.observe(highlights);
  resize.observe(bar);
  bar.onscroll = pages;
  const channel = new AbortController();
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        e.key !== "/" ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector("dialog[open]") ||
        (e.target as Element)?.closest?.(
          "input,textarea,select,[contenteditable]",
        )
      )
        return;
      e.preventDefault();
      search.focus();
      search.select();
    },
    { signal: channel.signal },
  );
  window.addEventListener(
    "gamepadconnected",
    (e) => {
      if (e.gamepad.mapping !== "standard") return;
      const tag = /sony|dual|playstation/i.test(e.gamepad.id) ? "×" : "A";
      get("#pad-status").innerHTML =
        `<button data-act="gamepad">${icon("gamepad-2")}${t("Controller connected · Browse", "Control conectado · Ver juegos")} (${tag})</button>`;
      log("pad");
    },
    { signal: channel.signal },
  );
  window.addEventListener(
    "gamepaddisconnected",
    () => {
      get("#pad-status").replaceChildren();
      notify(t("Controller disconnected", "Control desconectado"));
    },
    { signal: channel.signal },
  );
  refresh();
  function enhance() {
    if (!root.isConnected) return;
    if (
      (!params.size &&
        !ranked &&
        Object.values(totals).some((x) => x.trend > 0 || x.played > 0)) ||
      params.has("rating") ||
      params.has("network", "downloaded") ||
      ["best", "votes", "played", "trend"].includes(sort.value)
    ) {
      refresh();
      return;
    }
    const times = labels(t).time;
    const byId = new Map(rows.map((r) => [r.g.id, r.g]));
    for (const el of image(".poster")) {
      const g = byId.get(el.dataset.id!)!;
      el.querySelector(".stars")!.outerHTML = summary(g.id, times[duration(g)]);
    }
  }
  void aggregate().then(enhance);
  if ("serviceWorker" in navigator)
    void ask("inventory")
      .then(({ ids }) => {
        if (!root.isConnected || !ids) return;
        ids.forEach((id) => downloaded.add(id));
        rows = indexGames(catalog, p, t, downloaded);
        enhance();
      })
      .catch(() => {});
  function offsets() {
    return Object.fromEntries(
      Array.from(image(".strip")).map((el) => [
        el.closest<HTMLElement>("[data-section]")!.dataset.section!,
        el.scrollLeft,
      ]),
    );
  }
  for (const el of image(".strip")) {
    const name = el.closest<HTMLElement>("[data-section]")!.dataset.section!;
    el.scrollLeft = history.state?.shelves?.[name] ?? 0;
  }
  const y = history.state?.scroll;
  if (y) window.scrollTo(0, y);
  return {
    offsets,
    favorite() {
      if (params.has("other", "favorites")) refresh();
      else if (!favoriteUpdates(rows, p).length) get(".news").hidden = true;
    },
    dispose() {
      observer.disconnect();
      resize.disconnect();
      channel.abort();
      clearTimeout(timeout);
    },
  };
}
