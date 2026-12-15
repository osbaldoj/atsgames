import { type Copy, svg } from "../kit/core";
import { plans, exportValue, type Town } from "./sim";
import {
  voyages,
  legs,
  trade,
  unpack,
  bestKey,
  logKey,
  type Voyage,
} from "./voyages";
export type Page =
  | "island"
  | "home"
  | "projects"
  | "ledger"
  | "charts"
  | "voyage"
  | "reset"
  | "retry";
export const stock = ["wood", "boards", "shells"] as const;
const marks = [
  '<path fill="#bc6335" d="M4 11 14 3Q20 2 22 10L11 20Z"/><circle fill="#ffcc79" cx="8" cy="15" r="5"/><path d="m10 10 7-5m-5 9 8-6M7 14l2 2"/>',
  '<path fill="#e3a354" d="M2 12 16 3l6 4v5L8 21l-6-4Z"/><path fill="#ffdc8a" d="m2 12 14-9 6 4-14 9Z"/><path d="M8 16v5m1-10 6-4"/>',
  '<path fill="#ffe286" d="M9 21 2 12C-1 4 9 4 12 2c4 1 13 2 10 10l-7 9Z"/><path d="m6 8 4 9m2-11v11m6-9-4 9"/>',
];
export const icon = (i: number) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" class="itResource">${marks[i]}</svg>`;
export const flag = `<svg aria-hidden="true" viewBox="0 0 24 24" stroke-linejoin="round"><path d="m2 15 3 5h14l3-5zM11 12V2l-7 10zM15 6v6h6z" fill="currentColor"/></svg>`;
export const names = (t: Copy) => [
  t("Logs", "Troncos"),
  t("Boards", "Tablas"),
  t("Shells", "Conchas"),
];
export const earned = (saved: Record<string, number>, v: Voyage) =>
  saved[bestKey(v)] >= v.goal;
