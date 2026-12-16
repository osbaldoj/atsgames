import { type Copy, q } from "./core";
import type { Listing } from "./library";

type Download = Pick<
  Listing,
  "id" | "title" | "names" | "bytes" | "downloadBytes"
>;
type Reply = { ids?: string[]; direct?: Download[]; error?: boolean };
export async function ask(action: string, id?: string): Promise<Reply> {
  const registration = await navigator.serviceWorker.getRegistration("/games/");
  if (!registration?.active) throw Error("Worker unavailable");
  const worker = registration.active;
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timeout = window.setTimeout(() => {
      channel.port1.close();
      reject(Error("Worker timeout"));
    }, 6000);
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timeout);
      channel.port1.close();
      if (data.error) reject(Error("Offline storage unavailable"));
      else resolve(data);
    };
    worker.postMessage({ action, id }, [channel.port2]);
  });
}
export async function downloads(
  catalog: Listing[],
  t: Copy,
  modal: (s: string) => void,
  refresh: (g: Listing) => void,
) {
  const title = t("Downloads", "Descargas");
  modal(
    `<h2>${title}</h2><div id="downloads" aria-live="polite">${t("Checking downloads…", "Buscando descargas…")}</div>`,
  );
  const slot = q("#downloads");
  const format = (bytes: number) => (bytes / 1e6).toFixed(1) + " MB";
  const bytes = (g: Download) => g.downloadBytes ?? g.bytes;
  async function draw() {
    try {
      const { ids, direct = [] } = await ask("inventory");
      if (!ids) throw Error();
      const local: Download[] = catalog.filter((g) => ids.includes(g.id));
      // Only include retired games that are actually installed on this device.
      for (const g of direct) {
        if (local.some((entry) => entry.id === g.id)) continue;
        local.push({
          ...g,
          title: g.names ? t(g.names[0], g.names[1]) : g.title,
        });
      }
      slot.innerHTML = `<p>${local.length ? t("Games saved in this browser", "Juegos en este navegador") + " · " + local.length + " · ≈ " + format(local.reduce((n, g) => n + bytes(g), 0)) : t("No games downloaded yet.", "Todavía no hay descargas.")}</p>
 ${local.map((g) => `<div class="download-row"><a href="/games/${g.id}/">${g.title}<small>${format(bytes(g))}</small></a><button data-remove="${g.id}">${t("Remove", "Quitar")}</button></div>`).join("")}
 <p>${t("Removing a download keeps your scores and saves. Sizes are estimates and exclude the catalog.", "Quitar una descarga conserva las marcas y partidas. El tamaño es aproximado y excluye el catálogo.")}</p><a href="/games/offline-games/">${t("Explore offline games", "Ver juegos sin conexión")} →</a>`;
      for (const button of slot.querySelectorAll<HTMLButtonElement>(
        "[data-remove]",
      )) {
        const g = local.find((g) => g.id === button.dataset.remove)!;
        button.onclick = async () => {
          button.disabled = true;
          try {
            await ask("remove", g.id);
            const original = catalog.find((entry) => entry.id === g.id);
            if (original) refresh(original);
            await draw();
          } catch {
            button.disabled = false;
            button.textContent = t("Retry", "Reintentar");
          }
        };
      }
    } catch {
      slot.textContent = t(
        "Downloads unavailable. Reopen Arcade online to try again.",
        "Descargas no disponibles. Vuelve a abrir Arcade con conexión.",
      );
    }
  }
  await draw();
}
