import type { Copy } from "../kit/core";
import {
  clock,
  minutes,
  margin,
  priority,
  sides,
  type Run,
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
  const freightDue = clock(d.shift, d.shift.lanes[0][0][1]);
  const duration = trains.F.length * minutes;
  const copy = [
    t(
      "Send the freight train from Pines to the signal. The bridge has one track.",
      "Despacha la carga de Pinos hasta la señal. El puente tiene una sola vía.",
    ),
    t(
      `Look for “Now”. Send the express first to arrive by ${due}.`,
      `Busca «Ahora». Da paso al expreso para que llegue a las ${due}.`,
    ),
    t(
      `Freight takes ${duration} min. Send it now to arrive by ${freightDue}.`,
      `La carga tarda ${duration} min. Envíala ya para llegar a las ${freightDue}.`,
    ),
    t(
      "Both on time! Check which train the timber contract would delay.",
      "¡Dos a tiempo! Mira qué tren se retrasaría si aceptas la madera.",
    ),
  ];
  const text = practice
    ? t("My game", "Mi partida")
    : step === 3
      ? t("Play on", "Seguir")
      : t("Skip", "Saltar");
  return `<section class="rm-guide" data-step="${step}" aria-live="polite"><div><b>${step === 3 ? t("Tutorial complete", "Tutorial completo") : (practice ? t("Practice", "Práctica") : "Tutorial") + " · " + (step + 1) + "/3"}</b>${btn("dismiss", text)}</div><span id="rm-message">${copy[step]}</span></section>`;
}
const engine = `<svg viewBox="0 0 36 36" aria-hidden="true"><rect x="6" y="3" width="24" height="24" rx="6" fill="currentColor"/><path fill="#13242e" d="M10 9h16v9H10z"/><path stroke="currentColor" stroke-width="3" d="M13 26l-6 7m16-7 6 7M9 30h18"/><circle cx="12" cy="22" r="2"/><circle cx="24" cy="22" r="2"/></svg>`;
function loss(d: Dispatch, cmd: Order, t: Copy) {
  const n = d.risk(cmd);
  return n ? `<em>${t("Delays ", "Retrasa a ")}${n}</em>` : "";
}
function platform(d: Dispatch, side: Side, t: Copy) {
  const run = d.head(side);
  let status = "";
  if (d.launched && run) {
    const slack = margin(run);
    status =
      slack === 0
        ? t("Now", "Ahora")
        : slack < 0
          ? t("Late", "Tarde")
          : t(slack + "′ spare", slack + "′ libres");
  }
  return `<span class="rm-stop" data-state="${status && run ? priority(run) : "idle"}">${station(side, t)}${status ? `<strong>${status}</strong>` : ""}</span>`;
}
export function receipt(runs: Run[], t: Copy) {
  if (!runs.length) return "";
  const late = runs.filter((run) => run.late);
  const pay = runs.reduce((sum, run) => sum + run.pay, 0);
  const name = (run: Run) => t(...trains[run.type].name);
  if (late.length)
    return runs
      .map(
        (run) =>
          name(run) +
          (run.late ? t(" late", " tarde") + " · $0" : " +$" + run.pay),
      )
      .join(" / ");
  const trip =
    runs.length === 2
      ? t("Both on time", "Ambos puntuales")
      : name(runs[0]) + (runs[0].type === "C" ? "" : t(" on time", " puntual"));
  return "✓ " + trip + " · +$" + pay;
}
function advice(d: Dispatch, t: Copy) {
  const ready = sides.flatMap((side) => d.head(side) ?? []);
  if (!d.launched)
    return t(
      "Dispatch the freight to the signal, then choose who crosses.",
      "Despacha la carga hasta la señal y elige quién cruza.",
    );
  if (
    d.available &&
    ready.length === 2 &&
    d.risk("loop") < Math.min(d.risk("west"), d.risk("east"))
  )
    return t(
      "The loop puts fewer trains at risk.",
      "Con el desvío se retrasan menos trenes.",
    );
  const now = ready.filter((run) => priority(run) === "now");
  if (now.length === 2)
    return t(
      "Both must leave now. Check the cost of waiting.",
      "Ambos deben salir ya. Compara cuánto perderías.",
    );
  if (now.length === 1)
    return (
      t("Last chance from ", "Última salida puntual de ") +
      station(now[0].side, t) +
      " · $" +
      now[0].pay
    );
  if (d.contract)
    return t(
      "Timber pays extra but occupies the bridge.",
      "La madera paga extra y ocupa la vía.",
    );
  return t(
    "Aim for " + d.shift.goal + " on time. Late trains earn $0.",
    "Meta de " + d.shift.goal + " puntuales. Los retrasos pagan $0.",
  );
}
function card(d: Dispatch, side: Side, t: Copy) {
  const r = d.head(side),
    cmd = side ? "east" : "west";
  if (!r || (!d.launched && side)) return "";
  const train = trains[r.type],
    deadline = clock(d.shift, r.due);
  const time = d.launched ? clock(d.shift, r.arrival) : t("Signal", "Señal");
  const action = !d.launched
    ? t("Dispatch", "Despachar")
    : priority(r) === "now"
      ? t("Now", "Ahora")
      : t("Go", "Paso");
  const risk = loss(d, cmd, t);
  const fare = "+$" + r.pay;
  return btn(
    cmd,
    `<span class="rm-engine">${engine}</span><span><b>${t(...train.name)} · ${train.length * minutes} min</b><small>${r.late && risk ? station(side, t) + " · " + risk : route(side, t) + (risk ? " · " + fare : "")}</small></span>
 <span class="rm-arrive"><b>${time}</b><small>${t("Due ", "Lím. ")}${deadline}</small></span>
 <span class="rm-pay"><b>${action} ${side ? "←" : "→"}</b>${r.late ? `<em>${t("Late", "Tarde")} · $0</em>` : risk || "<small>" + fare + "</small>"}</span>`,
    "rm-card rm-" + r.type + (d.launched ? " rm-" + priority(r) : ""),
  );
}
export function dashboard(
  d: Dispatch,
  t: Copy,
  step: number,
  practice: boolean,
) {
  const result = receipt(d.last, t);
  const hint = advice(d, t);
  const entry = d.index + 1 + "/" + shifts.length;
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
 <div class="well"><div class="rm-mission"><b>${goal}</b><div>${progress}</div></div><div class="rm-map">${platform(d, 0, t)}${platform(d, 1, t)}<b class="rm-receipt" data-late="${d.last.some((x) => x.late)}" role="status">${result}</b></div><div class="rm-queue">${upcoming}</div></div>
 <section class="rm-desk">
 ${step >= 0 ? coach(step, t, practice, d) : `<section class="rm-info"><b>${name(d, t)} · ${d.served}/${d.total}</b><span>${hint}</span></section>`}
 ${card(d, 0, t)}${card(d, 1, t)}
 ${d.available && d.head(0) && d.head(1) ? btn("loop", `<b>⇄ ${t("Passing loop", "Desvío")} ×${d.available}</b><small>${t("Both", "Ambos")} · ${Math.max(...d.preview("loop").map((x) => x.arrival - d.slots)) * minutes} min ${loss(d, "loop", t)}</small>`, "rm-aux rm-loop") : ""}
 ${d.contract ? btn("offer", `<b>+ ${t("Timber", "Madera")} · $${trains.C.pay}</b><small>${trains.C.length * minutes} min ${loss(d, "cargo", t) || "›"}</small>`, "rm-aux rm-offer") : ""}
 <div class="rm-foot">${btn("table", "◷ " + t("Timetable", "Horarios"))}${btn("undo", "↶ " + t("Undo", "Deshacer"), "", !d.history.length)}</div>
 </section>`;
}
export function sheet(d: Dispatch, t: Copy, p: Panel, oldDay: number) {
  const row = (l: string, v: string, risk = false) =>
    `<div class="rm-line${risk ? " rm-risk" : ""}"><span>${l}</span><b>${v}</b></div>`;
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
        "“Now” means there is no time to spare. Check the queues in Timetable. From shift 2, a passing loop lets opposite trains cross together.",
        "«Ahora» indica que no queda margen. Consulta las colas en Horarios. Desde el turno 2, el desvío permite que dos trenes opuestos se crucen.",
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
    const affected = d.delays("cargo");
    const risk = affected.length;
    title = t("Timber contract", "Contrato de madera");
    body =
      row(route(0, t), "+$" + trains.C.pay) +
      row(
        t("Bridge occupied until", "Vía ocupada hasta"),
        clock(d.shift, d.slots + trains.C.length),
      ) +
      (risk
        ? row(
            t("Fares lost", "Ingresos en riesgo"),
            "−$" + affected.reduce((v, r) => v + trains[r.type].pay, 0),
            true,
          ) +
          affected
            .map((r) =>
              row(
                t(...trains[r.type].name) + " · " + station(r.side, t),
                clock(d.shift, r.arrival) +
                  " · " +
                  t("due ", "lím. ") +
                  clock(d.shift, r.due),
                true,
              ),
            )
            .join("")
        : "") +
      "<p>" +
      (risk
        ? risk === 1
          ? t(
              "This train will arrive late and earn $0.",
              "Este tren llegará tarde y pagará $0.",
            )
          : t(
              "These trains will miss their deadlines and pay $0.",
              "Estos trenes llegarán tarde y pagarán $0.",
            )
        : t(
            "Timber earns money but does not count toward your target.",
            "La madera suma ingresos, pero no cuenta para la meta.",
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
