import type { Copy } from "../kit/core";
import {
  clock,
  minutes,
  other,
  shifts,
  station,
  trains,
  type Dispatch,
  type Order,
  type Side,
} from "./dispatch";
const btn = (id: string, text: string, cls = "", disabled = false) =>
  `<button data-rail="${id}" class="${cls}" ${disabled ? "disabled" : ""}>${text}</button>`;
const badge = (l: string, v: string) =>
  `<span><small>${l}</small><b>${v}</b></span>`;
const route = (side: Side, t: Copy) =>
  station(side, t) + " → " + station(other(side), t);
const name = (d: Dispatch, t: Copy) => t(...d.shift.name);
export type Panel =
  | "menu"
  | "results"
  | "table"
  | "cargo"
  | "welcome"
  | "restart"
  | "help";
export const target = ["west", "east", "west", "dismiss"];
function coach(step: number, t: Copy, practice: boolean, d: Dispatch) {
  const due = clock(d.shift, d.shift.lanes[1][0][1]);
  const left = trains.F.length * minutes;
  const copy = [
    t(
      "Send the freight train from Pines to the signal. The bridge has one track.",
      "Despacha la carga de Pinos hasta la señal. El puente tiene una sola vía.",
    ),
    t(
      `Both need the bridge. Let the express go first to arrive by ${due}.`,
      `Ambos necesitan el puente. Da paso al expreso para que llegue a las ${due}.`,
    ),
    t(
      `Express delivered! Send the freight now. It still has ${left} minutes.`,
      `¡Llegó el expreso! Da paso a la carga. Aún le quedan ${left} minutos.`,
    ),
    t(
      "Two on time! The next express is urgent. Check the cost of the timber job.",
      "¡Dos a tiempo! El próximo expreso tiene prisa. Revisa el riesgo del contrato.",
    ),
  ];
  const text = practice
    ? t("My game", "Mi partida")
    : step === 3
      ? t("Play on", "Seguir")
      : t("Skip", "Saltar");
  return `<section class="rm-guide" aria-live="polite"><div><b>${step === 3 ? t("Tutorial complete", "Tutorial completo") : (practice ? t("Practice", "Práctica") : "Tutorial") + " · " + (step + 1) + "/3"}</b>${btn("dismiss", text)}</div><span id="rm-message">${copy[step]}</span></section>`;
}
const engine = `<svg viewBox="0 0 36 36" aria-hidden="true"><rect x="6" y="3" width="24" height="24" rx="6" fill="currentColor"/><path fill="#13242e" d="M10 9h16v9H10z"/><path stroke="currentColor" stroke-width="3" d="M13 26l-6 7m16-7 6 7M9 30h18"/><circle cx="12" cy="22" r="2"/><circle cx="24" cy="22" r="2"/></svg>`;
function loss(d: Dispatch, cmd: Order, t: Copy) {
  const n = d.risk(cmd);
  return n ? `<em>${t("Delays ", "Retrasa a ")}${n}</em>` : "";
}
function card(d: Dispatch, side: Side, t: Copy) {
  const r = d.head(side),
    cmd = side ? "east" : "west";
  if (!r || (!d.launched && side)) return "";
  const train = trains[r.type],
    deadline = clock(d.shift, r.due);
  const time = d.launched ? clock(d.shift, r.arrival) : t("Signal", "Señal");
  const action = d.launched ? t("Go", "Paso") : t("Dispatch", "Despachar");
  const risk = loss(d, cmd, t);
  const fare = "+$" + r.pay;
  return btn(
    cmd,
    `<span class="rm-engine">${engine}</span><span><b>${t(...train.name)} · ${train.length * minutes} min</b><small>${route(side, t)}${risk && !r.late ? " · " + fare : ""}</small></span>
 <span class="rm-arrive"><b>${time}</b><small>${t("Due ", "Lím. ")}${deadline}</small></span>
 <span class="rm-pay"><b>${action} ${side ? "←" : "→"}</b>${r.late ? `<em>${t("Late", "Tarde")}</em>` : risk || "<small>" + fare + "</small>"}</span>`,
    "rm-card rm-" + r.type,
  );
}
export function dashboard(
  d: Dispatch,
  t: Copy,
  step: number,
  practice: boolean,
) {
  const r = d.last;
  const pay = r.reduce((s, k) => s + k.pay, 0);
  const receipt = r.length
    ? (r.some((x) => x.late)
        ? t("Late", "Retraso")
        : r.map((x) => t(...trains[x.type].name)).join(" + ")) +
      " · +$" +
      pay
    : "";
  const hint = !d.launched
    ? t(
        "Dispatch the freight to the signal. Then choose who crosses.",
        "Despacha la carga hasta la señal y elige quién cruza.",
      )
    : d.available && d.head(0) && d.head(1)
      ? t(
          "Use the loop to send both together, or save it.",
          "Usa el desvío para enviar ambos o guárdalo.",
        )
      : d.contract
        ? t(
            "Timber pays extra but occupies the bridge.",
            "La madera paga extra y ocupa la vía.",
          )
        : t(
            `Get ${d.shift.goal} on time. Late trains earn $0.`,
            `Meta de ${d.shift.goal} puntuales. Los retrasos pagan $0.`,
          );
  const entry = d.index + 1 + " / " + shifts.length;
  const stats =
    badge(t("Shift ", "Turno ") + entry, clock(d.shift, d.slots)) +
    badge(
      t("On time", "Puntuales"),
      d.punctual + " / " + d.total + (d.punctual >= d.shift.goal ? " ✓" : ""),
    ) +
    badge(t("Revenue", "Ingresos"), "$" + d.score);
  const progress = Array.from(
    { length: d.total },
    (_, i) =>
      '<i class="' +
      (i >= d.served ? "" : d.deliveries[i] ? "ok" : "late") +
      '"></i>',
  ).join("");
  const goal = t(
    `On-time target · ${d.shift.goal} of ${d.total} trains`,
    `Meta de puntualidad · ${d.shift.goal} de ${d.total} trenes`,
  );
  const upcoming = ([0, 1] as const)
    .map((side) => {
      const job = d.head(side, 1);
      return badge(
        t("Next at ", "Cola de ") + station(side, t),
        job
          ? t(...trains[job.type].name) + " · " + clock(d.shift, job.due)
          : "—",
      );
    })
    .join("");
  return `<div class="rm-header">${btn("menu", practice ? t("‹ My game", "‹ Mi partida") : "☰ " + t("Railway", "Ferrocarril"), "rm-brand")}</div>
 <div class="rm-stats">${btn("table", stats)}</div>
 <div class="well"><div class="rm-mission"><b>${goal}</b><div>${progress}</div></div><div class="rm-map"><span>${station(0, t)}</span><span>${station(1, t)}</span>${receipt ? `<b role="status">${receipt}</b>` : ""}</div><div class="rm-queue">${upcoming}</div></div>
 <section class="rm-desk">
 ${step >= 0 ? coach(step, t, practice, d) : `<section class="rm-info"><b>${name(d, t)} · ${d.served}/${d.total}</b><span>${hint}</span></section>`}
 ${card(d, 0, t)}${card(d, 1, t)}
 ${d.available && d.head(0) && d.head(1) ? btn("loop", `<b>⇄ ${t("Passing loop", "Desvío")} ×${d.available}</b><small>${t("Send both", "Pasan ambos")} · ${Math.max(...d.preview("loop").map((x) => x.arrival - d.slots)) * minutes} min</small>`, "rm-aux rm-loop") : ""}
 ${d.contract ? btn("offer", `<b>+ ${t("Timber", "Madera")} · $${trains.C.pay}</b><small>${trains.C.length * minutes} min ${loss(d, "cargo", t) || "›"}</small>`, "rm-aux rm-offer") : ""}
 <div class="rm-foot">${btn("table", "◷ " + t("Timetable", "Horarios"))}${btn("undo", "↶ " + t("Undo", "Deshacer"), "", !d.history.length)}</div>
 </section>`;
}
export function sheet(d: Dispatch, t: Copy, p: Panel, oldDay: number) {
  const row = (l: string, v: string) =>
    `<div class="rm-line"><span>${l}</span><b>${v}</b></div>`;
  const primary = (id: string, txt: string) => btn(id, txt, "rm-primary");
  const back = btn("close", t("Back", "Volver"));
  const classic = btn(
    "classic",
    t("Build tracks", "Construir vías") +
      " · " +
      (oldDay ? t("Day ", "Día ") + oldDay : t("Classic", "Clásico")),
  );
  let title = "",
    body = "";
  if (p === "menu" || p === "welcome") {
    title =
      p === "menu"
        ? "Railway Manager"
        : t("Your tracks are safe", "Conservamos tus vías");
    if (p === "welcome")
      body =
        "<p>" +
        t(
          "Try dispatching or resume building on your original map.",
          "Prueba el despacho o sigue construyendo en tu mapa anterior.",
        ) +
        "</p>";
    body +=
      primary("close", t("Dispatch", "Despacho") + " · " + name(d, t)) +
      btn(
        "practice",
        t("Replay tutorial · Practice", "Repetir tutorial · Práctica"),
      ) +
      classic +
      btn("help", t("How to play", "Cómo jugar")) +
      btn("restart", t("Restart shift", "Reiniciar turno")) +
      btn("quit", t("Save and exit", "Guardar y salir"));
  } else if (p === "help") {
    title = t("Dispatch desk", "Puesto de control");
    body =
      "<p>" +
      t(
        "Tap a train to cross. Your clock only moves when you send one. Compare its arrival with its deadline. A late train pays nothing.",
        "Toca un tren para cruzar. El reloj avanza solo al despachar. Compara la llegada con la hora límite. Un tren tarde no paga.",
      ) +
      "</p><p>" +
      t(
        "Each side has a queue. Check upcoming trains in Timetable. From shift 2, a passing loop lets opposite trains cross together.",
        "Hay una cola a cada lado. Mira los próximos trenes en Horarios. Desde el turno 2, el desvío permite que dos trenes opuestos se crucen.",
      ) +
      "</p><p>" +
      t(
        "Win a star for the target, one for a perfect timetable and one for timber. Contracts are optional and expire on your next move.",
        "Gana una estrella por la meta, otra por puntualidad perfecta y otra por madera. El contrato es opcional y caduca al mover un tren.",
      ) +
      "</p>" +
      btn("practice", t("Practice without saving", "Practicar sin guardar")) +
      back;
  } else if (p === "restart") {
    title = t("Restart this shift?", "¿Reiniciar turno?");
    body =
      "<p>" +
      t("Earlier shifts are safe.", "Conservarás los turnos anteriores.") +
      "</p>" +
      primary("retry", t("Restart", "Reiniciar")) +
      back;
  } else if (p === "cargo") {
    const risk = d.risk("cargo");
    title = t("Timber contract", "Contrato de madera");
    body =
      row(route(0, t), "+$" + trains.C.pay) +
      row(
        t("Bridge occupied until", "Vía ocupada hasta"),
        clock(d.shift, d.slots + trains.C.length),
      ) +
      "<p>" +
      (risk
        ? risk === 1
          ? t(
              "At least one train will be late. It will earn $0.",
              "Al menos un tren llegará tarde y perderás su ingreso.",
            )
          : t(
              `At least ${risk} trains will be late.`,
              `Se retrasarán al menos ${risk} trenes del horario.`,
            )
        : t(
            "Check the next deadlines. Timber pays cash but does not count toward the on-time goal.",
            "Revisa los próximos plazos. La madera paga, pero no cuenta para la meta de puntualidad.",
          )) +
      "</p><p>" +
      t(
        "Sending a regular train lets this offer expire.",
        "Si das paso a un tren regular, la oferta caduca.",
      ) +
      "</p>" +
      primary("cargo", t("Accept and dispatch", "Aceptar y despachar")) +
      btn("close", t("Keep the track clear", "Dejar la vía libre"));
  } else if (p === "table") {
    title = t("Timetable", "Horarios") + " · " + clock(d.shift, d.slots);
    body =
      "<p>" +
      t(
        "Delivery deadlines in queue order. Only the first train on each side can leave.",
        "Horas límite por orden de salida. Solo puede salir el primer tren de cada lado.",
      ) +
      "</p>";
    for (const side of [0, 1] as const) {
      body += "<h3>" + route(side, t) + "</h3>";
      d.shift.lanes[side].forEach(([type, due], i) => {
        const tr = trains[type];
        body += row(
          (i < d.count[side] ? "✓ " : i === d.count[side] ? "▶ " : "") +
            t(...tr.name) +
            " · " +
            tr.length * minutes +
            " min",
          clock(d.shift, due),
        );
      });
    }
    body += back;
  } else {
    title = d.won
      ? t("Shift complete", "Turno completado")
      : t("Too many delays", "Demasiados retrasos");
    const last = d.index + 1 === shifts.length;
    body =
      '<div class="rm-stars">' +
      "★".repeat(d.stars) +
      "☆".repeat(3 - d.stars) +
      "</div>" +
      row(t("On time", "Puntuales"), d.punctual + " / " + d.total) +
      row(t("Timber orders", "Contratos de madera"), "" + d.freight) +
      row(t("Shift revenue", "Ingresos del turno"), "$" + d.earned);
    if (d.won)
      body += primary(
        last ? "end" : "next",
        last
          ? t("See result", "Ver resultado")
          : t("Next", "Siguiente") + " · " + t(...shifts[d.index + 1].name),
      );
    else
      body +=
        "<p>" +
        t(
          `You needed ${d.shift.goal} on time. Check the next train behind each signal.`,
          `Necesitabas ${d.shift.goal} puntuales. Revisa la cola de cada señal.`,
        ) +
        "</p>";
    body +=
      btn("undo", t("Undo last crossing", "Deshacer último cruce")) +
      btn("retry", t("Try shift again", "Repetir turno")) +
      btn("menu", t("Menu", "Menú"));
  }
  return `<section class="rm-sheet" role="dialog" aria-modal="true"><h2>${title}</h2><div>${body}</div></section>`;
}
