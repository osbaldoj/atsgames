import type { Copy } from "../kit/core";
import { testing } from "../kit/testing";
import { icon } from "./ui";
import { device, token } from "../kit/measurement";
export type Rating = {
  count: number;
  avg: number;
  bins: number[];
  played: number;
  trend: number;
};
export const totals: Record<string, Rating> = Object.create(null);
const prefix = "ats.rating.v1.";
export const read = (key: string) => {
  try {
    return localStorage.getItem(prefix + key) || "";
  } catch {
    return "";
  }
};
export function write(key: string, value: string) {
  try {
    localStorage.setItem(prefix + key, value);
    return true;
  } catch {
    return false;
  }
}
let fetched = 0,
  loading: Promise<void> | undefined;
export async function aggregate() {
  if (!navigator.onLine || Date.now() - fetched < 60000) return;
  if (loading) return loading;
  const snapshot = { ...totals };
  return (loading = fetch("/games/ratings", {
    credentials: "omit",
    referrerPolicy: "no-referrer",
  })
    .then(async (r) => {
      if (!r.ok) return;
      const data = await r.json();
      // An older GET must not overwrite a vote saved while it was in flight.
      for (const id of Object.keys(data))
        if (totals[id] === snapshot[id]) totals[id] = data[id];
      fetched = Date.now();
    })
    .catch(() => {})
    .finally(() => {
      loading = undefined;
    }));
}
export function summary(id: string, fallback = "") {
  const v = totals[id];
  if (!v?.count) return `<span class="stars muted">${fallback}</span>`;
  return `<span class="stars" title="${v.avg.toFixed(1)} / 5">${icon("star")}<b>${v.avg.toFixed(1)}</b> <small>(${v.count})</small></span>`;
}
const pending = new Map<string, Promise<void>>();
type Track = (event: string, id: string) => void;

async function submit(id: string, stars: number, track: Track) {
  const key = "key." + id;
  const existing = read(key);
  const actor = existing || token();
  if (!navigator.onLine || (!existing && !write(key, actor))) throw Error();
  const r = await fetch("/games/ratings", {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ game: id, actor, stars, device: device() }),
  });
  if (!r.ok) throw Error();
  const result: Rating = await r.json();
  const previous = read(id);
  totals[id] = { ...totals[id], ...result };
  if (!write(id, String(stars))) throw Error();
  track(previous ? "revote" : "vote", id);
}

// The detail, result and game menus all share the same per-title voter key.
export function rating(
  root: Element,
  id: string,
  t: Copy,
  track: Track,
  compact = false,
) {
  const box = document.createElement("div");
  box.className = "community";
  box.innerHTML = `<details hidden></details><div class="vote">
    <b></b>
    <div class="measure-rating" role="group" aria-label="${t("Rate this game", "Valorar este juego")}">
    ${[1, 2, 3, 4, 5].map((n) => `<button type="button" aria-label="${n} / 5"></button>`).join("")}
    </div>
    <small>${t("Public vote · One random ID per game in this browser. Change it anytime.", "Voto público · Un código aleatorio por juego en este navegador. Puedes cambiar tu voto.")}</small>
    <span role="status"></span></div>`;
  root.append(box);
  const details = box.querySelector("details")!;
  const buttons = box.querySelectorAll("button");
  const status = box.querySelector<HTMLElement>("[role=status]")!;
  function refresh() {
    const v = totals[id],
      mine = Number(read(id));
    if (!compact && v?.count) {
      details.hidden = false;
      details.innerHTML = `<summary>${summary(id)}</summary>${[5, 4, 3, 2, 1].map((n) => `<div>${n} ★ <meter min="0" max="${v.count}" value="${v.bins[n - 1]}"></meter> ${v.bins[n - 1]}</div>`).join("")}`;
    }
    box.querySelector(".vote > b")!.textContent = mine
      ? t("Your rating", "Tu valoración") + " · " + mine + "/5"
      : t("Rate this game", "Valora el juego");
    buttons.forEach((b, i) => {
      b.textContent = i < mine ? "★" : "☆";
      b.setAttribute("aria-pressed", String(i + 1 === mine));
      b.setAttribute("aria-disabled", String(pending.has(id)));
    });
  }
  function observe(task: Promise<void>) {
    status.textContent = t("Saving…", "Guardando…");
    refresh();
    void task
      .then(
        () => {
          status.textContent = t("Thanks!", "¡Gracias!");
        },
        () => {
          status.textContent = t(
            "Couldn't save. Check your connection and browser storage.",
            "No se guardó. Revisa tu conexión y el almacenamiento del navegador.",
          );
        },
      )
      .then(refresh);
  }
  buttons.forEach((button, i) => {
    button.onclick = () => {
      if (testing()) {
        status.textContent = t(
          "Developer mode · Vote not sent",
          "Modo desarrollador · Voto sin enviar",
        );
        return;
      }
      if (pending.has(id) || Number(read(id)) === i + 1) return;
      const task = submit(id, i + 1, track).finally(() => pending.delete(id));
      pending.set(id, task);
      observe(task);
    };
  });
  const task = pending.get(id);
  if (task) observe(task);
  else refresh();
  if (!compact)
    void aggregate().then(() => {
      if (box.isConnected) refresh();
    });
}
