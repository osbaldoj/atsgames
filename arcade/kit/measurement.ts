import { delivery } from "./delivery";
import { referralChannel } from "./referral";
import { domain } from "../../content/site.json";
import type { Copy } from "./core";
import type { EventName } from "./telemetry";
const preference = "ats.arcade.measure.v1",
  identityDays = 32,
  day = 86400000;
const origins = [domain, domain.replace("://", "://www.")];
export function token() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
function choice(): { actor: string; until: number } | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(preference) || "null");
    if (
      value?.until > Date.now() &&
      value.until <= Date.now() + identityDays * day &&
      /^(?:[0-9a-f]{32})?$/.test(value.actor)
    )
      return value;
    if (value) localStorage.removeItem(preference);
  } catch {}
}
export function device() {
  if (!matchMedia("(pointer:coarse)").matches) return "desktop";
  return Math.min(screen.width, screen.height) < 700 ? "mobile" : "tablet";
}
function newPlay(game: string, actor: string, restart: boolean) {
  return {
    run: token(),
    actor,
    game,
    restart: +restart,
    device: device(),
    seconds: 0,
    revision: 0,
    stars: 0,
    fps: 0,
    load: 0,
    state: "pending",
  };
}
export function measurement(
  t: Copy,
  production: boolean,
  elapsed: () => number,
) {
  const enabled =
    production &&
    origins.includes(location.origin) &&
    !navigator.webdriver &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl &&
    navigator.doNotTrack !== "1";
  const queue = enabled
    ? delivery(preference, () => choice()?.actor)
    : undefined;
  let prompted = false;
  let play: ReturnType<typeof newPlay> | undefined,
    count = 0,
    total = 0,
    lastTime = 0;
  // Count each step once per document, separately from catalog navigation.
  const channel = enabled
    ? referralChannel(location.search, document.referrer)
    : undefined;
  const steps = new Set<string>();
  function referral(step: "landing" | "surprise" | "start", game = "") {
    if (!channel || steps.has(step) || !navigator.onLine || !choice()?.actor)
      return;
    steps.add(step);
    postDiscovery("referral_" + step, game, 0, channel, false, false);
  }
  referral("landing");
  function send() {
    if (!play || play.state === "pending") return;
    if (choice()?.actor !== play.actor) {
      play = undefined;
      return;
    }
    play.seconds = Math.min(
      86400,
      Math.max(play.seconds, Math.floor(elapsed())),
    );
    play.revision++;
    lastTime = play.seconds;
    queue?.send(play);
  }
  function begin(game: string, restart: boolean) {
    if (!enabled) return;
    count = total = lastTime = 0;
    const actor = choice()?.actor;
    play = actor ? newPlay(game, actor, restart) : undefined;
  }
  function handle(
    name: EventName,
    fields: Record<string, string | number | boolean>,
  ) {
    if (!play) return;
    if (name === "game_exit") {
      play = undefined;
      return;
    }
    if (
      play.state === "end" ||
      play.state === "exit" ||
      play.state === "error" ||
      play.state === "failed"
    )
      return;
    switch (name) {
      case "game_start":
        play.load = Math.max(0, Math.min(120000, Number(fields.loadMs) || 0));
        play.state = "start";
        break;
      case "game_end":
        play.state = "end";
        break;
      case "game_abandoned":
        play.state = "exit";
        break;
      case "game_error":
        play.state = play.state === "pending" ? "failed" : "error";
        break;
      case "game_pause":
        if (elapsed() - lastTime < 1) return;
        break;
      case "fps":
        total += Number(fields.fps);
        play.fps = Math.min(240, Math.round(total / ++count));
        if (elapsed() - lastTime < (lastTime ? 20 : 5)) return;
        break;
      default:
        return;
    }
    send();
  }
  function preferences(
    root: HTMLElement,
    force = false,
    done?: (event: MouseEvent) => void,
  ) {
    if (!enabled && !force) return;
    const current = choice();
    if (current && !force) return;
    if (done)
      document.querySelectorAll(".measure-choice").forEach((x) => x.remove());
    const note = document.createElement("aside");
    note.className = "measure-choice";
    note.innerHTML = `<div><strong>${t("Help improve ATS Games?", "¿Nos ayudas a mejorar ATS Games?")}</strong>
 <p>${t("Share game starts and active time? Adults only. Either choice lets you play. You can change it in Settings.", "¿Compartes tus partidas y tiempo activo? Solo para adultos. Puedes jugar con ambas opciones y cambiar tu decisión en Ajustes.")}</p>
 <details><summary>${t("Privacy and data", "Privacidad y datos")}</summary>
 <p>${t("After The Singularity Games Limited uses Cloudflare to measure games, versions, country, device category, play time, restarts, outcomes, performance, errors and catalog interactions. We count visits, dice rolls and first starts from X, Google and Bing without saving referral URLs. Search reports include result counts and the first matching game, never your text. Public star votes are separate and remain attached to a random per-game key, version, date and device category until replaced. A random browser code lasts 32 days to measure returns. Reports may wait up to 24 hours on this device for a connection. Play records expire after 35 days. No ads, names or scores. Cloudflare processes requests for delivery and security. We keep aggregate traffic statistics for 90 days. Declining stops future play reports and removes the code.", "After The Singularity Games Limited usa Cloudflare para medir juegos, versiones, país, tipo de dispositivo, duración, reinicios, resultados, rendimiento, errores e interacciones del catálogo. Contamos visitas, tiradas del dado e inicios de partida desde X, Google y Bing sin guardar las URL de origen. De las búsquedas enviamos la cantidad de resultados y el primer juego encontrado, sin el texto. Los votos públicos son independientes y se conservan con una clave aleatoria por juego, versión, fecha y tipo de dispositivo hasta que los cambies. Un código aleatorio del navegador dura 32 días para medir retornos. Los informes pueden esperar conexión hasta 24 horas en este dispositivo. Las partidas se eliminan a los 35 días. Sin anuncios, nombres ni puntuaciones. Cloudflare procesa solicitudes para prestar el servicio y protegerlo. Conservamos tráfico agregado 90 días. Rechazar detiene los informes futuros y quita el código.")} <a href="mailto:support@atsgames.com">support@atsgames.com</a></p></details></div>`;
    if (enabled) {
      const actions = document.createElement("div");
      for (const yes of [false, true]) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.measure = yes ? "allow" : "deny";
        button.textContent = yes
          ? t("I’m 18+ · Accept", "Soy mayor de 18 · Aceptar")
          : t("Decline", "Rechazar");
        if (current)
          button.setAttribute("aria-pressed", String(!!current.actor === yes));
        button.onclick = (event) => {
          play = undefined;
          try {
            localStorage.removeItem(preference);
            localStorage.setItem(
              preference,
              JSON.stringify({
                actor: yes ? current?.actor || token() : "",
                until:
                  yes && current?.actor
                    ? current.until
                    : Date.now() + identityDays * day,
              }),
            );
          } catch {}
          queue?.flush();
          if (yes) referral("landing");
          document
            .querySelectorAll(".measure-choice")
            .forEach((x) => x.remove());
          if (done) done(event);
          else if (force) preferences(root, true);
        };
        actions.append(button);
      }
      note.append(actions);
    } else note.append(t("Analytics disabled", "Analítica desactivada"));
    root.append(note);
  }
  function track(
    name: string,
    game = "",
    n = 0,
    source = "browse",
    filtered = false,
    returning = false,
  ) {
    if (!enabled || !navigator.onLine || !choice()?.actor) return;
    if (name === "start" || name === "surprise") referral(name, game);
    postDiscovery(name, game, n, source, filtered, returning);
  }
  function postDiscovery(
    name: string,
    game: string,
    n: number,
    source: string,
    filtered: boolean,
    returning: boolean,
  ) {
    const body = JSON.stringify({
      name,
      game,
      n,
      source,
      filtered,
      returning,
      device: device(),
    });
    void fetch("/games/discovery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      keepalive: true,
      body,
    }).catch(() => {});
  }
  function askBeforePlay() {
    if (!enabled || prompted || choice()) return false;
    prompted = true;
    return true;
  }
  function status() {
    if (!enabled)
      return t(
        "Analytics disabled in this browser",
        "Analítica desactivada en este navegador",
      );
    const value = choice();
    if (!value)
      return t(
        "Sharing not selected",
        "Aún no has elegido si compartes estadísticas",
      );
    return value.actor
      ? t(
          "Sharing enabled for new games",
          "Estadísticas activadas para nuevas partidas",
        )
      : t("Sharing disabled", "Estadísticas desactivadas");
  }
  return { begin, handle, preferences, track, status, askBeforePlay };
}
