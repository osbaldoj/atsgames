import type { Copy } from "../kit/core";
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
  return (loading ??= fetch("/games/ratings", {
    credentials: "omit",
    referrerPolicy: "no-referrer",
  })
    .then(async (r) => {
      if (!r.ok) return;
      const data = await r.json();
      Object.assign(totals, data);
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
export function rating(
  root: Element,
  id: string,
  t: Copy,
  eligible: boolean,
  track: (event: string, id: string) => void,
  after = false,
) {
  if (after && read(id)) return;
  const box = document.createElement("div");
  box.className = "community";
  root.append(box);
  function draw(note = "") {
    const v = totals[id],
      mine = Number(read(id));
    box.innerHTML = `${!after && v?.count ? `<details><summary>${summary(id)}</summary>${[5, 4, 3, 2, 1].map((n) => `<div>${n} ★ <meter min="0" max="${v?.count || 1}" value="${v?.bins[n - 1] || 0}"></meter> ${v?.bins[n - 1] || 0}</div>`).join("")}</details>` : ""}
${
  eligible || mine
    ? `<div><b>${mine ? t("Your rating", "Tu valoración") : t("Rate this game", "Valora el juego")}</b>
<div class="measure-rating" role="group" aria-label="${t("Stars", "Estrellas")}">${[1, 2, 3, 4, 5].map((n) => `<button aria-pressed="${n === mine}" aria-label="${n} / 5">${n <= mine ? "★" : "☆"}</button>`).join("")}</div>
<small>${t("Public vote · One random ID per game in this browser. Change it anytime.", "Voto público · Un código aleatorio por juego en este navegador. Puedes cambiar tu voto.")}</small></div>`
    : ""
}<span role="status">${note}</span>`;
    const vote = box.querySelector(".measure-rating")?.parentElement;
    if (!after && vote) {
      const details = document.createElement("details");
      const title = document.createElement("summary");
      title.textContent = vote.querySelector("b")!.textContent;
      vote.querySelector("b")!.remove();
      vote.replaceWith(details);
      details.append(title, vote);
    }
    box.querySelectorAll("button").forEach(
      (b, i) =>
        (b.onclick = async () => {
          if (mine === i + 1) return;
          const key = "key." + id,
            actor = read(key) || token();
          try {
            if (!write(key, actor) || !navigator.onLine) throw Error();
            box.querySelectorAll("button").forEach((x) => (x.disabled = true));
            const r = await fetch("/games/ratings", {
              method: "POST",
              credentials: "omit",
              referrerPolicy: "no-referrer",
              redirect: "error",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                game: id,
                actor,
                stars: i + 1,
                device: device(),
              }),
            });
            if (!r.ok) throw Error();
            totals[id] = { ...totals[id], ...(await r.json()) };
            write(id, String(i + 1));
            track(mine ? "revote" : "vote", id);
            draw(t("Thanks!", "¡Gracias!"));
          } catch {
            draw(
              t(
                "Couldn't save. Check your connection and browser storage.",
                "No se guardó. Revisa tu conexión y el almacenamiento del navegador.",
              ),
            );
          }
        }),
    );
  }
  draw();
  void aggregate().then(() => {
    if (box.isConnected) draw();
  });
}
