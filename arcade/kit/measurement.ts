import { anonymousRound, automaticAllowed } from "./audience";
import { testing } from "./testing";
import { delivery, type Receipt } from "./delivery";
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
function choice():
  | { actor: string; until: number; basic?: boolean }
  | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(preference) || "null");
    if (value?.actor === "") return value;
    if (
      value?.until > Date.now() &&
      value.until <= Date.now() + identityDays * day &&
      /^[0-9a-f]{32}$/.test(value.actor)
    )
      return value;
    if (!value) return;
    // Erase an expired identifier without switching the browser to another mode.
    localStorage.setItem(preference, JSON.stringify({ actor: "", until: 0 }));
  } catch {}
  return { actor: "", until: 0 };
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
    !testing() &&
    origins.includes(location.origin) &&
    !navigator.webdriver &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl &&
    navigator.doNotTrack !== "1";
  let disabledHere = false;
  // Delivery feedback belongs to this open tab only. No history is uploaded.
  let latest: { game: string; state: Receipt; run?: string } | undefined;
  let automatic = false;
  let policy: Promise<void> | undefined;
  let policyResolved = false;
  let unavailable = false;
  let preferenceRevision = 0;
  let retryAt = 0;
  const retryMs = 15000;
  let statusSlot: HTMLElement | undefined;
  let activityButton: HTMLElement | undefined;
  function refreshStatus() {
    if (statusSlot?.isConnected) statusSlot.textContent = status();
    if (activityButton?.isConnected) {
      const local =
        enabled && !testing() && !disabledHere && !automatic && !choice();
      activityButton.textContent = local
        ? t(
            "Play time · Only on this device · Options",
            "Tiempo de juego · Solo en este dispositivo · Opciones",
          )
        : t("My play time and statistics", "Mi tiempo de juego y estadísticas");
    }
  }
  function receipt(current: typeof latest, state: Receipt) {
    if (!current || latest !== current || current.state === "confirmed") return;
    current.state = state;
    refreshStatus();
  }
  const queue = enabled
    ? delivery(
        preference,
        () => (disabledHere ? undefined : choice()?.actor),
        (run, state) => {
          if (latest?.run === run) receipt(latest, state);
        },
      )
    : undefined;
  let anonymous: ReturnType<typeof anonymousRound> | undefined;
  const waiting = new Set<ReturnType<typeof anonymousRound>>();
  function reconnect() {
    const selection = choice();
    if (disabledHere || testing() || (selection && !selection.basic)) return;
    if (!selection?.basic && !automatic) return;
    for (const finish of waiting)
      if (finish("game_resume", true)) waiting.delete(finish);
    anonymous?.("game_resume", true);
  }
  function checkPolicy() {
    if (choice() || disabledHere || testing() || Date.now() < retryAt)
      return Promise.resolve();
    return (policy ??= automaticAllowed().then((allowed) => {
      policyResolved = allowed !== undefined;
      unavailable = allowed === undefined;
      automatic = allowed === true;
      if (unavailable) {
        policy = undefined;
        retryAt = Date.now() + retryMs;
      } else if (allowed === false && !choice()) {
        waiting.clear();
        anonymous = undefined;
      }
      reconnect();
      refreshStatus();
    }));
  }
  if (enabled) {
    if (!choice()) void checkPolicy();
    const resumeDelivery = () => {
      if (!choice() && unavailable) {
        retryAt = 0;
        void checkPolicy();
      } else reconnect();
    };
    window.addEventListener("online", resumeDelivery);
    window.addEventListener("pageshow", resumeDelivery);
    window.addEventListener("storage", (e) => {
      if (e.key === preference || e.key === null || testing()) {
        preferenceRevision++;
        waiting.clear();
        anonymous = undefined;
        play = undefined;
        latest = undefined;
        refreshStatus();
      }
    });
  }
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
    if (
      disabledHere ||
      !channel ||
      steps.has(step) ||
      !navigator.onLine ||
      !choice()?.actor
    )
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
  function begin(game: string, restart: boolean, label = game) {
    if (!enabled || testing()) return;
    count = total = lastTime = 0;
    const selection = choice();
    if (!selection && unavailable) void checkPolicy();
    const actor = disabledHere ? undefined : selection?.actor;
    play = actor ? newPlay(game, actor, restart) : undefined;
    const revision = preferenceRevision;
    const current = (latest = {
      game: label,
      run: play?.run,
      state: "pending" as Receipt,
    });
    anonymous =
      !disabledHere &&
      ((!selection && (!policyResolved || automatic)) || selection?.basic)
        ? anonymousRound(
            game,
            elapsed,
            restart,
            !!selection?.basic,
            (state) => receipt(current, state),
            () =>
              preferenceRevision === revision &&
              !disabledHere &&
              !testing() &&
              (selection?.basic ? !!choice()?.basic : !choice() && automatic),
          )
        : undefined;
  }
  function handle(
    name: EventName,
    fields: Record<string, string | number | boolean>,
  ) {
    if (!enabled || (!anonymous && !play) || testing()) return;
    if (anonymous) {
      if (
        unavailable &&
        navigator.onLine &&
        (name === "fps" || name === "game_resume")
      )
        void checkPolicy();
      const selection = choice();
      if ((selection && !selection.basic) || disabledHere)
        anonymous = undefined;
      else {
        const done = anonymous(name, automatic || !!selection?.basic);
        if (done) anonymous = undefined;
        else if (
          ["game_end", "game_abandoned", "game_error", "game_exit"].includes(
            name,
          )
        ) {
          if (waiting.size >= 32)
            waiting.delete(waiting.values().next().value!);
          waiting.add(anonymous);
          anonymous = undefined;
        }
      }
    }
    if (!play) return;
    if (name === "game_error" && play.state === "pending") {
      latest = undefined;
      refreshStatus();
    }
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
  function preferences(root: HTMLElement, force = false, resolved = false) {
    if (!enabled && !force) return;
    const current = disabledHere ? { actor: "", until: 0 } : choice();
    if (current && !force) return;
    if (enabled && !resolved) {
      const slot = document.createElement("div");
      root.append(slot);
      void checkPolicy().then(() => {
        if (!slot.isConnected) return;
        slot.remove();
        preferences(root, force, true);
      });
      return;
    }
    const basic = !!current?.basic || (!current && automatic);
    const note = document.createElement("aside");
    note.className = "measure-choice";
    const explanation = t(
      "Daily totals count starts, active play, replays and outcomes without a player ID for 35 days. Optional detailed reports for adults include a 32-day browser code to measure return visits.",
      "Los totales diarios suman inicios, actividad, repeticiones y resultados durante 35 días sin identificar al jugador. Los informes detallados opcionales para adultos usan un código de navegador durante 32 días para medir visitas recurrentes.",
    );
    const compact =
      automatic &&
      basic &&
      !force &&
      root.previousElementSibling?.classList.contains("game-more");
    note.innerHTML = `<div><strong>${t("Game statistics", "Estadísticas de juego")}</strong>
 <p>${compact ? t("We count starts, results and active time daily by game and device type for 35 days without a player ID.", "Sumamos inicios, resultados y tiempo activo por día, juego y tipo de dispositivo durante 35 días, sin identificarte.") : automatic ? t("To improve the games we add up starts, outcomes and active time by game and device type each day for 35 days, without a player ID. You can turn this off in Settings.", "Para mejorar los juegos sumamos inicios, resultados y tiempo activo por día, juego y tipo de dispositivo durante 35 días, sin identificar al jugador. Puedes desactivarlo en Ajustes.") : ""} ${force || !automatic ? explanation : ""}</p>
 <details><summary>${t("Privacy and data", "Privacidad y datos")}</summary>
 <p>${t("After The Singularity Games Limited uses Cloudflare for optional detailed reports on games, versions, country, device category, play time, restarts, outcomes, performance, errors and catalog interactions. We count visits, dice rolls and first starts from X, Google and Bing without saving referral URLs. Search reports include result counts and the first matching game, never your text. Public star votes are separate and remain attached to a random per-game key, version, date and device category until replaced. A random browser code lasts 32 days to measure returns. Reports may wait up to 24 hours on this device for a connection. Play records expire after 35 days. No ads, names or scores. Cloudflare processes requests for delivery and security. We keep aggregate traffic statistics for 90 days. Declining stops future play reports and removes the code.", "After The Singularity Games Limited usa Cloudflare para los informes detallados opcionales sobre juegos, versiones, país, tipo de dispositivo, duración, reinicios, resultados, rendimiento, errores e interacciones del catálogo. Contamos visitas, tiradas del dado e inicios de partida desde X, Google y Bing sin guardar las URL de origen. De las búsquedas enviamos la cantidad de resultados y el primer juego encontrado, sin el texto. Los votos públicos son independientes y se conservan con una clave aleatoria por juego, versión, fecha y tipo de dispositivo hasta que los cambies. Un código aleatorio del navegador dura 32 días para medir retornos. Los informes pueden esperar conexión hasta 24 horas en este dispositivo. Las partidas se eliminan a los 35 días. Sin anuncios, nombres ni puntuaciones. Cloudflare procesa solicitudes para prestar el servicio y protegerlo. Conservamos tráfico agregado 90 días. Rechazar detiene los informes futuros y quita el código.")} <a href="mailto:support@atsgames.com">support@atsgames.com</a></p></details></div>`;
    if (enabled) {
      const actions = document.createElement("div");
      const choices = [
        ["deny", t("Turn off", "Desactivar"), current?.actor === "" && !basic],
        ...(force || !automatic
          ? [["basic", t("Daily totals", "Totales diarios"), basic] as const]
          : []),
        ...(force || !automatic
          ? [
              [
                "allow",
                t(
                  "I’m 18+ · Share details",
                  "Soy mayor de 18 · Compartir detalles",
                ),
                !!current?.actor,
              ] as const,
            ]
          : []),
      ] as const;
      for (const [mode, label, selected] of choices) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.measure = mode;
        button.textContent = label;
        if (force) button.setAttribute("aria-pressed", String(selected));
        button.onclick = () => {
          if (selected && current && !disabledHere) return;
          preferenceRevision++;
          play = undefined;
          anonymous = undefined;
          waiting.clear();
          latest = undefined;
          disabledHere = mode === "deny";
          try {
            if (mode === "basic")
              localStorage.setItem(
                preference,
                JSON.stringify({ actor: "", until: 0, basic: true }),
              );
            else
              localStorage.setItem(
                preference,
                JSON.stringify(
                  mode === "allow"
                    ? {
                        actor: current?.actor || token(),
                        until: current?.actor
                          ? current.until
                          : Date.now() + identityDays * day,
                      }
                    : { actor: "", until: 0 },
                ),
              );
          } catch {
            disabledHere = true;
          }
          refreshStatus();
          queue?.flush();
          if (mode === "allow" && !disabledHere) referral("landing");
          document
            .querySelectorAll(".measure-choice")
            .forEach((x) => x.remove());
          if (force) preferences(root, true, true);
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
    if (
      disabledHere ||
      !enabled ||
      testing() ||
      !navigator.onLine ||
      !choice()?.actor
    )
      return;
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
  function modeLabel() {
    if (testing())
      return t(
        "Developer mode · Reports off",
        "Modo desarrollador · Informes desactivados",
      );
    if (!enabled)
      return t(
        "Analytics disabled in this browser",
        "Analítica desactivada en este navegador",
      );
    const value = choice();
    if (disabledHere) return t("Sharing disabled", "Estadísticas desactivadas");
    if (!value && policy && !automatic && !unavailable && !policyResolved)
      return t("Checking availability…", "Comprobando disponibilidad…");
    if (value?.basic || (!value && automatic))
      return t("Daily totals only", "Solo totales diarios");
    if (!value) {
      if (unavailable)
        return t(
          "Offline or connection error. Automatic reporting paused.",
          "Sin conexión o error de red. Envío automático en pausa.",
        );
      return t(
        "Only saved on this device. Select Daily totals below to share future games without a player ID.",
        "Solo se guarda aquí. Elige Totales diarios para compartir las próximas partidas sin identificador de jugador.",
      );
    }
    return value.actor
      ? t(
          "Sharing enabled for new games",
          "Estadísticas activadas para nuevas partidas",
        )
      : t("Sharing disabled", "Estadísticas desactivadas");
  }
  function status() {
    const mode = modeLabel();
    if (!enabled || disabledHere || testing()) return mode;
    const value = choice();
    if (!(value?.basic || value?.actor || (!value && automatic))) return mode;
    if (!latest)
      return (
        mode +
        " · " +
        t(
          "Start a game to check delivery.",
          "Inicia una partida para comprobar el envío.",
        )
      );
    const result = {
      pending: t("Waiting for confirmation", "Pendiente de confirmación"),
      confirmed: t(
        "Start recorded by the server",
        "Inicio registrado por el servidor",
      ),
      blocked: t(
        "Report rejected. Check your connection and privacy settings.",
        "Envío rechazado. Revisa la conexión y los ajustes de privacidad.",
      ),
      unknown: t(
        "Start not confirmed by the server",
        "Inicio sin confirmar por el servidor",
      ),
    }[latest.state];
    return mode + " · " + latest.game + " · " + result;
  }
  function showStatus(slot: HTMLElement) {
    statusSlot = slot;
    slot.setAttribute("role", "status");
    refreshStatus();
  }
  function showActivity(button: HTMLElement) {
    activityButton = button;
    refreshStatus();
  }
  return {
    begin,
    handle,
    preferences,
    track,
    status,
    showStatus,
    showActivity,
  };
}
