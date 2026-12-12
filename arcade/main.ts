import { Input } from "./kit/input";
import { Sound } from "./kit/sound";
import { q, svg, btn, type Copy, type Game, type Module } from "./kit/core";
declare const __QA__: boolean;
type Listing = {
  id: string;
  title: string;
  genre: string[];
  description: string[];
  url: string;
  cover: string;
  shots: string[];
  bytes: number;
  offline: boolean;
  players: number;
};
const catalog: Listing[] = JSON.parse(document.body.dataset.games!);
const main = q("main"),
  dialog = q<HTMLDialogElement>("dialog");
const key = "ats.arcade.v1";
const initial = {
  version: 1,
  language: navigator.language.startsWith("es") ? "es" : "en",
  volume: 0.48,
  graphics: "auto",
  favorites: [] as string[],
  recent: [] as string[],
  games: {} as Record<string, Record<string, number>>,
};
function load(): typeof initial {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "null");
    if (stored?.version === 1) return { ...initial, ...stored };
  } catch {}
  return initial;
}
const state = load();
function store() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    document.body.classList.add("temporary");
  }
}
const lang = new URLSearchParams(location.search).get("lang");
if (lang === "es" || lang === "en") {
  state.language = lang;
  store();
  history.replaceState(null, "", location.pathname);
}
const es = state.language === "es",
  i = +es,
  t: Copy = (a, b) => (es ? b : a);
document.documentElement.lang = state.language;
const input = new Input(),
  audio = new Sound(state.volume);
const root = "/games/";
let selected = catalog.find((g) => location.pathname.split("/")[2] === g.id);
let game: Game | undefined,
  phase = "browse",
  beforeInstall: (Event & { prompt?: () => Promise<void> }) | undefined;
let generation = 0,
  dpr = 1.5,
  last = 0,
  acc = 0,
  frames = 0,
  sample = 0;
const event = (name: string, details = {}) => {
  if (__QA__) console.debug("ATS", name, details);
};
if (__QA__) Object.assign(window, { atsSnapshot: () => game?.snapshot() });
const url = (g: Listing) => root + g.id + "/";
const art = (src: string) => root + "art/" + src;
const action = (id: string, label: string, primary = false) =>
  `<button id="${id}" class="${primary ? "primary" : ""}">${primary ? svg("play") : ""}${label}</button>`;
