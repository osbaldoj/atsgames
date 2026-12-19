import {
  siteName,
  arcadePath,
  pageData,
  homeCover,
  homeMetadata,
  gameTitle,
  collectionTitle,
} from "./metadata.mjs";
import { mountCatalog } from "./catalog/controller";
import { rating } from "./catalog/ratings";
import { testingControl } from "./kit/testing";
import { rateButton } from "./kit/rate";
import { badges as deviceBadges, brand } from "./catalog/ui";
import { checkpoint } from "./kit/progress";
import { labels, duration } from "./catalog/model";
import {
  appScope,
  canonicalOrigin,
  isHome,
  legacyStudioTarget,
  primaryHome,
  homeEdition,
  setAlternates,
  siteHome,
  studio,
} from "./kit/entry";
import {
  challenge,
  dailyPage,
  awardDaily,
  mateTask,
  invitation,
  objective,
} from "./kit/daily";
import { downloads } from "./kit/downloads";
import { stats } from "./kit/progress";
import { mountControls,reportLink } from "./catalog/detail";
import { recommend, isFavorite } from "./kit/discovery";
import { bindPreviews, stopPreview } from "./kit/preview";
import collections from "./collections.json";
import { monitor } from "./kit/diagnostics";
import { clearChallengeRoute } from "./kit/pause";
import { Party } from "./kit/rooms";
declare const __ROOMS__: boolean;
let party: Party | undefined;
import { Input, prefersTouch } from "./kit/input";
import { PlayArea, standalone } from "./kit/play-area";
import { Sound } from "./kit/sound";
import { q, svg, btn, type Copy, type Game, type Module } from "./kit/core";
declare const __QA__: boolean;
import {
  library as drawLibrary,
  owns,
  findListing,
  modeUrl,
  currentHub,
  hubPath,
  profile,
  avatar,
  action,
  url,
  art,
  type Listing,
} from "./kit/library";
import { migrate, Session, key, periods, badges } from "./kit/profile";
import { activity } from "./kit/activity";
import { measurement } from "./kit/measurement";
import { telemetry } from "./kit/telemetry";
import { notify } from "./kit/feedback";
const previousStudio = legacyStudioTarget(new URL(location.href));
if (previousStudio) location.replace(previousStudio);
const catalog: Listing[] = JSON.parse(document.body.dataset.games!);
// Only a bookmarked unlisted page includes a separate launch descriptor.
const routes: Listing[] = document.body.dataset.direct
  ? [...catalog, JSON.parse(document.body.dataset.direct)]
  : catalog;
const main = q("main"),
  dialog = q<HTMLDialogElement>("dialog");
let raw: string | null = null;
try {
  raw = localStorage.getItem(key);
} catch {}
const state = migrate(raw, navigator.language.startsWith("es") ? "es" : "en");
periods(state, Date.now());
let session: Session | undefined,
  roundActive = true,
  ended = false,
  clock = 0;
const reduce = () =>
  state.motion === "reduce" ||
  (state.motion === "system" &&
    matchMedia("(prefers-reduced-motion:reduce)").matches);
document.body.classList.toggle("reduce",reduce());
function store() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    document.body.classList.add("temporary");
  }
}
const lang = new URLSearchParams(location.search).get("lang");
function changeEdition(next: URL, language: string) {
  const id = next.pathname.split("/")[2];
  if (homeEdition(next.pathname)) next.pathname = siteHome(language);
  else if (catalog.some(g => g.id === id) || collections.some(c => c.id === id))
    next.pathname = arcadePath(id, language);
}
if (location.pathname.endsWith(siteHome("es")) && state.language !== "es") {
  state.language = "es";
  store();
}
if (lang === "es" || lang === "en") {
  state.language = lang;
  store();
  const next = new URL(location.href);
  next.searchParams.delete("lang");
  // Keep old campaign links on the root and the installed app's start page.
  if (next.pathname !== primaryHome) changeEdition(next, lang);
  history.replaceState(history.state, "", next);
}
const es = state.language === "es",
  i = +es,
  t: Copy = (a, b) => (es ? b : a);
document.documentElement.lang = state.language;
for (const g of routes) {
  if (g.names) g.title = g.names[i];
  if (/^ja(?:-|$)|-JP$/i.test(navigator.language))
    g.title = g.title.replaceAll("Sudoku", "Number Place");
}
function metadata(
  title: string,
  description: string,
  path: string,
  cover: string,
  name = siteName,
  type = "WebSite",
) {
  document.title = title;
  const href = canonicalOrigin + path;
  const id = path.split("/")[2] ?? "";
  const hidden = type === "VideoGame" && !catalog.some(g => g.id === id);
  setAlternates(hidden ? null : id);
  const schema = document.querySelector<HTMLScriptElement>("#page-schema");
  if (hidden) {
    schema?.remove();
  } else {
    document.querySelector('meta[name="robots"][content="noindex, follow"]')?.remove();
    const data = schema ?? document.createElement("script");
    data.id = "page-schema";
    data.type = "application/ld+json";
    data.textContent = pageData(canonicalOrigin, path, siteHome(state.language),
      state.language, type, name, description, cover);
    if (!schema) document.head.append(data);
  }
  q<HTMLLinkElement>('link[rel="canonical"]').href = href;
  for (const [selector, value] of [
    ['name="description"', description],
    ['property="og:title"', title],
    ['property="og:description"', description],
    ['property="og:url"', href],
    ['property="og:image"', canonicalOrigin + art(cover)],
    ['name="twitter:image"', canonicalOrigin + art(cover)],
    ['name="twitter:title"', title],
    ['name="twitter:description"', description],
  ])
    q<HTMLMetaElement>("meta[" + selector + "]").content = value;
}
const hub = hubPath("classics");
const inHub = currentHub;
const classicLink = () =>
  `<a class="classics-link" href="${hub}">${t("Classics", "Clásicos")}</a>`;
const area = new PlayArea(main, t);
const input = new Input(),
  audio = new Sound(state.volume, state.sfx);
// Keep installed and offline navigation inside the existing app scope.
const entry = isHome()
  ? location.pathname
  : history.state?.arcadeHome && isHome(history.state.arcadeHome)
    ? history.state.arcadeHome
    : location.pathname.endsWith(siteHome("es")) ? siteHome("es") : appScope;
const homePath = () => (standalone() || !navigator.onLine ? appScope : entry);
window.addEventListener("online", () => {
  if (phase === "browse") void registration?.update().catch(() => {});
});
let selected = findListing(routes, location.pathname.split("/")[2]);
let game: Game | undefined,
  phase = "browse",
  beforeInstall: (Event & { prompt?: () => Promise<void> }) | undefined;
let generation = 0,
  dpr = 1.5,
  last = 0,
  acc = 0,
  frames = 0,
  sample = 0;