export function journal(
  page: Page,
  t: Copy,
  s: Town,
  saved: Record<string, number>,
  v: Voyage,
  bonus: number,
) {
  const labels = names(t);
  const count = voyages.filter((a) => earned(saved, a)).length;
  const short = (amount: number, i: number) =>
    `<span class="itQty" role="img" title="${labels[i]}" aria-label="${amount} ${labels[i]}">${icon(i)}${amount}</span>`;
  const row = (items: number[]) =>
    items.map((n, i) => (n ? short(Math.abs(n), i) : "")).join("");
  const btn = (action: string, label: string, cls = "", disabled = false) =>
    `<button id="it${action}" data-do="${action}" class="${cls}" ${disabled ? "disabled" : ""}>${label}</button>`;
  const head = (title: string) =>
    `<header>${btn("Back", svg("left") + "<span>" + t("Back", "Volver") + "</span>")}<strong>${title}</strong></header>`;
  const retry = t("Retry voyage", "Reintentar travesía"),
    reset = t("Reset island", "Reiniciar isla");
  const back = btn("Back", t("Cancel", "Cancelar"), "sun");
  const stats = `<div class="itRow">${stock.map((k, i) => `<span class="itQty" title="${labels[i]}">${icon(i)}<b data-stock="${k}">${s[k]}</b></span>`).join("")}</div>`;
  if (page === "home")
    return `<div class="itTitle">${flag} Island Tycoon</div><p><b data-stock="shipments">${s.shipments}</b> ${t("shipments", "envíos")} · ${count}/${voyages.length} ${t("voyages", "travesías")}</p>
 ${btn("Continue", t("Continue", "Continuar") + " · " + (saved.itSailing ? t(...v.name) : t("Island", "Isla")), "sun")}
 <div class="itGrid">${btn("Projects", t("Projects", "Proyectos"))}${btn("Ledger", t("Production", "Producción"))}</div>
 ${btn("Charts", flag + t("Voyages", "Travesías") + " · " + count + "/" + voyages.length, "aqua")}
 ${btn("Quit", t("Back to Arcade", "Volver al catálogo"), "plain")}`;
  if (page === "retry" || page === "reset")
    return `<h2>${page === "reset" ? reset : retry}?</h2><p>${page === "retry" ? t("Discard this cargo and restart this voyage. Your island is safe.", "Descarta esta carga y repite la travesía. Tu isla queda intacta.") : t("Erase all stock and buildings. Keep your records and voyages.", "Borrarás las reservas y los edificios. Conservarás los récords y las travesías.")}</p>${back}${btn("Confirm", page === "reset" ? reset : retry, "danger")}`;
  if (page === "projects")
    return (
      head(t("Projects", "Proyectos")) +
      stats +
      `<div class="itGrid">${plans
        .map((p, i) => {
          const max = s[p.id] >= p.limit,
            open = p.unlock(s);
          return btn(
            "Plan" + i,
            `<b>${t(...p.label)} · ${s[p.id]}/${p.limit}</b><small>${max ? "✓" : open ? row(stock.map((k) => p.cost(s)[k] || 0)) : t("Locked", "Bloqueado")}</small>`,
            "project",
            !open || max,
          );
        })
        .join("")}</div>`
    );
  if (page === "ledger")
    return (
      head(t("Production", "Producción")) +
      stats +
      `<div class="itBook"><p>${t("Crew", "Equipo")} · +${s.crew} ${labels[0]} / s</p><p>${t("Sawmill", "Aserradero")} × ${s.mill} · ${short(2, 0)} → ${short(1, 1)} / 3 s</p><p>${t("Harbor", "Puerto")} × ${s.port} · ${short(2, 1)} → ${short(exportValue(s), 2)} / 8 s</p>
 <p>${t("Auto exports. From harbor level 2, keep 16 boards for construction. Production continues for up to 4 h away.", "Envíos automáticos. Desde puerto 2 se reservan 16 tablas para construir. Produces hasta 4 h en tu ausencia.")}</p></div>${btn("Island", t("Return to island", "Volver a la isla"), "sun")}`
    );
  if (page === "charts")
    return (
      head(t("Voyages", "Travesías")) +
      `<p>${t("Each voyage has its own cargo. Earn shells for your island on the first win.", "Cada travesía tiene su propia carga. La primera victoria da conchas a tu isla.")}</p><div class="itGrid">${voyages
        .map((a, i) => {
          const gate = plans.find((p) => p.id === a.gate)!;
          const open = s[a.gate] || saved[logKey(a)] || earned(saved, a);
          const detail =
            saved[logKey(a)] && !unpack(a, saved[logKey(a)]).done
              ? t("Continue", "Continuar")
              : earned(saved, a)
                ? "★ " + saved[bestKey(a)]
                : saved[logKey(a)]
                  ? t("Retry", "Reintentar")
                  : open
                    ? "+" + short(a.prize, 2)
                    : "◇ " + t(...gate.label);
          return btn(
            "Route" + i,
            `<b>${a.id} · ${t(...a.name)}</b><small>${detail}</small>`,
            "project",
            !open,
          );
        })
        .join(
          "",
        )}</div>${btn("Island", t("Return to island", "Volver a la isla"), "plain")}`
    );
  const r = unpack(v, saved[logKey(v)]);
  const goal = `<div class="itGoal">${t("Goal", "Meta")} ${short(v.goal, 2)} · ${r.path.length}/${legs} ${t("stops", "escalas")}</div>`;
  if (r.done) {
    const best = saved[bestKey(v)] || 0;
    return `<div class="itTitle">${t(...v.name)}</div><div class="itResult ${r.won ? "won" : ""}">${r.won ? "★" : "⚓"} ${r.cargo[2]} / ${v.goal} ${labels[2]}</div><p>${r.won ? t("Voyage complete", "Travesía completada") : r.path.length === legs ? t("Out of stops. Try another order.", "Sin escalas. Prueba otro orden.") : t("No trade fits the cargo left.", "La carga restante no alcanza para otro intercambio.")}</p>
 ${r.won ? `<p>${bonus ? "+" + bonus + t(" shells for your island", " conchas para tu isla") : t("Best", "Récord") + " · " + best}</p>` : ""}
 ${btn(r.won ? "Charts" : "Again", r.won ? t("Choose voyage", "Elegir travesía") : retry, "sun")}
 ${btn(r.won ? "Again" : "Charts", r.won ? t("Play again", "Volver a jugar") : t("Choose voyage", "Elegir travesía"))}${btn("Island", t("Return to island", "Volver a la isla"), "plain")}`;
  }
  return (
    head(t(...v.name)) +
    goal +
    `<div class="itRow">${r.cargo.map(short).join("")}</div>
 <p>${t("Give → receive. Visit up to three different piers.", "Entrega → recibe. Visita hasta tres muelles distintos.")}</p>
 <div class="itDeals">${v.stops
   .map((stop, i) => {
     const used = r.path.indexOf(i);
     return btn(
       "Trade" + i,
       `<b>${used < 0 ? String.fromCharCode(65 + i) : "✓" + (used + 1)}</b><span>${row(stop.map((n) => Math.min(0, n)))}</span> → <span>${row(stop.map((n) => Math.max(0, n)))}</span>`,
       "deal",
       used >= 0 || !trade(r.cargo, stop),
     );
   })
   .join(
     "",
   )}</div><div class="itGrid">${btn("Undo", t("Undo", "Deshacer"), "", !r.path.length)}${btn("Island", t("Island", "Isla"))}</div>`
  );
}