function modal(body: string) {
  dialog.innerHTML = btn("close", "close", t("Close", "Cerrar")) + body;
  q("#close").onclick = () => dialog.close();
  if (!dialog.open) dialog.showModal();
}
function settings() {
  modal(`<h2>${t("Settings", "Ajustes")}</h2>
 <label>${t("Volume", "Volumen")}<input type="range" id="volume" min="0" max="100" value="${state.volume * 100}"></label>
 <label>${t("Graphics", "Gráficos")}<select id="quality">${["auto", "low", "medium", "high"].map((v, j) => `<option value="${v}" ${v === state.graphics ? "selected" : ""}>${(es ? ["Auto", "Bajos", "Medios", "Altos"] : ["Auto", "Low", "Medium", "High"])[j]}</option>`).join("")}</select></label>
 <label>${t("Language", "Idioma")}<select id="lang"><option value="en">English</option><option value="es" ${es ? "selected" : ""}>Español</option></select></label>
 <p>${t("Scores and settings are saved on this device.", "Las marcas y los ajustes se guardan en este dispositivo.")}</p>`);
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
    location.reload();
  };
}
const standalone = () =>
  matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone;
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
  modal(
    `<h2>${t("Install Arcade", "Instalar Arcade")}</h2><p>${t("On iPhone or iPad, open this page in Safari. Tap Share, then Add to Home Screen.", "En iPhone o iPad, abre esta página en Safari. Toca Compartir y luego Agregar a inicio.")}</p><p>${t("In other browsers, look for Install app in the browser menu. Download each game separately for offline play.", "En otros navegadores busca Instalar aplicación en el menú. Descarga cada juego por separado para jugar sin conexión.")}</p>`,
  );
}
let registration: ServiceWorkerRegistration | undefined;
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/games/sw.js", { scope: root })
    .then((r) => {
      registration = r;
      function update() {
        if (
          r.waiting &&
          navigator.serviceWorker.controller &&
          phase === "browse"
        )
          q("#update").textContent = t(
            "Update ready. Close all Arcade tabs to apply.",
            "Actualización lista. Cierra todas las pestañas de Arcade para aplicarla.",
          );
      }
      update();
      r.addEventListener("updatefound", () =>
        r.installing?.addEventListener("statechange", update),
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
  const worker =
    registration?.active ?? (await navigator.serviceWorker.ready).active;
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
      (g.bytes / 1e6).toFixed(1) +
      " MB";
    button.onclick = () =>
      void storage(g, button, data.have ? "remove" : "get");
  };
  worker?.postMessage({ id: g.id, action }, [channel.port2]);
}
function list(g: Listing) {
  selected = g;
  const fav = state.favorites.includes(g.id),
    best = state.games[g.id]?.best ?? 0;
  main.innerHTML = `<header><a class="brand" href="${es ? "/es/" : "/"}">ats<b>.</b><span>Arcade</span></a><nav>
 ${!standalone() ? action("install", svg("download") + t("Install", "Instalar")) : ""}
 ${btn("settings", "settings", t("Settings", "Ajustes"))}</nav></header>
 <section class="hero ${g.id}"><img src="${art(g.cover)}" alt="">
 <div class="info"><div class="eyebrow"><i></i>${g.genre[i]}</div>
 <h1>${g.title.split(" ").join("<br>")}</h1>
 <p>${g.description[i]}</p><div class="row">${action("play", t("Play now", "Jugar ahora"), true)}${btn("favorite", "heart", t("Favorite", "Favorito"))}</div>
 </div></section>
 <div class="below"><span>${svg("pad")}${g.players === 1 ? t("1 player", "1 jugador") : t("1–2 players", "1–2 jugadores")}${best ? " · " + t("Best ", "Récord ") + best : ""}</span>${"serviceWorker" in navigator && g.offline ? '<button id="offline" disabled hidden></button>' : ""}</div>
 <span id="update" role="status"></span>
 <div id="library"></div>
 ${g.shots.length ? `<section><h2>${t("Gameplay", "En partida")}</h2><div class="shots">${g.shots.map((s, j) => `<button><img src="${art(s)}" alt="${g.title} · ${j + 1}"></button>`).join("")}</div></section>` : ""}
 `;
  document.title =
    location.pathname === root ? "ATS Arcade" : g.title + " · ATS Arcade";
  q("#settings").onclick = settings;
  if (q("#install")) q("#install").onclick = install;
  const heart = q("#favorite");
  heart.setAttribute("aria-pressed", String(fav));
  heart.onclick = () => {
    const on = state.favorites.includes(g.id);
    state.favorites = on
      ? state.favorites.filter((x) => x !== g.id)
      : [...state.favorites, g.id];
    if (!on) event("favorite_added", { id: g.id });
    store();
    heart.setAttribute("aria-pressed", String(!on));
    library();
  };
  q("#play").onclick = () => {
    if (location.pathname !== url(g)) history.pushState(null, "", url(g));
    void start(g);
  };
  document
    .querySelectorAll<HTMLButtonElement>(".shots button")
    .forEach((b) => (b.onclick = () => modal(b.innerHTML)));
  const offline = q<HTMLButtonElement>("#offline");
  if (offline)
    void navigator.serviceWorker.ready.then(() => {
      offline.hidden = false;
      void storage(g, offline);
    });
  library();
}
function library() {
  const section = q("#library");
  section.innerHTML = "";
  if (catalog.length < 2) return;
  const groups = [
    [t("All games", "Todos los juegos"), catalog],
    [
      t("Favorites", "Favoritos"),
      catalog.filter((g) => state.favorites.includes(g.id)),
    ],
    [
      t("Recently played", "Jugados recientemente"),
      state.recent
        .map((id) => catalog.find((g) => g.id === id))
        .filter(Boolean),
    ],
  ] as [string, Listing[]][];
  const tabs = document.createElement("nav");
  const grid = document.createElement("div");
  grid.className = "shots";
  section.append(tabs, grid);
  for (const [title, games] of groups) {
    if (!games.length) continue;
    const button = document.createElement("button");
    button.textContent = title;
    tabs.append(button);
    button.onclick = () => {
      for (const other of tabs.children)
        other.setAttribute("aria-pressed", String(other === button));
      grid.innerHTML = games
        .map(
          (g) =>
            `<a href="${url(g)}"><img src="${art(g.cover)}" alt="">${g.title}</a>`,
        )
        .join("");
    };
    if (tabs.children.length === 1) button.click();
  }
}
function size() {
  dpr =
    ({ low: 1, medium: 1.5, high: 2 } as Record<string, number>)[
      state.graphics
    ] ?? 1.65;
  game?.resize(dpr);
}
window.addEventListener("resize", size);
function stop() {
  generation++;
  input.playing = false;
  input.reset();
  if (game) event("game_exit");
  game?.destroy();
  game = undefined;
  audio.stop();
  document.body.classList.remove("playing");
  dialog.close();
  phase = "browse";
}
function home() {
  if (document.fullscreenElement) void document.exitFullscreen();
  stop();
  history.replaceState(null, "", root);
  list(catalog[0]);
}
window.onpopstate = () => {
  stop();
  list(catalog.find((g) => url(g) === location.pathname) ?? catalog[0]);
};
window.addEventListener("pagehide", () => {
  if (phase === "running") pause();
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
    `<section><h2>${title}</h2><p>${body}</p>${paused ? action("resume", t("Resume", "Continuar"), true) : ""}${action("restart", t("Restart", "Reiniciar"), !paused)}${action("exit", t("Exit to Arcade", "Salir al catálogo"))}</section>`;
  q("#exit").onclick = home;
  q("#restart").onclick = () => void start(selected!);
  if (paused) q("#resume").onclick = resume;
  q("#panel button").focus({ preventScroll: true });
}
function pause() {
  if (phase !== "running") return;
  event("game_pause");
  game?.pause();
  panel(t("Paused", "En pausa"), selected!.title, "paused");
}
function resume() {
  if (phase !== "paused") return;
  q("#panel").innerHTML = "";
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
function error(err: unknown) {
  console.error(err);
  panel(
    t("Unable to start", "No se pudo iniciar"),
    t(
      "Check your connection and WebGL 2 support.",
      "Comprueba la conexión y la compatibilidad con WebGL 2.",
    ),
    "error",
  );
}
async function start(g: Listing) {
  stop();
  const token = generation;
  selected = g;
  phase = "loading";
  audio.unlock();
  main.innerHTML = `<canvas></canvas><div id="hud"></div><div id="tools">${btn("audio", state.volume ? "sound" : "mute", t("Sound", "Sonido"))}${document.fullscreenEnabled ? btn("full", "full", t("Fullscreen", "Pantalla completa")) : ""}${btn("pause", "pause", t("Pause", "Pausa"))}</div><div id="panel"><section>${t("Loading", "Cargando")}… ${g.title}</section></div>`;
  document.body.classList.add("playing");
  const canvas = q<HTMLCanvasElement>("canvas");
  canvas.addEventListener("webglcontextlost", (e) => {
    if (token !== generation) return;
    e.preventDefault();
    pause();
  });
  canvas.addEventListener("webglcontextrestored", size);
  q("#pause").onclick = pause;
  if (q("#full"))
    q("#full").onclick = () =>
      void (
        document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
      ).catch(() => {});
  const priorVolume = state.volume || 0.48;
  q("#audio").onclick = () => {
    state.volume = state.volume ? 0 : priorVolume;
    audio.set(state.volume);
    store();
    q("#audio").innerHTML = svg(state.volume ? "sound" : "mute");
  };
  const saved = (state.games[g.id] ??= {});
  function save(data: Record<string, number>) {
    Object.assign(saved, data);
    store();
  }
  function finish(score: number, details: string) {
    event("game_end", { score });
    const record = score > (saved.best ?? 0);
    if (record) save({ best: score });
    panel(
      record ? t("New best", "Nuevo récord") : t("Game over", "Fin de partida"),
      score +
        " · " +
        details +
        "<br>" +
        t("Best", "Récord") +
        " " +
        (saved.best || 0),
      "end",
    );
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
    const module: Module = await import(g.url);
    if (token !== generation) return;
    const next = await module.create({
      seed: __QA__ ? 1701 : Date.now(),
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
    size();
    q("#panel").innerHTML = "";
    state.recent = [g.id, ...state.recent.filter((id) => id !== g.id)].slice(
      0,
      8,
    );
    store();
    event("game_start", { id: g.id });
    game.start();
    run();
    if (document.hidden) pause();
  } catch (err) {
    if (token === generation) error(err);
  }
}
function navigate() {
  if (input.tap("back") || input.tap("pause")) {
    if (dialog.open) dialog.close();
    else if (phase === "paused") resume();
    else if (phase === "end" || phase === "error") home();
    else if (location.pathname !== root) home();
  }
  const dir =
    Number(input.tap("down") || input.tap("right")) -
    Number(input.tap("up") || input.tap("left"));
  const confirm = input.tap("boost");
  if (!confirm && !dir) return;
  const focus = [
    ...document.querySelectorAll<HTMLElement>(
      (dialog.open ? "dialog" : phase === "browse" ? "main" : "#panel") +
        " :is(button,a,input,select)",
    ),
  ].filter((x) => x.offsetWidth && !x.hasAttribute("disabled"));
  const at = focus.indexOf(document.activeElement as HTMLElement);
  const target =
    at < 0
      ? (q("#play") ?? focus[0])
      : focus[(at + dir + focus.length) % focus.length];
  target?.focus();
  if (confirm) target?.click();
}
function frame(now: number) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  input.poll();
  if (!game || phase !== "running") {
    navigate();
    input.edges.clear();
    return;
  }
  if (input.tap("pause") || input.tap("back")) {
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
    frames++;
    if (now - sample > 2500) {
      const fps = (frames * 1000) / (now - sample);
      if (state.graphics === "auto" && fps < 42 && dpr > 1) {
        dpr = Math.max(1, dpr - 0.25);
        game.resize(dpr);
      }
      event("fps", { fps });
      frames = 0;
      sample = now;
    }
  } catch (err) {
    error(err);
  }
}
list(selected ?? catalog[0]);
requestAnimationFrame(frame);
