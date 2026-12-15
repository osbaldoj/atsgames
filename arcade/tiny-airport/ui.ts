import {
  airlines,
  english,
  gates,
  pricing,
  say,
  time,
  week,
  works,
} from "./data";
import type { Airport, Flight } from "./sim";
import type { Lesson } from "./tutorial";
import type { Copy } from "../kit/core";
export type Panel =
  | "welcome"
  | "deal"
  | "shop"
  | "menu"
  | "day"
  | "gate"
  | "summary"
  | "help"
  | "reset"
  | "new";
export const btn = (cmd: string, body: string, css = "", disabled = false) =>
  '<button class="' +
  css +
  '" data-air="' +
  cmd +
  '" ' +
  (disabled ? "disabled" : "") +
  ">" +
  body +
  "</button>";

const city = (f: Flight, t: Copy) => {
  const name = airlines[f.line].cities[f.city];
  return t(english[name] || name, name);
};
const name = (i: number, t: Copy) => say(t, airlines[i].name);
const currency = (n: number) => "$" + n;
function plane(hue: string) {
  return (
    '<svg viewBox="0 0 32 32" aria-hidden="true" color="' +
    hue +
    '"><path fill="currentColor" stroke="none" d="M13 13 6 2h5l10 11h6q8 3 0 6h-6L11 30H6l7-11H7l-4 4H1l2-7-2-7h2l4 4Z"/></svg>'
  );
}
function contract(a: Airport, t: Copy) {
  const [line, n] = a.day.contract;
  return (
    t("Contract", "Contrato") +
    " · " +
    name(line, t) +
    " " +
    Math.min(a.s.orders, n) +
    "/" +
    n +
    " " +
    (a.contract
      ? "✓"
      : a.s.deal === 1
        ? "+" + pricing.groups + " " + t("pax", "pas.")
        : "+$" + a.reward)
  );
}
function prompt(a: Airport, t: Copy) {
  const s = a.s;
  if (a.done)
    return a.won
      ? t("Target reached!", "¡Meta cumplida!")
      : t("Shift closed", "Turno cerrado");
  if (a.tutorial) {
    const first = a.offer(0);
    return !a.working
      ? t(
          "Tap Faro to bring a plane to gate A.",
          "Toca Faro para traer un avión a la puerta A.",
        )
      : t(
          "Advance 1 h to fly " +
            first.seats +
            " passengers and earn $" +
            first.pay +
            ".",
          "Avanza 1 h para llevar a " +
            first.seats +
            " pasajeros y cobrar $" +
            first.pay +
            ".",
        );
  }
  if (a.capacity === 1 && s.cash >= works[0].price)
    return t(
      "Open gate B to serve two flights at once.",
      "Abre la puerta B para atender dos vuelos a la vez.",
    );
  if (
    a.free < 0 &&
    (!a.jobs.some((j) => j && j.left > 1 && !j.express) ||
      a.s.cash < pricing.rush)
  )
    return t(
      "All gates busy. Advance 1 h to keep boarding.",
      "Puertas ocupadas. Avanza 1 h para seguir embarcando.",
    );
  if (a.free < 0)
    return t(
      "Gates full. Advance 1 h or tap a gate for express service.",
      "Puertas llenas. Avanza 1 h o toca un avión para acelerarlo.",
    );
  if (a.rainy && !a.has("roof"))
    return t(
      "Rain adds 1 h to new Coast and Atlas flights.",
      "Lluvia · Costa y Atlas tardan 1 h más.",
    );
  if (a.remaining <= 2)
    return t(
      "Only flights that fit before closing are available.",
      "Solo puedes elegir vuelos que salgan antes del cierre.",
    );
  return (
    t("Choose a destination for gate ", "Elige un destino para la puerta ") +
    gates[a.free] +
    t(". New offers each hour.", ". Las ofertas cambian cada hora.")
  );
}
function coach(t: Copy, guide: Lesson, practice: boolean) {
  const title = guide.complete
    ? t("Tutorial complete", "Tutorial completado")
    : (practice ? t("Practice", "Práctica") : "Tutorial") +
      " · " +
      guide.step +
      "/" +
      guide.total;
  const label = practice
    ? t("My game", "Mi partida")
    : guide.complete
      ? t("Play on", "Seguir")
      : t("Skip", "Saltar");
  return (
    '<div class="at-coach" aria-live="polite"><div><b>' +
    title +
    "</b>" +
    btn("dismiss", label) +
    '</div><span id="at-instruction">' +
    guide.message +
    "</span></div>"
  );
}
export function dashboard(
  a: Airport,
  t: Copy,
  notice: string,
  guide?: Lesson,
  practice = false,
) {
  const s = a.s,
    day = a.day;
  const title = a.challenge
    ? say(t, day.name)
    : t("Day ", "Día ") + (s.day + 1) + "/" + week.length;
  const weather = a.rainy
    ? t("Rain", "Lluvia")
    : a.now >= 19
      ? t("Night", "Noche")
      : t("Clear", "Despejado");
  const goal = s.passengers + " / " + day.goal;
  const stations = gates
    .map((id, i) => {
      const j = a.jobs[i],
        open = i < a.capacity;
      let sub = open ? t("Free", "Libre") : currency(works[i - 1].price);
      if (j) sub = city(j, t) + " · " + j.left + " h";
      return btn(
        "gate:" + i,
        "<i>" + id + "</i><span>" + sub + "</span>",
        "at-gate " +
          (j
            ? "busy"
            : open
              ? "free"
              : a.capacity === i && s.cash >= works[i - 1].price
                ? "can"
                : "locked"),
        i > a.capacity,
      );
    })
    .join("");
  const rows = airlines
    .map((_, i) => {
      const assigned = a.assigned(i),
        job = a.jobs[assigned],
        f = job ?? a.offer(i),
        line = airlines[f.line],
        hours = job?.left ?? f.hours;
      const active = a.canAccept(i),
        preview = a.tutorial && i !== 0;
      const tail =
        assigned >= 0
          ? t("Gate ", "Puerta ") + gates[assigned]
          : preview
            ? t("Later", "Después")
            : f.hours > a.remaining
              ? t("Too late", "Sin tiempo")
              : "+" + currency(f.pay);
      return btn(
        "flight:" + i,
        plane(line.color) +
          '<span class="at-city">' +
          city(f, t) +
          "<small>" +
          name(f.line, t) +
          '</small></span><span class="at-seat">' +
          f.seats +
          " " +
          t("passengers", "pasajeros") +
          "<small>" +
          hours +
          " h · " +
          t("leaves ", "sale ") +
          time(a.now + hours) +
          '</small></span><span class="at-fare">' +
          tail +
          "</span>",
        "at-row " +
          (preview
            ? "later "
            : assigned >= 0
              ? "booked "
              : f.special
                ? "special "
                : "") +
          (a.tutorial && !i ? "first" : ""),
        !active,
      );
    })
    .join("");
  const due = a.jobs
    .filter((j) => j && j.left === 1)
    .reduce((n, j) => n + j!.seats, 0);
  return (
    '<div class="at-top">' +
    btn(
      "menu",
      practice
        ? t("← My game", "← Mi partida")
        : plane("#ff994c") + "<span>ISLA BRISA</span>⌄",
      "at-brand",
    ) +
    "</div>" +
    '<div class="at-stats">' +
    btn(
      "day",
      "<span>" +
        title +
        " · " +
        weather +
        "</span><b>" +
        time(a.now) +
        " → " +
        time(day.start + day.hours) +
        "</b>",
      "at-time",
    ) +
    btn(
      "day",
      "<span>" +
        t("Passengers", "Pasajeros") +
        "</span><b>" +
        goal +
        (a.won ? " ✓" : "") +
        '</b><progress max="' +
        day.goal +
        '" value="' +
        s.passengers +
        '"></progress>',
      "at-goal",
    ) +
    btn(
      "shop",
      "<span>" + t("Cash", "Caja") + "</span><b>" + currency(s.cash) + "</b>",
      "at-money",
    ) +
    "</div>" +
    '<div class="well"><div class="at-map">' +
    (notice
      ? '<span class="at-receipt" role="status">' + notice + "</span>"
      : "") +
    '</div><div class="at-stations">' +
    stations +
    "</div></div>" +
    '<section class="at-desk">' +
    (guide
      ? coach(t, guide, practice)
      : '<div class="at-board">' +
        t("Flights", "Vuelos") +
        btn("day", contract(a, t) + " ›", "at-contract") +
        "</div>" +
        '<div class="at-guide" aria-live="polite">' +
        prompt(a, t) +
        "</div>") +
    '<div class="at-flights">' +
    rows +
    "</div>" +
    '<div class="at-controls">' +
    btn("shop", t("Upgrade", "Mejorar") + " ↗", "at-build") +
    btn(
      "next",
      t("Advance 1 h", "Avanzar 1 h") + (due ? " · +" + due : "") + " →",
      "at-go",
      !a.working,
    ) +
    "</div></section>"
  );
}
export function modal(
  a: Airport,
  t: Copy,
  page: Panel,
  index: number,
  guide?: Lesson,
  practice = false,
) {
  const s = a.s;
  const close = btn("close", "×", "at-close").replace(
    "<button",
    '<button aria-label="' + t("Close", "Cerrar") + '"',
  );
  let title = "",
    body = "",
    footer = "";
  const line = (l: string, r: string) =>
    '<div class="at-line"><span>' + l + "</span><b>" + r + "</b></div>";
  const item = (head: string, sub: string) =>
    "<span>" + head + "<small>" + sub + "</small></span>";
  const primary = (cmd: string, label: string) => btn(cmd, label, "at-go");
  const mode = (classic: boolean) =>
    btn(
      "mode:" + Number(classic),
      item(
        classic
          ? t("850 challenge", "Reto 850")
          : t("Island career", "Carrera en Isla Brisa"),
        classic
          ? t("850 passengers in 18 hours", "850 pasajeros en 18 horas")
          : t("7 shifts · Keep upgrades", "7 jornadas · Conserva tus mejoras"),
      ) + (classic === a.challenge ? " ✓" : " ›"),
    );
  if (page === "welcome") {
    title = t("Welcome back", "Tu aeropuerto sigue aquí");
    body =
      "<p>" +
      t(
        "We kept your previous game in the 850 challenge. Learn the new controls in the seven-day career and switch back anytime.",
        "Guardamos tu partida anterior en el reto de 850. Aprende los nuevos controles en la carrera de siete días y vuelve al reto cuando quieras.",
      ) +
      "</p>";
    body += primary(
      "mode:0",
      t("Learn with the first flight", "Empezar con el primer vuelo"),
    );
    body += btn(
      "mode:1",
      t("Resume challenge", "Continuar reto") +
        " · " +
        s.passengers +
        " / " +
        a.day.goal,
    );
  } else if (page === "deal") {
    footer = btn("menu", t("Game menu", "Menú del juego"));
    const [company, n] = a.day.contract;
    title = t("Day ", "Día ") + (s.day + 1) + " · " + say(t, a.day.name);
    body =
      line(t("Target", "Meta"), a.day.goal + t(" passengers", " pasajeros")) +
      line(
        t("Hours", "Horario"),
        time(a.now) + " → " + time(a.now + a.remaining),
      ) +
      "<p>" +
      say(t, a.day.tip) +
      "</p>" +
      "<p>" +
      t("Choose a deal with ", "Elige un acuerdo con ") +
      name(company, t) +
      t(". Fly ", ". Completa ") +
      n +
      t(
        " flights with them for a star.",
        " vuelos de esa aerolínea para ganar una estrella.",
      ) +
      "</p>" +
      btn(
        "sign:0",
        item(
          t("Cash bonus", "Bono en efectivo"),
          "+$" +
            pricing.partnerBonus +
            t(" on completing the contract.", " al completar el contrato."),
        ),
      ) +
      btn(
        "sign:1",
        item(
          t("Tour groups", "Grupos turísticos"),
          "+" +
            pricing.groups +
            t(" passengers on each ", " pasajeros en cada vuelo de ") +
            name(company, t) +
            t(" flight.", "."),
        ),
      );
  } else if (page === "shop") {
    title = t("Upgrade", "Mejoras") + " · " + currency(s.cash);
    body =
      (guide ? coach(t, guide, practice) : "") +
      works
        .map((w, i) => {
          const locked = !a.available(i);
          return btn(
            "build:" + i,
            item(say(t, w.name), say(t, w.info)) +
              "<b>" +
              (a.has(w.id)
                ? "✓"
                : locked
                  ? t("B first", "Abre B")
                  : currency(w.price)) +
              "</b>",
            i === index ? "at-focus" : "",
            locked || s.cash < w.price,
          );
        })
        .join("");
  } else if (page === "gate") {
    const j = a.jobs[index]!;
    title = t("Gate ", "Puerta ") + gates[index] + " · " + city(j, t);
    body =
      line(t("Departure", "Salida"), time(a.now + j.left)) +
      line(t("Passengers", "Pasajeros"), String(j.seats)) +
      line(t("Revenue", "Ingreso"), "+" + currency(j.pay));
    if (j.left > 1 && !j.express)
      body += btn(
        "rush:" + index,
        item(
          t("Express service", "Servicio exprés") +
            " · " +
            currency(pricing.rush),
          t("Leave an hour earlier at ", "Sal una hora antes a las ") +
            time(a.now + j.left - 1),
        ),
        "at-go",
        s.cash < pricing.rush,
      );
    else
      body +=
        "<p>" +
        (j.left === 1
          ? t("Ready for the next hour.", "Despega al avanzar una hora.")
          : t("Express service active.", "Servicio exprés activo.")) +
        "</p>";
    if (j.booked === s.hour)
      body += btn(
        "cancel:" + index,
        t("Undo assignment", "Deshacer asignación"),
      );
  } else if (page === "menu") {
    title = "Tiny Airport";
    body =
      btn(
        "practice",
        item(
          t("Interactive tutorial", "Tutorial interactivo"),
          t(
            "Practice without changing your save",
            "Practica sin cambiar tu partida",
          ),
        ),
        "at-go",
      ) +
      mode(false) +
      mode(true) +
      btn("day", t("Daily plan", "Plan del día")) +
      btn("help", t("How to play", "Cómo jugar")) +
      btn(
        "reset",
        a.complete
          ? t("Play again", "Volver a jugar")
          : t("Restart this shift", "Reiniciar jornada"),
      ) +
      btn("exit", t("Save and leave", "Guardar y salir"));
    body +=
      "<p>" +
      t(
        "Both modes save automatically.",
        "Ambos modos se guardan por separado.",
      ) +
      "</p>";
  } else if (page === "help") {
    title = t("How to play", "Cómo jugar");
    body = [
      t(
        "Choose a destination. A free gate takes the flight. Offers change every hour.",
        "Elige un destino. El vuelo ocupa una puerta libre. Las ofertas cambian cada hora.",
      ),
      t(
        "Advance 1 h to work at all gates. Only departing planes add passengers and cash.",
        "Avanza 1 h para trabajar en todas las puertas. Sumas pasajeros y dinero al despegar.",
      ),
      t(
        "Tap an occupied gate for express service. Undo a booking before time advances.",
        "Toca una puerta ocupada para acelerar el servicio o deshacer una reserva de esta hora.",
      ),
      t(
        "Tap the clock to check your target, weather and contract. Spend earnings on upgrades.",
        "Toca el reloj para ver la meta, el tiempo y el contrato. Invierte lo ganado en mejoras.",
      ),
      t(
        "Arrows to choose · Enter to confirm · X to go back.",
        "Flechas para elegir · Intro para confirmar · X para volver.",
      ),
    ]
      .map((s, i) => "<p>" + (i + 1) + ". " + s + "</p>")
      .join("");
  } else if (page === "reset" || page === "new") {
    title =
      page === "reset"
        ? t("Restart this shift?", "¿Reiniciar jornada?")
        : t("Play again?", "¿Volver a jugar?");
    body =
      "<p>" +
      (page === "reset"
        ? t(
            "Return to the start of this day. Earlier days are safe.",
            "Volverás al inicio de hoy. Las jornadas anteriores se conservan.",
          )
        : t(
            "Start over in this mode. Your record stays.",
            "Vuelve a empezar este modo. Conservas el récord.",
          )) +
      "</p>";
    footer = primary(
      page === "reset" ? "retry" : "fresh",
      t("Restart", "Reiniciar"),
    );
  } else {
    const [company, n] = a.day.contract;
    title =
      page === "day"
        ? say(t, a.day.name)
        : a.won
          ? t("Shift complete", "Jornada superada")
          : t("Airport closed", "Aeropuerto cerrado");
    if (page === "summary")
      body +=
        '<div class="at-stars">' +
        ("★".repeat(a.grade) + "☆".repeat(3 - a.grade)) +
        "</div>";
    body +=
      line(t("Passengers", "Pasajeros"), s.passengers + " / " + a.day.goal) +
      line(t("Flights", "Vuelos"), String(s.flights)) +
      line(t("Revenue", "Ingresos"), "+" + currency(s.income)) +
      line(t("Spent", "Gastos"), "−" + currency(s.expenses)) +
      line(t("Cash", "Caja"), currency(s.cash));
    if (page === "day") {
      body += "<p>" + say(t, a.day.tip) + "</p>";
      if (a.day.rain.length)
        body += line(
          t("Rain", "Lluvia"),
          a.day.rain.map((h) => time(a.day.start + h)).join(" · "),
        );
    }
    body +=
      "<p>" +
      (s.deal === 1
        ? t("Tour groups", "Grupos turísticos") + " +" + pricing.groups + " · "
        : t("Earn $", "Gana $") +
          a.reward +
          t(" by flying ", " al despachar ")) +
      n +
      t(" flights with ", " vuelos de ") +
      name(company, t) +
      ". " +
      Math.min(s.orders, n) +
      " / " +
      n +
      (a.contract ? " ✓" : "") +
      "</p>";
    if (!a.won && a.done)
      body +=
        "<p>" +
        t("Short by ", "Faltaron ") +
        (a.day.goal - s.passengers) +
        t(
          " passengers. Try opening a gate or using express service.",
          " pasajeros. Prueba a abrir otra puerta o usar el servicio exprés.",
        ) +
        "</p>";
    else
      body +=
        "<p>" +
        t(
          "Stars for the target, the contract and ",
          "Estrellas por la meta, el contrato y ",
        ) +
        Math.ceil(a.day.goal * 1.15) +
        t(" passengers.", " pasajeros.") +
        "</p>";
    if (page === "summary") {
      footer = a.won
        ? primary(
            a.last ? "end" : "continue",
            a.last
              ? t("See result", "Ver resultado")
              : t("Open day ", "Abrir día ") + (s.day + 2) + " →",
          )
        : primary("retry", t("Retry this shift", "Reintentar jornada"));
      footer += btn("menu", t("Game menu", "Menú del juego"));
    }
  }
  return (
    '<section class="at-sheet" role="dialog" aria-modal="true"><div class="at-title">' +
    title +
    (page === "summary" || page === "deal" ? "" : close) +
    '</div><div class="at-list">' +
    body +
    "</div>" +
    footer +
    "</section>"
  );
}