const reports = measurement(t, !__QA__, () => session?.activeSeconds ?? 0);
let discovery: ReturnType<typeof mountCatalog> | undefined;
const returning = state.recent.length > 0;
let via = "direct",
  filtered = false;
function track(name: string, id = "", n = 0, source = via, filters = filtered) {
  if (name === "click" || name === "surprise") {
    via = source;
    filtered = filters;
  }
  reports.track(name, id, n, source, filters, returning);
}
const event = telemetry(reports.handle);
let diagnostics: ReturnType<typeof monitor> | undefined;

if (__QA__) Object.assign(window, { atsSnapshot: () => game?.snapshot() });
const preference = (g: Listing) =>
  (state.options[g.id] ??= { sensitivity: 1 });
function showRating() {
  if (!selected || dialog.open) return;
  const item = findListing(routes, selected.id) ?? selected;
  modal('<div class="rating-sheet"><h2></h2></div>');
  const sheet = dialog.querySelector<HTMLElement>(".rating-sheet")!;
  sheet.querySelector("h2")!.textContent = item.title;
  rating(sheet, item.id, t, track, true);
  input.reset();
  dialog.addEventListener("close", () => {
    input.reset();
    last = performance.now();
  }, { once: true });
}
// Handle the shared action before game-specific menu navigation.
main.addEventListener("click", (e) => {
  if (!(e.target instanceof Element) || !e.target.closest("[data-rate-game]")) return;
  e.preventDefault();
  e.stopPropagation();
  showRating();
}, true);
function gameSettings(g: Listing) {
  const pref = preference(g);
  modal(`<h2>${g.title}</h2><p>${g.controls?.[i] ?? g.genre[i]}</p>
 <label>${t("Sensitivity", "Sensibilidad")}<input type="range" min="50" max="150" value="${pref.sensitivity * 100}" id="sense"></label>`);
  q<HTMLInputElement>("#sense").oninput = (e) => {
    pref.sensitivity = +(e.target as HTMLInputElement).value / 100;
    store();
  };
}
function modal(body: string) {
  dialog.innerHTML = btn("close", "close", t("Close", "Cerrar")) + body;
  dialog.querySelector<HTMLButtonElement>("#close")!.onclick = () => dialog.close();
  if (!dialog.open) dialog.showModal();
}
function myActivity() {
  modal(activity(catalog, state, t, selected?.id));
  const note = document.createElement("p");
  dialog.querySelector("h2")!.after(note);
  reports.showStatus(note);
  const options = document.createElement("div");
  note.after(options);
  reports.preferences(options, true);
  if (phase !== "browse") return;
  dialog.insertAdjacentHTML("beforeend", action("activity-settings", t("Settings", "Ajustes")));
  q("#activity-settings").onclick = settings;
}
function settings() {
  modal(`<h2>${t("Settings", "Ajustes")}</h2>
 <label>${t("Volume", "Volumen")}<input type="range" id="volume" min="0" max="100" value="${state.volume * 100}"></label>
 <label>${t("Effects", "Efectos")}<input type="range" id="sfx" min="0" max="100" value="${state.sfx * 100}"></label>
 <label>${t("Motion", "Movimiento")}<select id="motion">${["system", "reduce", "full"].map((v, j) => `<option value="${v}" ${state.motion === v ? "selected" : ""}>${(es ? ["Sistema", "Reducir", "Completo"] : ["System", "Reduced", "Full"])[j]}</option>`).join("")}</select></label>
 <label>${t("Graphics", "Gráficos")}<select id="quality">${["auto", "low", "medium", "high"].map((v, j) => `<option value="${v}" ${v === state.graphics ? "selected" : ""}>${(es ? ["Auto", "Bajos", "Medios", "Altos"] : ["Auto", "Low", "Medium", "High"])[j]}</option>`).join("")}</select></label>
 <label>${t("Language", "Idioma")}<select id="lang"><option value="en">English</option><option value="es" ${es ? "selected" : ""}>Español</option></select></label>
 ${"serviceWorker" in navigator ? action("manage-downloads", t("Manage downloads", "Administrar descargas")) : ""}
 <p>${t("Your scores and settings stay on this device.", "Tus récords y ajustes se guardan en este dispositivo.")}</p>`);
  dialog.insertAdjacentHTML("beforeend", action("activity", t("My play time", "Mi tiempo de juego")));
  q("#activity").onclick = myActivity;
  testingControl(dialog, t);
  reports.preferences(dialog, true);
  const manager = q("#manage-downloads");
  if (manager)
    manager.onclick = () =>
      void downloads(routes, t, modal, (g) => {
        const offline = q<HTMLButtonElement>("#offline");
        if (offline && selected && owns(g, selected.id))
          void storage(g, offline);
      });
  q<HTMLInputElement>("#sfx").oninput = (e) => {
    state.sfx = +(e.target as HTMLInputElement).value / 100;
    audio.set(state.volume, state.sfx);
    store();
  };
  q<HTMLSelectElement>("#motion").onchange = (e) => {
    state.motion = (e.target as HTMLSelectElement).value;
    document.body.classList.toggle("reduce",reduce());
    if (!document.body.classList.contains("playing")) bindPreviews(main,!reduce() && state.graphics !== "low" && !modestDevice);
    store();
  };
  q<HTMLInputElement>("#volume").oninput = (e) => {
    state.volume = +(e.target as HTMLInputElement).value / 100;
    audio.unlock();
    audio.set(state.volume);
    audio.tone(340, 460, 0.1);
    store();
  };
  q<HTMLSelectElement>("#quality").onchange = (e) => {
    state.graphics = (e.target as HTMLSelectElement).value;
    store();
  };
  q<HTMLSelectElement>("#lang").onchange = () => {
    state.language = es ? "en" : "es";
    store();
    const target = new URL(location.href);
    changeEdition(target, state.language);
    if (target.href === location.href) location.reload();
    else location.replace(target);
  };
}
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  beforeInstall = e;
});
window.addEventListener("appinstalled", () => {
  beforeInstall = undefined;
  q("#install")?.remove();
});
function install() {
  if (beforeInstall?.prompt) {
    void beforeInstall.prompt();
    beforeInstall = undefined;
    return;
  }
  // The public landing pages are outside the installed app's scope.
  const firstStep = homeEdition()
    ? `<a class="install-target" href="${appScope}">${t("Open the app start page", "Abrir la página de inicio de la app")} →</a>`
    : "";
  modal(`<h2>${t("Install Arcade", "Instalar Arcade")}</h2>${firstStep}
    <p>${t("In Safari on iPhone or iPad, tap Share, then Add to Home Screen.", "En Safari para iPhone o iPad, toca Compartir y luego Agregar a inicio.")}</p>
    <p>${t("In other browsers, look for Install app in the browser menu. Download each game separately for offline play.", "En otros navegadores busca Instalar aplicación en el menú. Descarga cada juego por separado para jugar sin conexión.")}</p>`);
}
let registration: ServiceWorkerRegistration | undefined;
function offerUpdate() {
  const slot = q("#update"),
    worker = registration?.waiting;
  if (
    !slot ||
    !worker ||
    !navigator.serviceWorker.controller ||
    phase !== "browse"
  )
    return;
  const update = document.createElement("button");
  update.textContent = t("Apply update", "Aplicar actualización");
  update.onclick = () => {
    const channel = new MessageChannel();
    const reload = () => {
      if (phase === "browse") location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", reload, {
      once: true,
    });
    channel.port1.onmessage = () => {
      navigator.serviceWorker.removeEventListener("controllerchange", reload);
      slot.textContent = t(
        "Close other Arcade tabs to update.",
        "Cierra las otras pestañas de Arcade para actualizar.",
      );
    };
    update.disabled = true;
    worker.postMessage({ action: "apply" }, [channel.port2]);
  };
  slot.replaceChildren(update);
}
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/games/sw.js", { scope: appScope })
    .then((r) => {
      registration = r;
      const refreshOffline = () => {
        const button = q<HTMLButtonElement>("#offline");
        if (button && selected && r.active && button.hidden) {
          button.hidden = false;
          void storage(findListing(routes, selected.id) ?? selected, button);
        }
      };
      refreshOffline();
      // A client that entered at / may not be controlled by /games/. The
      // registration can still deliver messages to its active worker.
      r.installing?.addEventListener("statechange", refreshOffline);
      offerUpdate();
      r.addEventListener("updatefound", () =>
        r.installing?.addEventListener("statechange", () =>
          setTimeout(offerUpdate, 0),
        ),
      );
    })
    .catch(() => {});
}
async function storage(
  g: Listing,
  button: HTMLButtonElement,
  action = "status",
) {
  button.disabled = true;
  const worker = registration?.active;
  if (!worker) return;
  const channel = new MessageChannel();
  channel.port1.onmessage = ({ data }) => {
    if (data.progress) {
      button.textContent = Math.round(data.progress * 100) + "%";
      return;
    }
    channel.port1.close();
    button.disabled = false;
    const label = data.error
      ? t("Retry download", "Reintentar")
      : data.have
        ? t("Remove download", "Quitar descarga")
        : t("Save offline", "Guardar sin conexión");
    button.innerHTML =
      svg(data.have ? "check" : "download") +
      label +
      " · " +
      ((g.downloadBytes ?? g.bytes) / 1e6).toFixed(1) +
      " MB";
    button.onclick = () =>
      void storage(g, button, data.have ? "remove" : "get");
  };
  worker?.postMessage({ id: g.id, action }, [channel.port2]);
}
function header() {
  return `<header><a class="brand" aria-label="ats.Games" href="${homePath()}">${brand}</a>
 <nav class="site-links" aria-label="${t("Explore", "Explorar")}"><a class="studio-link" href="${studio(state.language)}">${t("Studio", "Estudio")}</a>${location.pathname !== hub ? classicLink() : ""}${isHome() ? '<a class="calendar-link" href="${hubPath("daily")}">ATS Daily</a>' : ""}</nav>
 <nav class="arcade-tools" aria-label="${t("Arcade tools", "Opciones de Arcade")}">
 ${isHome() ? btn("find-games", "search", t("Search games", "Buscar juegos")) : ""}
 ${!standalone() ? action("install", svg("download") + t("Install", "Instalar")) : ""}
 <button id="profile" class="icon" aria-label="${t("Player", "Jugador")}">${avatar(state.avatar)}</button>
 ${btn("settings", "settings", t("Settings", "Ajustes"))}</nav></header>`;
}
let detailScope:AbortController|undefined;
function wireHeader() {
  q("#settings").onclick = settings;
  const anchor =
    main.querySelector(".game-more, .arcade-categories") ?? q("#library");
  if (anchor) {
    const slot = document.createElement("div");
    anchor.after(slot);
    reports.preferences(slot);
  }
  if (q("#find-games"))
    q("#find-games").onclick = () => {
      const search = q<HTMLInputElement>("#search");
      search.focus({ preventScroll: true });
      search.select();
      q("#library").scrollIntoView({ behavior: "instant" });
    };
  q("#profile").onclick = () => profile(state, t, modal, store, catalog);
  if (q("#install")) q("#install").onclick = install;
  offerUpdate();
}
const stripObserver = new ResizeObserver((entries) =>
  entries.forEach((entry) => refreshArrows(entry.target as HTMLElement)),
);
function refreshArrows(strip: HTMLElement) {
  const limit = strip.scrollWidth - strip.clientWidth;
  const nav = strip.closest(".rail")!.querySelector<HTMLElement>(".rail-nav")!;
  nav.hidden = limit < 2;
  for (const button of nav.querySelectorAll<HTMLButtonElement>("[data-step]"))
    button.disabled =
      Number(button.dataset.step) < 0
        ? strip.scrollLeft <= 1
        : strip.scrollLeft >= limit - 1;
}

