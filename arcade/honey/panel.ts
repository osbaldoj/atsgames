import type { GameContext, Game } from "../kit/core";
import type { Flight } from "./sim";
import { routes } from "./routes";

export function flightPanel(
  ctx: GameContext,
  current: () => Flight,
  home: () => void,
  discard: () => void,
): NonNullable<Game["panel"]> {
  const { t } = ctx;
  return (root, kind, resume) => {
    if (root.querySelector("#bee-home")) return;
    const run = current(),
      r = run.route;
    root.querySelector("section")!.classList.add("bee-panel");
    const restart = root.querySelector<HTMLButtonElement>("#restart")!;
    const menu = document.createElement("button");
    menu.id = "bee-home";
    menu.textContent = t("Main menu", "Menú principal");
    if (kind === "paused") {
      root.querySelector("section > p")!.textContent = [
        ctx.variant === "daily"
          ? t("Daily", "Diario")
          : ctx.variant
            ? t("Duel", "Duelo")
            : r
              ? r.id + " · " + t(...r.name)
              : t("Endless", "Infinito"),
        run.score + " pts",
        "♥".repeat(run.life),
        run.honey + " ◆",
      ].join(" · ");
      menu.onclick = () => {
        resume();
        home();
      };
      restart.before(menu);
      if (run.active) {
        const reset = restart.onclick!,
          label = restart.textContent;
        const disarm = (event: Event) => {
          if (
            !restart.hasAttribute("data-sure") ||
            restart.contains(event.target as Node)
          )
            return;
          restart.textContent = label;
          delete restart.dataset.sure;
        };
        const container = restart.parentElement!;
        container.addEventListener("pointerdown", disarm, true);
        container.addEventListener("focusin", disarm);
        restart.onkeydown = (e) => {
          if (e.key === "Enter" && e.repeat) e.preventDefault();
        };
        restart.onclick = (event) => {
          if (restart.hasAttribute("data-sure")) {
            discard();
            reset.call(restart, event);
            return;
          }
          restart.focus({ preventScroll: true });
          restart.dataset.sure = "";
          restart.textContent = t("Discard flight?", "¿Borrar el vuelo?");
        };
      }
      return;
    }
    root.querySelector("section")!.classList.add("bee-result");
    if (!ctx.variant) {
      root.querySelector("h2")!.textContent = run.won
        ? t("Hive reached!", "¡En la colmena!")
        : t("Out of hearts", "Sin corazones");
    }
    if (!run.life) {
      const cause = document.createElement("strong");
      cause.className = "bee-cause";
      cause.textContent = t("You hit the thorns", "Chocaste con las espinas");
      root.querySelector("section > p")!.prepend(cause);
    }
    menu.onclick = home;
    restart.after(menu);
    if (!r) return;
    restart.textContent = t("Retry route", "Repetir ruta");
    if (!run.won) return;
    const next = routes[routes.indexOf(r) + 1];
    const advance = document.createElement("button");
    advance.className = restart.className;
    restart.classList.remove("primary");
    advance.id = "bee-next";
    advance.textContent = next
      ? t("Next route", "Siguiente ruta") + " · " + next.id
      : t("Fly endless", "Vuelo infinito");
    advance.onclick = () => {
      ctx.save(
        next
          ? { flightRoute: next.id, lastFlight: next.id }
          : { flightRoute: 0 },
      );
      restart.click();
    };
    restart.before(advance);
  };
}
