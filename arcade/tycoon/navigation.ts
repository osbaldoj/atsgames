import { type GameContext, type Game } from "../kit/core";
import { adaptLegacyPause } from "../kit/pause";
import { initial, type Town } from "./sim";
import { journal, type Page } from "./journal";
import { voyages, logKey, bestKey, unpack, sail } from "./voyages";

export function navigation(
  ctx: GameContext,
  town: Town,
  select: (i: number) => void,
  rebuild: () => void,
) {
  const { hud, t, input, audio, saved, save } = ctx;
  const dock = hud.querySelector<HTMLElement>(".itDock")!;
  const veil = hud.querySelector<HTMLElement>(".itVeil")!;
  let page: Page = "island",
    returnTo: Page = "island",
    bonus = 0;
  const current = () =>
    voyages.find((v) => v.id === saved.itVoyage) ?? voyages[0];
  const active = (): Page => (saved.itSailing ? "voyage" : "island");
  const buttons = () =>
    Array.from(veil.querySelectorAll<HTMLButtonElement>("button:enabled"));
  function open(next: Page, focus = "") {
    input.reset();
    page = next;
    dock.inert = next !== "island";
    veil.hidden = !dock.inert;
    if (veil.hidden) {
      veil.replaceChildren();
      return;
    }
    veil.innerHTML = `<section role="dialog" aria-modal="true" aria-label="Island Tycoon" class="itPage it-${next}">${journal(next, t, town, saved, current(), bonus)}</section>`;
    const options = buttons();
    const choice =
      options.find((b) => b.dataset.do === focus) ??
      options.find((b) => b.matches(".sun,.deal,.project")) ??
      options[0];
    choice?.focus({ preventScroll: true });
    if (focus) choice?.scrollIntoView({ block: "nearest" });
  }
  function back() {
    if (page === "island") return false;
    if (page === "retry" || page === "reset") open(returnTo);
    else if (page === "home") open(active());
    else if (page === "voyage")
      open("charts", "Route" + voyages.indexOf(current()));
    else
      open(
        "home",
        page === "ledger"
          ? "Ledger"
          : page === "charts"
            ? "Charts"
            : "Projects",
      );
    return true;
  }
  function click(action: string) {
    const v = current(),
      k = logKey(v);
    audio.tone(380, 500, 0.07, 0.052);
    switch (action) {
      case "Continue":
        open(active());
        break;
      case "Back":
        back();
        break;
      case "Home":
        open("home");
        break;
      case "Charts":
        open("charts", "Route" + voyages.indexOf(v));
        break;
      case "Projects":
        open("projects", "Plan" + saved.itProject);
        break;
      case "Ledger":
        open("ledger");
        break;
      case "Quit":
        ctx.quit?.();
        break;
      case "Island":
        save({ itSailing: 0 });
        open("island");
        break;
      case "Undo":
        save({ [k]: Math.floor(saved[k] / 10) });
        open("voyage");
        break;
      case "Again":
        bonus = 0;
        save({ [k]: 0 });
        open("voyage");
        break;
      case "Confirm":
        if (page === "retry") {
          click("Again");
          break;
        }
        if (page !== "reset") return;
        Object.assign(town, initial, { last: Date.now() });
        save({ ...town, itSailing: 0 });
        select(0);
        rebuild();
        open("island");
        break;
      default: {
        const i = Number(action.replace(/^\D+/, ""));
        if (action.startsWith("Plan")) {
          select(i);
          save({ itSailing: 0 });
          open("island");
        } else if (action.startsWith("Route")) {
          bonus = 0;
          save({ itVoyage: voyages[i].id, itSailing: 1 });
          open("voyage");
        } else if (action.startsWith("Trade")) {
          const next = sail(v, saved, i);
          if (!next) return;
          bonus = next.prize;
          town.shells += bonus;
          save({ ...town, [k]: next.code, [bestKey(v)]: next.high });
          const r = unpack(v, next.code);
          if (r.done) {
            const notes = next.won ? [523, 659, 784, 1046] : [392, 294, 247];
            notes.forEach((n, i) =>
              audio.tone(n, n * 0.99, 0.3, 0.092, "triangle", i * 0.11),
            );
          } else {
            audio.noise(0.09, 0.045, 1100);
            audio.tone(440, 660, 0.14, 0.07, "triangle");
          }
          select(saved.itProject);
          open("voyage");
        }
      }
    }
  }
  const panel: NonNullable<Game["panel"]> = (root, kind, resume) => {
    if (kind !== "paused" || root.querySelector("#itHome")) return;
    const restart = root.querySelector<HTMLButtonElement>("#restart")!;
    const sailing = !!saved.itSailing;
    const v = current(),
      route = unpack(v, saved[logKey(v)]);
    root.querySelector("p")!.textContent = sailing
      ? t(...v.name) +
        " · " +
        route.path.length +
        "/3 · " +
        route.cargo[2] +
        t(" shells", " conchas")
      : t("Island", "Isla") +
        " · " +
        town.shipments +
        t(" shipments", " envíos");
    const home = document.createElement("button");
    home.id = "itHome";
    home.textContent = t("Main menu", "Menú principal");
    restart.before(home);
    home.onclick = () => {
      resume();
      open("home");
    };
    restart.textContent = sailing
      ? t("Retry voyage", "Reintentar travesía")
      : t("Reset island", "Reiniciar isla");
    restart.onclick = () => {
      resume();
      if (page !== "retry" && page !== "reset") returnTo = page;
      open(sailing ? "retry" : "reset", "Back");
    };
  };
  function key() {
    if (page === "island") {
      if (input.tap("use")) {
        click("Home");
        return true;
      }
      return false;
    }
    const dir =
      Number(input.tap("right") || input.tap("brake") || input.tap("down")) -
      Number(input.tap("left") || input.tap("gas") || input.tap("up"));
    const confirm = input.tap("boost") || input.tap("ok");
    if (!dir && !confirm && !input.edges.size) return true;
    const list = buttons(),
      i = list.indexOf(document.activeElement as HTMLButtonElement);
    if (input.tap("use") || input.tap("secondary")) back();
    else if (dir) list[(i + dir + list.length) % list.length]?.focus();
    else if (confirm) list[Math.max(i, 0)]?.click();
    return true;
  }
  const scope = new AbortController();
  // When a player tabs to a dock button, preserve its native activation.
  dock.addEventListener(
    "keydown",
    (e) => {
      if (e.code === "Enter" || e.code === "Space") e.stopPropagation();
    },
    { signal: scope.signal },
  );
  dock.addEventListener(
    "click",
    (e) => {
      if (e.detail > 0) (e.target as Element).closest("button")?.blur();
    },
    { signal: scope.signal },
  );
  hud.addEventListener(
    "click",
    (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>("[data-do]");
      if (b && !b.disabled && input.playing) click(b.dataset.do!);
    },
    { signal: scope.signal },
  );
  return {
    panel,
    back: () => page !== "voyage" && back(),
    key,
    start: () => open(active()),
    pause: () => adaptLegacyPause(hud, panel),
    inGame: () => page === "island",
    syncStock() {
      if (veil.hidden) return;
      for (const el of veil.querySelectorAll<HTMLElement>("[data-stock]")) {
        const value = town[el.dataset.stock as keyof Town];
        el.textContent = String(value);
        el.title = String(value);
      }
    },
    destroy: () => scope.abort(),
  };
}
