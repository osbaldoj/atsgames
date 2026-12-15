import type { Listing } from "./library";
import type { Profile } from "./profile";
import type { Copy } from "./core";

function duration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  return [h && h + " h", m && m + " min", Math.floor(seconds % 60) + " s"]
    .filter(Boolean)
    .join(" ");
}

// Local totals predate reporting. Never send or merge them into server runs.
export function activity(
  catalog: Listing[],
  profile: Profile,
  t: Copy,
  focus?: string,
) {
  const entries = catalog
    .map((g) => {
      const ids = new Set([g.id, ...(g.modes ?? []).map((m) => m.id)]);
      const seconds = [...ids].reduce(
        (sum, id) => sum + Math.max(0, profile.games[id]?.activeSeconds ?? 0),
        0,
      );
      return { id: g.id, title: g.title, seconds };
    })
    .filter((x) => x.seconds >= 1 || x.id === focus)
    .sort(
      (a, b) =>
        Number(b.id === focus) - Number(a.id === focus) ||
        b.seconds - a.seconds,
    );
  const rows = entries
    .map((x) => `<div><dt>${x.title}</dt><dd>${duration(x.seconds)}</dd></div>`)
    .join("");
  return `<section class="my-activity">
    <h2>${t("My play time", "Mi tiempo de juego")}</h2>
    <p>${t("Active time saved in this browser, across all dates. This history stays on this device.", "Tiempo activo acumulado en este navegador desde que se guardan datos. Este historial se queda en el dispositivo.")}</p>
    <dl>${rows || "<dt>" + t("No play time saved yet.", "Aún no hay tiempo guardado.") + "</dt>"}</dl>
  </section>`;
}