function wireRails(container: HTMLElement) {
  for (const rail of container.querySelectorAll<HTMLElement>(".rail")) {
    const strip = rail.querySelector<HTMLElement>(".strip")!;
    stripObserver.observe(strip);
    strip.onscroll = () => refreshArrows(strip);
    for (const arrow of rail.querySelectorAll<HTMLButtonElement>("[data-step]"))
      arrow.onclick = () =>
        strip.scrollBy({
          left: Number(arrow.dataset.step) * strip.clientWidth * 0.85,
          behavior: reduce() ? "instant" : "smooth",
        });
  }
}
function collection() {
  stripObserver.disconnect();
  const classic = inHub();
  if (!classic) {
    via = "browse";
    filtered = false;
    selected = undefined;
    const home = homeMetadata(catalog.length, i);
    metadata(
      home.title,
      home.description,
      homeEdition()?.path ?? primaryHome,
      homeCover,
    );
    discovery = mountCatalog({
      main,
      p: state,
      catalog,
      t,
      save: store,
      modal,
      settings,
      install,
      installed: standalone(),
      track,
    });
    reports.preferences(q("#consent"));
    bindPreviews(main, !reduce() && state.graphics !== "low" && !modestDevice);
    offerUpdate();
    return;
  }
  const titles =
    classic.picks?.map((id) => catalog.find((g) => g.id === id)!) ??
    catalog
      .filter((g) => g.hubs.includes(classic.id))
      .sort((a, b) =>
        classic.latest ? (a.releaseOrder ?? 0) - (b.releaseOrder ?? 0) : 0,
      );
  const name = classic.names[i];
  const intro =
    classic?.copy[i] ??
    t(
      "Race, explore or solve a puzzle. Play right here, no account needed.",
      "Carreras, aventuras y clásicos. Juega aquí mismo, sin crear una cuenta.",
    );
  selected = undefined;
  metadata(
    collectionTitle(classic, i),
    intro,
    classic ? location.pathname : (homeEdition()?.path ?? primaryHome),
    titles[0].cover,
    name,
    "CollectionPage",
  );
  main.innerHTML =
    header() +
    `
 ${classic ? `<a class="return" href="${homePath()}">${svg("back")} ${siteName}</a>` : ""}
 ${
   classic?.daily
     ? dailyPage(state, catalog, t)
     : `<section class="lobby traditional"><div class="welcome"><h1>${name}<b>.</b></h1><p>${intro}</p><button id="explore" class="primary">${t("Explore games", "Explorar juegos")} ↓</button></div>
 <div class="picks">${titles
   .slice(0, 3)
   .map(
     (g) =>
       `<a href="${url(g)}"><img src="${art(g.thumbnail ?? g.cover)}" alt=""><strong>${g.title}</strong></a>`,
   )
   .join("")}</div></section>`
 }
 <span id="update" role="status"></span><section id="library" tabindex="-1" aria-label="${t("Games", "Juegos")}"></section>`;
  wireHeader();
  drawLibrary(catalog, titles[0], state, t);
  const tactics = q("#tactics");
  if (tactics)
    void import("./kit/tactics")
      .then(({ mountTactics }) => {
        if (tactics.isConnected) {
          const task = mateTask();
          mountTactics(tactics, task.day, t, () => {
            const xp = awardDaily(state, task, 0, true);
            if (xp) {
              store();
              notify("ATS Daily · +" + xp + " XP");
            }
          });
        }
      })
      .catch(() => {
        tactics.textContent = t(
          "Reconnect to load the chess puzzle.",
          "Vuelve a conectarte para cargar el reto de ajedrez.",
        );
      });
  wireRails(main);
  bindPreviews(main, !reduce() && state.graphics !== "low" && !modestDevice);
  if (q("#explore"))
    q("#explore").onclick = () => {
      q("#library").focus({ preventScroll: true });
      q("#library").scrollIntoView({
        behavior: reduce() ? "instant" : "smooth",
      });
    };
}
main.addEventListener("click", (e) => {
  if (discovery && (e.target as Element).closest(".game-link,[data-quick]"))
    history.replaceState({ ...history.state, scroll: scrollY, shelves: discovery.offsets() }, "");
  if (
    phase === "browse" &&
    history.state?.fromArcade &&
    (e.target as Element).closest(".return, .brand") &&
    !e.ctrlKey &&
    !e.metaKey
  ) {
    e.preventDefault();
    history.back();
    return;
  }
  const pick = (e.target as Element).closest<HTMLAnchorElement>(".game-link");
  if (
    pick &&
    phase === "browse" &&
    e.button === 0 &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.shiftKey
  ) {
    const item = findListing(routes, pick.pathname.split("/")[2]);
    if (item) {
      e.preventDefault();
      history.pushState(
        { fromArcade: isHome(), arcadeHome: entry },
        "",
        pick.href,
      );
      list(item);
      window.scrollTo(0, 0);
      return;
    }
  }
  const button = (e.target as Element).closest<HTMLButtonElement>("button");
  if (!button || phase !== "browse") return;
  const { quick, save } = button.dataset;
  if (quick) {
    const next = new URL(quick, location.href);
    const item = findListing(routes, next.pathname.split("/")[2]);
    if (!item) return;
    history.pushState({ fromArcade: isHome(), arcadeHome: entry }, "", next);
    list(item, e);
  } else if (save) {
    const item = findListing(routes, save)!;
    const on = isFavorite(item, state);
    state.favorites = on
      ? state.favorites.filter((id) => !owns(item, id))
      : [...state.favorites, item.id];
    store();
    for (const el of main.querySelectorAll(`[data-save="${save}"]`))
      el.setAttribute("aria-pressed", String(!on));
    track(on ? "unfavorite" : "favorite", item.id);
    discovery?.favorite();
  }
});
function list(item: Listing, quick?: MouseEvent) {
  detailScope?.abort();
  discovery?.dispose();
  discovery = undefined;
  if (inHub() || isHome()) {
    collection();
    return;
  }
  const query = new URL(location.href);
  const legacy = item.modes?.find(
    (m) => m.id !== item.id && query.pathname === appScope + m.id + "/",
  );
  const mode =
    legacy ??
    item.modes?.find((m) => m.key === query.searchParams.get("mode")) ??
    item.modes?.[0];
  if (legacy) {
    query.pathname = url(item);
    query.searchParams.set("mode", legacy.key);
    history.replaceState(null, "", query);
  }
  const g = mode ? { ...item, ...mode } : item;
  if (!quick) track("detail", item.id);
  const special = challenge(g, query);
  const mission =
    special?.kind === "daily"
      ? "ATS Daily · " + objective(special.task, t)
      : special?.kind === "friend"
        ? (special.name ? special.name + " · " : "") +
          t("Beat this score", "Supera esta marca") +
          " · " +
          special.score +
          (special.race
            ? t(" · Track ", " · Pista ") +
              (special.race.track + 1) +
              t(" · Fixed setup", " · Ajustes fijos")
            : "") +
          " · " +
          t("Unverified", "Sin verificar")
        : query.hash.startsWith("#duel=") || query.searchParams.has("daily")
          ? t("Invalid or expired challenge", "Reto inválido o caducado")
          : "";
  selected = g;
  const parent =
    special?.kind === "daily"
      ? collections.find((c) => c.daily)
      : g.classic && !history.state?.fromArcade
        ? (collections.find((c) => c.category === g.category) ??
          collections.find((c) => c.classic))
        : undefined;
  const fav = state.favorites.some((id) => owns(item, id)),
    best = state.games[g.id]?.best ?? 0;

  event("game_open", { id: g.id });
  main.innerHTML = `${header()}
 <a class="return" href="${parent ? hubPath(parent.id) : homePath()}">${svg("back")}${parent?.names[i] ?? t("All games", "Todos los juegos")}</a>
 <section data-preview="${g.preview ?? ""}" class="hero ${g.id} ${g.classic ? "classic-hero" : ""}"><img src="${art(g.cover)}" alt="${g.title}">
 ${g.preview ? `<button id="preview" aria-label="${t("Gameplay preview", "Vista previa")}">${svg("play")}</button>` : ""}
 <div class="info"><div class="eyebrow"><i></i>${mode ? g.genre[i] : (g.subtitle ?? g.genre)[i]}</div>
 <h1>${g.classic ? g.title : g.title.split(" ").join(" <br>")}</h1>
 <p>${g.description[i]}</p>
 ${mission ? `<div class="mission">${mission} <a href="${modeUrl(item, g.id)}">${t("Normal game", "Partida normal")}</a></div>` : ""}
 ${item.modes ? `<div class="mode-switch" role="group" aria-label="${item.modeLabel?.[i] ?? t("Board size", "Tamaño del tablero")}">${item.modes.map((m) => `<button data-mode="${m.key}" aria-pressed="${mode === m}">${m.label[i]}</button>`).join("")}</div>` : ""}
 <div class="row">${action("play", special ? t("Play challenge", "Jugar reto") : checkpoint(item, state, t)?.id === g.id ? t("Continue", "Continuar") : t("Play now", "Jugar ahora"), true)}${btn("favorite", "heart", t("Favorite", "Favorito"))}</div>
 </div></section>
 <div class="below game-social"><div>${deviceBadges(g,t)}<small>${labels(t).time[duration(g)]}</small><span>${svg("pad")}${g.opponent ? t("1–2 players · Vs. computer or local", "1–2 jugadores · Contra la máquina o en local") : g.classic && g.players === 2 ? t("2 local players", "2 jugadores locales") : g.players === 1 || ((typeof __ROOMS__ === "undefined" || !__ROOMS__) && !g.local) ? t("1 player", "1 jugador") : t("1–2 players", "1–2 jugadores")}</span></div>${"serviceWorker" in navigator && g.offline ? '<button id="offline" disabled hidden></button>' : ""}</div>
 <button id="game-activity" type="button"></button>
 <section class="media-gallery"><h2>${t("Gameplay", "En partida")}</h2>
 <div class="shots">${g.preview&&navigator.onLine?`<button class="watch" aria-label="${t("Play preview","Ver video")}"><img src="${art(g.thumbnail||g.cover)}" alt="">${svg("play")}</button>`:""}${g.shots.map((s, j) => `<button><img loading="lazy" src="${art(s)}" alt="${g.title} · ${j + 1}"></button>`).join("")}</div></section>
 <div class="game-meta"><div id="bindings"></div><div class="game-actions"><div class="row">${g.playPath ? "" : btn("game-options", "settings", t("Game settings", "Ajustes del juego"))}${action("share", t("Share", "Compartir"))}</div>
 ${g.playPath?"":`<div class="progress-line"><div><b>${t("Personal best","Récord personal")} · ${best||"—"}</b><small>${stats(g,state,t)}</small></div>${action("view-achievements",t("Achievements","Logros"))}</div>`}</div></div>
 <span id="update" role="status"></span>
 <div id="library"></div>
 ${item.hubs.length ? `<aside class="related-categories">
 ${item.tip ? `<p><strong>${t("Playing tip", "Consejo para jugar")}</strong> ${item.tip[i]}</p>` : ""}
 <nav aria-label="${t("Categories","Categorías")}">${collections.filter(h => item.hubs.includes(h.id)).map(h => `<a href="${hubPath(h.id)}">${h.names[i]}</a>`).join("")}</nav>
 </aside>` : ""}
 <div class="game-more">${reportLink(g,t)}<button id="privacy-options">${t("Privacy and statistics","Privacidad y estadísticas")}</button></div>
 `;
  detailScope=new AbortController();
  mountControls(q("#bindings"),g,t,detailScope.signal);
  q("#privacy-options").onclick=settings;
  const activityButton = q("#game-activity");
  reports.showActivity(activityButton);
  activityButton.onclick = myActivity;
  if(!g.playPath)q("#view-achievements").onclick=()=>{
    profile(state,t,modal,store,catalog);
    dialog.querySelector("#achievements")?.scrollIntoView();
  };
  if(!g.shots.length && !g.preview)q(".media-gallery").remove();
  rating(q(".game-social"), item.id, t, track);
  if (location.hash === "#rate") {
    const box = q(".game-social .community");
    box.scrollIntoView({ block: "center" });
    box.querySelector("button")?.focus({ preventScroll: true });
  }
  metadata(gameTitle(item.title, i, item.searchNames), item.description[i], url(item), item.cover, item.title, "VideoGame");
  for (const button of main.querySelectorAll<HTMLButtonElement>(
    "[data-mode]",
  )) {
    button.onclick = () => {
      if (mode?.key === button.dataset.mode) return;
      const next = new URL(location.href);
      next.hash = "";
      next.searchParams.delete("daily");
      next.searchParams.set("mode", button.dataset.mode!);
      history.replaceState(null, "", next);
      list(item);
      q('[data-mode][aria-pressed="true"]').focus({ preventScroll: true });
    };
  }
  wireHeader();
  {
    if (
      typeof __ROOMS__ !== "undefined" &&
      __ROOMS__ &&
      navigator.onLine &&
      ["voxel-golf", "tiny-kingdom", "kart-racing"].includes(g.id)
    ) {
      const button = document.createElement("button");
      button.id = "private";
      button.textContent = t("Private match", "Partida privada");
      q(".below").after(button);
      button.onclick = () => {
        audio.unlock();
        party = new Party({
          t,
          dialog,
          nickname: state.nickname,
          game: g.id,
          show: modal,
          play: () => void start(g),
          pause,
          resume,
          back: () => {
            stop();
            list(g);
          },
          leave: () => {
            party = undefined;
            if (phase !== "browse") {
              stop();
              list(g);
            }
          },
          share: () => event("multiplayer_invitation", { id: g.id }),
        });
      };
      if (!party && new URL(location.href).searchParams.has("room"))
        button.click();
    }
    if (!g.playPath) q("#game-options").onclick = () => gameSettings(g);
    q("#share").onclick = async () => {
      const link = location.origin + modeUrl(item, g.id);
      try {
        if (navigator.share)
          await navigator.share({ title: g.title, url: link });
        else {
          await navigator.clipboard.writeText(link);
          notify(t("Link copied", "Enlace copiado"));
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") modal("<p>" + link + "</p>");
      }
    };
  }

  const heart = q("#favorite");
  heart.setAttribute("aria-pressed", String(fav));
  heart.onclick = () => {
    const on = state.favorites.some((id) => owns(item, id));
    state.favorites = on
      ? state.favorites.filter((x) => !owns(item, x))
      : [...state.favorites, item.id];
    track(on ? "unfavorite" : "favorite", item.id);
    if (!on) event("favorite_added", { id: g.id });
    store();
    heart.setAttribute("aria-pressed", String(!on));
    drawLibrary(catalog, item, state, t);
  };
  const launch = (eventSource: MouseEvent) => {
    if (location.pathname !== url(item)) {
      history.pushState(null, "", modeUrl(item, g.id));
      event("game_open", { id: g.id });
    }
    void start(
      mode ? { ...g, title: g.title + " · " + mode.label[i] } : g,
      false,
      eventSource,
    );
  };
  q("#play").onclick = launch;
  if (quick) {
    launch(quick);
    if (!dialog.open) return;
  }
  document
    .querySelectorAll<HTMLButtonElement>(".shots button")
    .forEach((b) => (b.onclick = () => {
      if(!b.classList.contains("watch")) return modal(b.innerHTML);
      if(q("#preview")?.getAttribute("aria-pressed")==="true") q("#preview").click();
      modal(`<video src="${g.preview}" controls autoplay muted playsinline></video>`);
      const movie = dialog.querySelector("video")!;
      dialog.addEventListener("close",()=>movie.pause(),{once:true});
    }));
  const offline = q<HTMLButtonElement>("#offline");
  if (offline && registration?.active) {
    offline.hidden = false;
    void storage(item, offline);
  }
  drawLibrary(catalog, item, state, t);
  bindPreviews(main, !reduce() && state.graphics !== "low" && !modestDevice);
}
const modestDevice =
  (navigator.hardwareConcurrency || 8) <= 4 ||
  ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 3;
function size() {
  dpr =
    ({ low: 1, medium: 1.5, high: 2 } as Record<string, number>)[
      state.graphics
    ] ?? (modestDevice ? 1.15 : 1.65);
  game?.resize(dpr);
}
// Both browser chrome and fullscreen can resize a running game. Coalesce
// updates and leave pinch zoom to the browser.
let resizeFrame = 0;
function scheduleResize() {
  if (resizeFrame) return;
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0;
    if (game) size();
  });
}
window.addEventListener("resize", scheduleResize);
window.visualViewport?.addEventListener("resize", () => {
  if (window.visualViewport?.scale === 1) scheduleResize();
});
document.addEventListener("fullscreenchange", scheduleResize);
document.addEventListener("webkitfullscreenchange", scheduleResize);
function stop(keepArea = false) {
  detailScope?.abort();
  if (!keepArea) area.leave();
  stripObserver.disconnect();
  stopPreview();
  generation++;
  input.playing = false;
  input.reset();
  if (game && session) {
    if (!ended) event("game_abandoned", { id: session.id });
    event("session_duration", { id: session.id, seconds: session.seconds });
    event("game_exit");
    store();
  }
  session = undefined;
  if (__QA__) {
    q("#instrument")?.remove();
    diagnostics = undefined;
  }
  q("#game-css")?.remove();
  game?.destroy();
  game = undefined;
  audio.stop();
  document.body.classList.remove("playing");
  document.body.classList.toggle("reduce", reduce());
  dialog.close();
  phase = "browse";
}
function home() {
  party?.dispose();
  party = undefined;
  stop();
  if (history.state?.fromArcade && (navigator.onLine || entry === appScope)) {
    history.back();
    return;
  }
  history.replaceState(null, "", homePath());
  list(catalog[0]);
}
window.onpopstate = () => {
  party?.dispose();
  party = undefined;
  stop();
  list(findListing(routes, location.pathname.split("/")[2]) ?? catalog[0]);
};
window.addEventListener("pagehide", ({ persisted }) => {
  if (phase === "running") pause();
  // A background tab or a BFCache entry can resume the same round.
  if (!persisted && session && !ended) event("game_abandoned", { id: session.id });
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
window.addEventListener("blur", () => pause());
window.addEventListener("gamepaddisconnected", () => {
  if (input.method === "pad") pause();
  input.reset();
});
window.addEventListener("pointerdown", () => {
  if (phase === "running") audio.unlock();
});
window.addEventListener("keydown", () => {
  if (phase === "running") audio.unlock();
});
function panel(title: string, body: string, mode: "end" | "paused" | "error") {
  phase = mode;
  input.playing = false;
  input.reset();
  audio.stop();
  const paused = mode === "paused";
  q("#panel").innerHTML =
    `<section aria-labelledby="panel-title"><h2 id="panel-title">${title}</h2><p>${body}</p><div class="panel-actions">${paused ? action("resume", t("Resume", "Continuar"), true) : ""}${action("restart", t("Restart", "Reiniciar"), !paused)}${action("exit", t("Back to Arcade", "Volver al catálogo"))}</div></section>`;
  if(selected)q("#panel section").insertAdjacentHTML("beforeend",reportLink(selected,t));
  if (mode === "end" && selected)
    rating(
      q("#panel section"),
      findListing(routes, selected.id)!.id,
      t,
      track,
      true,
    );
  q("#exit").onclick = home;
  if (selected?.modes) {
    const item = findListing(routes, selected.id)!;
    q("#exit").insertAdjacentHTML(
      "beforebegin",
      action("change-mode", item.switchLabel?.[i] ?? t("Change size", "Cambiar tamaño")),
    );
    q("#change-mode").onclick = () => {
      stop();
      list(item);
    };
  }
  if (party)
    q("#restart").textContent = t("Return to lobby", "Volver a la sala");
  q("#restart").onclick = () => {
    if (party) {
      party.lobby();
      return;
    }
    event("game_restart");
    void start(selected!, true);
  };
  if (paused)
    q("#resume").onclick = (event) => {
      area.enter(event);
      resume();
    };
  if (mode !== "error") game?.panel?.(q("#panel"), mode, resume);
  if (paused) q("#exit").insertAdjacentHTML("beforebegin", rateButton(t));
  q("#hud").inert = true;
  q("#tools").inert = true;
  q("#panel").scrollTop = 0;
  q("#panel button").focus({ preventScroll: true });
}
function pause() {
  if (phase !== "running") return;
  event("game_pause");
  if (game?.suspend?.()) {
    store();
    return;
  }
  game?.pause();
  store();
  panel(t("Paused", "En pausa"), selected!.title, "paused");
}
function resume() {
  if (phase !== "paused") return;
  q("#panel").innerHTML = "";
  q("#hud").inert = false;
  q("#tools").inert = false;
  audio.unlock();
  event("game_resume");
  game?.resume();
  run();
}
function run() {
  phase = "running";
  input.playing = true;
  input.edges.clear();
  acc = 0;
  frames = 0;
  sample = last = performance.now();
}
function incompatible(g: Listing) {
  const alternatives = recommend(
    catalog.filter((other) => other.engine !== "webgl2"),
    g,
    [],
    prefersTouch(),
  ).slice(0, 3);
  panel(
    t("3D graphics unavailable", "Gráficos 3D no disponibles"),
    t(
      "This game needs WebGL 2. Try hardware acceleration or play one of these games.",
      "Este juego necesita WebGL 2. Prueba con aceleración gráfica o elige uno de estos juegos.",
    ) +
      `<span class="compatible">${alternatives.map((other) => `<a href="${url(other)}">${other.title}</a>`).join("")}</span>`,
    "error",
  );
  q("#restart").textContent = t("Try again", "Reintentar");
}
function error(err: unknown, loadingFiles = false) {
  event("game_error");
  if (
    selected?.engine === "webgl2" &&
    /webgl|graphics context/i.test(String(err))
  ) {
    incompatible(selected);
    return;
  }
  console.error(err);
  panel(
    t("Unable to start", "No se pudo iniciar"),
    loadingFiles
      ? t(
          "Some game files couldn’t load. Reload the page and try again.",
          "No se pudieron cargar los archivos del juego. Recarga la página e inténtalo de nuevo.",
        )
      : t(
          "The game could not start. Try again or return to Arcade.",
          "El juego no pudo iniciarse. Reintenta o vuelve al catálogo.",
        ),
    "error",
  );
  // Browsers can retain a failed dynamic import for the life of the document.
  if (loadingFiles && !party) {
    const reload = q("#restart");
    reload.textContent = t("Reload page", "Recargar página");
    reload.onclick = () => location.reload();
  }
}
async function start(g: Listing, restart = false, gesture?: Event) {
  if (g.playPath) {
    location.assign(g.playPath + "?lang=" + state.language);
    return;
  }
  stop(true);
  reports.begin(findListing(routes, g.id)?.id ?? g.id, restart, g.title);
  const token = generation,
    loadingAt = performance.now();
  selected = g;
  phase = "loading";
  const special = challenge(g, new URL(location.href));
  const runSeed =
    party?.seed ??
    special?.seed ??
    (__QA__
      ? Number(new URLSearchParams(location.search).get("seed") || 1701)
      : Date.now() >>> 0);
  const pref = preference(g);
  audio.set(state.volume, state.sfx);
  input.sensitivity = pref.sensitivity;
  document.body.classList.toggle("reduce", reduce());
  ended = false;
  const css = g.css
    ? new Promise<void>((resolve, reject) => {
        const style = document.createElement("link");
        style.rel = "stylesheet";
        style.id = "game-css";
        style.href = g.css!;
        style.onload = () => resolve();
        style.onerror = reject;
        document.head.append(style);
      })
    : Promise.resolve();
  // Observe stylesheet failures immediately, including offline starts canceled before import.
  void css.catch(() => {});
  audio.unlock();
  main.innerHTML = `<canvas></canvas><div id="hud"></div><div id="tools">${btn("audio", state.volume ? "sound" : "mute", t("Sound", "Sonido"))}${area.supported && !standalone() ? btn("full", "full", t("Fullscreen", "Pantalla completa")) : ""}${btn("pause", "pause", t("Pause", "Pausa"))}</div><div id="panel"><section>${t("Loading", "Cargando")}… ${g.title}</section></div>`;
  document.body.classList.add("playing");
  const canvas = q<HTMLCanvasElement>("canvas");
  canvas.addEventListener("webglcontextlost", (e) => {
    if (token !== generation) return;
    e.preventDefault();
    pause();
  });
  canvas.addEventListener("webglcontextrestored", size);
  q("#pause").onclick = pause;
  area.mount(gesture);
  const priorVolume = state.volume || 0.48;
  q("#audio").onclick = () => {
    state.volume = state.volume ? 0 : priorVolume;
    audio.set(state.volume);
    store();
    q("#audio").innerHTML = svg(state.volume ? "sound" : "mute");
  };
  const saved = (state.games[g.id] ??= {});
  let loadMs = 0,
    replay = false;
  roundActive = true;
  function beginRound() {
    if (replay) reports.begin(findListing(routes, g.id)?.id ?? g.id, true, g.title);
    ended = false;
    if (!restart && !replay) track("start", findListing(routes, g.id)!.id);
    event("game_start", {
      id: g.id,
      loadMs: replay ? 0 : loadMs,
    });
    session = new Session(
      g.id,
      state,
      (id) => {
        event("achievement_unlocked", { id });
        store();
        notify(
          badges.find((b) => b[0] === id)?.[i + 1] ??
            t("Challenge complete", "Reto completado"),
          "achievement",
        );
      },
      (id) => findListing(routes, id)?.id ?? id,
    );
  }
  function round(state: "play" | "pause" | "end" | "reset") {
    if (token !== generation) return;
    const wasActive = roundActive;
    roundActive = state === "play";
    // A title can mount into a tutorial, a saved menu or a previous result.
    if (phase === "loading") return;
    if (state === "play") {
      if (!session) beginRound();
      else if (!wasActive) event("game_resume");
    } else if (session) {
      if (state === "pause" && wasActive) event("game_pause");
      if (state === "end" && !ended) {
        ended = true;
        event("game_end", { id: g.id });
      }
      if (state === "reset") {
        if (!ended) event("game_abandoned", { id: g.id });
        event("game_exit");
        session = undefined;
        replay = true;
      }
      store();
    }
  }
  function save(data: Record<string, number>) {
    for (const name of ["mission", "sector", "level", "resume"])
      if (name in data && saved[name] !== data[name])
        event("level_reached", { id: g.id, level: data[name] });
    Object.assign(saved, data);
    store();
  }
  function finish(score: number, details: string, victory = false) {
    if (token !== generation || ended) return;
    ended = true;
    event(victory ? "game_completed" : "player_death", { id: g.id });
    event("score", { score });
    event("game_end", { score });
    if (party) {
      party.finish(score);
      event("multiplayer_match_completed", { id: g.id });
    }
    if (special?.kind === "daily") {
      const gain = awardDaily(state, special.task, score, victory);
      details +=
        "<br>ATS Daily · " +
        (gain
          ? "+" + gain + " XP"
          : state.completed.includes(g.id)
            ? t("Completed", "Completado")
            : objective(special.task, t));
    }
    if (special?.kind === "friend")
      details +=
        "<br>" +
        t("Challenge", "Reto") +
        " · " +
        special.score +
        " · " +
        (score > special.score
          ? t("Beaten!", "¡Superado!")
          : score === special.score
            ? t("Tie", "Empate")
            : t("Try again", "Inténtalo de nuevo"));
    const recordKey = game?.recordKey?.() ?? "best";
    const record = score > (saved[recordKey] ?? 0);
    if (victory) saved.victories = (saved.victories || 0) + 1;
    session?.finish(record, victory);
    if (record) save({ [recordKey]: score });
    else store();
    panel(
      victory
        ? t("Victory", "Victoria")
        : record
          ? t("New best", "Nuevo récord")
          : t("Game over", "Fin de partida"),
      score +
        " · " +
        details +
        "<br>" +
        t("Best", "Récord") +
        " " +
        (saved[recordKey] || 0),
      "end",
    );
    const result = game?.shareResult?.();
    if (
      result ||
      (g.seeded && score > 0 && !party && game?.canChallenge?.() !== false)
    ) {
      const replay = game?.replay?.() ?? { seed: runSeed, level: 1 };
      const link =
        result?.url ??
        location.origin +
          invitation(
            g,
            replay.seed,
            score,
            replay.level,
            state.includeName ? state.nickname : "",
            replay.race,
          );
      q("#exit").insertAdjacentHTML(
        "beforebegin",
        action(
          "challenge",
          result
            ? t("Share result", "Compartir resultado")
            : t("Challenge a friend", "Reta a un amigo"),
        ),
      );
      q("#challenge").onclick = async () => {
        try {
          if (navigator.share)
            await navigator.share({
              title: g.title,
              text:
                result?.text ??
                t("Can you beat ", "¿Puedes superar ") +
                  score +
                  " · " +
                  g.title +
                  "?",
              url: link,
            });
          else {
            await navigator.clipboard.writeText(
              result ? result.text + " " + link : link,
            );
            q("#challenge").textContent = t("Link copied", "Enlace copiado");
          }
        } catch (err) {
          if ((err as Error).name !== "AbortError")
            modal(`<input aria-label="URL" readonly value="${link}">`);
        }
      };
    }
    if (game?.resultSound) game.resultSound(victory || record);
    else audio.result(victory || record);
  }
  try {
    if (
      !navigator.onLine &&
      "caches" in window &&
      !(await caches.match(g.url))
    ) {
      if (token === generation)
        panel(
          t("Offline", "Sin conexión"),
          t(
            "Reconnect and save this game for offline play.",
            "Conéctate y guarda el juego para jugar sin conexión.",
          ),
          "error",
        );
      return;
    }
    // Reuse the actual canvas context in Three.js. Never create an extra GPU context.
    if (g.engine === "webgl2") {
      const low =
        state.graphics === "low" || (state.graphics === "auto" && modestDevice);
      let available = false;
      try {
        available = !!canvas.getContext("webgl2", {
          alpha: true,
          antialias: !low,
          powerPreference: low ? "low-power" : "high-performance",
        });
      } catch {}
      if (!available) {
        incompatible(g);
        return;
      }
    }
    let module: Module;
    try {
      [module] = await Promise.all([import(g.url), css]);
    } catch (err) {
      if (token === generation) error(err, true);
      return;
    }
    if (token !== generation) return;
    const next = await module.create({
      listing: { id: g.id, title: g.title, description: g.description[i] },
      brain: g.brain,
      quit: home,
      rate: showRating,
      activity: myActivity,
      round,
      openGameMenu: () => {
        if (token !== generation) return;
        party?.dispose();
        party = undefined;
        clearChallengeRoute();
        void start(g);
      },
      badge: (id) => session?.award(id),
      report: (fields) => event("board_match", { id: g.id, ...fields }),
      boardResult: (won, practice) => {
        if (token !== generation) return;
        ended = true;
        event("game_end", { id: g.id });
        if (!practice) {
          if (won && special?.kind === "daily") {
            const xp = awardDaily(state, special.task, 0, true);
            if (xp) {
              session?.award("board-daily");
              notify("ATS Daily · +" + xp + " XP");
            }
          }
          if (won) {
            saved.victories = (saved.victories || 0) + 1;
            if (
              catalog.filter((x) => x.opponent && state.games[x.id]?.victories)
                .length >= 5
            )
              session?.award("board-five");
          }
          session?.finish(false, won);
          store();
        }
      },
      restart,
      room: party,
      seed: runSeed,
      variant: special?.kind,
      race: special?.race,
      dailyDay: special?.kind === "daily" ? special.task.day : undefined,
      dailyTarget: special?.kind === "daily" ? special.task.target : undefined,
      fixedLevel: special?.level,
      reducedMotion: reduce(),
      sensitivity: pref.sensitivity,
      hud: q("#hud"),
      canvas,
      input,
      audio,
      saved,
      save,
      finish,
      t,
    });
    if (token !== generation) {
      next.destroy();
      return;
    }
    game = next;
    input.interactedAt = -Infinity;
    if (__QA__ && new URLSearchParams(location.search).has("stats"))
      diagnostics = monitor();
    size();
    q("#panel").innerHTML = "";
    game.start();
    saved.lastPlayed = Date.now();
    state.recent = [g.id, ...state.recent.filter((id) => !owns(g, id))].slice(
      0,
      8,
    );
    store();
    loadMs = Math.round(performance.now() - loadingAt);
    if (roundActive) beginRound();
    run();
    if (document.hidden) pause();
  } catch (err) {
    if (token === generation) error(err);
  }
}
function navigate() {
  if (input.tap("back") || input.tap("pause")) {
    if (dialog.open && dialog.querySelector(".rating-sheet")) {
      dialog.close();
      return;
    }
    const sheet = document.querySelector<HTMLDialogElement>(".sheet[open]");
    if (sheet) {
      sheet.close();
      return;
    }
    if (dialog.open) dialog.close();
    else if (phase === "paused") resume();
    else if (phase === "end" || phase === "error") home();
    else if (!isHome()) home();
  }
  const dir =
    Number(input.tap("down") || input.tap("right")) -
    Number(input.tap("up") || input.tap("left"));
  const confirm = input.tap("boost");
  if (!confirm && !dir) return;
  const surface = dialog.open
    ? dialog
    : document.querySelector("dialog[open]") ??
      (phase === "browse" ? main : document.querySelector("#panel"));
  if (!surface) return;
  const focus = [
    ...surface.querySelectorAll<HTMLElement>("button,a,input,select"),
  ].filter((x) => x.offsetWidth && !x.hasAttribute("disabled"));
  const at = focus.indexOf(document.activeElement as HTMLElement);
  const target =
    at < 0
      ? (focus.find((el) => el.matches("#play,.poster .game-link,#explore")) ??
        focus[0])
      : focus[(at + dir + focus.length) % focus.length];
  target?.focus();
  if (confirm) target?.click();
}
function frame(now: number) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  input.poll();
  if (dialog.open || !game || phase !== "running") {
    navigate();
    input.edges.clear();
    return;
  }
  if (input.tap("pause") || input.tap("back")) {
    if (game.back?.()) return;
    pause();
    return;
  }
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  acc += dt;
  try {
    while (acc >= 1 / 60 && phase === "running") {
      game.update(1 / 60);
      acc -= 1 / 60;
    }
    if (phase !== "running") return;
    game.draw(dt);
    if (__QA__) diagnostics?.(game, dt, dpr);
    const engaged =
      now - input.interactedAt < 30000 ||
      input.held.size > 0 ||
      input.pointers.size > 0;
    if (roundActive) session?.advance(dt, Date.now(), engaged);
    clock += dt;
    if (clock > 10) {
      store();
      clock = 0;
    }
    frames++;
    if (now - sample > 2500) {
      const fps = (frames * 1000) / (now - sample);
      if (state.graphics === "auto" && fps < 42 && dpr > 1) {
        dpr = Math.max(1, dpr - 0.25);
        game.resize(dpr);
      }
      event("fps", { fps });
      event("performance_category", {
        tier: fps < 28 ? "slow" : fps < 50 ? "balanced" : "smooth",
      });
      frames = 0;
      sample = now;
    }
  } catch (err) {
    error(err);
  }
}
list(selected ?? catalog[0]);
function activityLink() {
  if (location.hash !== "#activity" || phase !== "browse") return;
  history.replaceState(history.state, "", location.pathname + location.search);
  myActivity();
}
window.addEventListener("hashchange", activityLink);
activityLink();
requestAnimationFrame(frame);
