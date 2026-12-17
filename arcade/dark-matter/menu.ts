import { rateLabel } from "../kit/rate";
import type { GameContext } from "../kit/core";
import type { Play } from "./run";
import { tracks } from "./sequence";
import { total, unlocked } from "./progress";

type Page = "home" | "route" | "guide" | "confirm";
type Commands = {
  play: () => Play;
  go: () => void;
  select: (level: number, reset?: boolean) => void;
  help: () => void;
  leave: () => void;
};
export function navigation(
  ctx: GameContext,
  box: HTMLDialogElement,
  goal: string,
  commands: Commands,
) {
  const { input, t, saved } = ctx;
  let page: Page = "home";
  const move = (step: number) => {
    const choices = Array.from(
      box.querySelectorAll<HTMLButtonElement>("button:enabled"),
    );
    const at = choices.indexOf(document.activeElement as HTMLButtonElement);
    choices[(at + step + choices.length) % choices.length].focus();
  };
  function back() {
    if (page !== "home") show("home");
    else commands.go();
  }
  box.oncancel = (e) => {
    e.preventDefault();
    back();
  };
  box.onkeydown = (e) => {
    const delta: Record<string, number> = {
      ArrowDown: 1,
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    };
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      back();
    } else if (delta[e.key]) {
      e.preventDefault();
      move(delta[e.key]);
    }
  };
  function show(next: Page = "home") {
    const p = commands.play();
    input.reset();
    page = next;
    box.replaceChildren();
    const title = document.createElement("h2"),
      copy = document.createElement("p");
    title.id = "dm-heading";
    box.append(title, copy);
    const button = (
      id: string,
      label: string,
      click: () => void,
      host: HTMLElement = box,
    ) => {
      const b = document.createElement("button");
      b.id = "dm-" + id;
      b.textContent = label;
      b.onclick = click;
      host.append(b);
      return b;
    };
    if (page === "home") {
      title.textContent = ctx.variant ? t("Challenge", "Reto") : "Dark Matter";
      copy.textContent =
        (p.level
          ? t("Sector ", "Sector ") + p.level + " · " + p.name
          : goal || t("Endless", "Infinito")) +
        "  /  " +
        p.score +
        " " +
        t("pts", "pts");
      button(
        "continue",
        p.active
          ? t("Continue", "Continuar")
          : t("Back to core", "Volver al núcleo"),
        commands.go,
      );
      if (!ctx.variant) {
        const count = tracks.reduce(
          (n, _, i) => n + total(saved["dmStars" + (i + 1)]),
          0,
        );
        button(
          "route",
          t("Sector map", "Mapa de sectores") +
            " · " +
            count +
            "/" +
            tracks.length * 3 +
            " ★",
          () => show("route"),
        );
        if (p.level)
          button("endless", t("Endless", "Infinito"), () => commands.select(0));
      }
      if (ctx.rate) button("rate", rateLabel(t), ctx.rate);
      button("help", t("How to play", "Cómo jugar"), () => show("guide"));
      if (ctx.variant || p.active)
        button(
          "reset",
          ctx.variant
            ? t("Leave challenge", "Salir del reto")
            : t("Restart", "Reiniciar"),
          () => show("confirm"),
        );
      if (!ctx.variant)
        button("exit", t("Back to Arcade", "Volver al catálogo"), () =>
          ctx.quit?.(),
        );
    } else if (page === "route") {
      title.textContent = t("Sector map", "Mapa de sectores");
      copy.textContent = t(
        "Earn a star for finishing, one for a clean run and one for meeting the perfect target.",
        "Gana una estrella por terminar, otra sin fallos y otra por alcanzar la meta de perfectos.",
      );
      const grid = document.createElement("div");
      grid.className = "dm-map";
      box.append(grid);
      tracks.forEach((s, i) => {
        const level = i + 1,
          locked = level > unlocked(saved);
        const b = button(
          "sector-" + level,
          String(level),
          () => commands.select(level),
          grid,
        );
        b.disabled = locked;
        const stars = total(saved["dmStars" + level]);
        const row = document.createElement("small");
        row.textContent = locked
          ? "—"
          : "★".repeat(stars) + "☆".repeat(3 - stars);
        b.append(row);
        b.setAttribute(
          "aria-label",
          level + " · " + t(...s.name) + " · " + stars + "/3",
        );
        if (level === p.level) b.setAttribute("aria-current", "true");
      });
      button("back", t("Back", "Volver"), back);
    } else if (page === "guide") {
      title.textContent = t("How to play", "Cómo jugar");
      copy.textContent = t(
        "Match the first shape in the queue before it reaches the core. Tap once to switch. If it matches, wait. Switch inside the dotted ring for a perfect. Three perfects repair a heart or add a shield. Pink arrows flip the core after a match.",
        "Iguala la primera figura de la fila antes de que llegue al núcleo. Toca una vez para cambiar. Si coincide, espera. Cambia dentro del aro punteado para un perfecto. Tres perfectos reparan un corazón o dan un escudo. Las flechas rosas invierten el núcleo tras acertar.",
      );
      button("teach", t("Play with tips", "Jugar con pistas"), commands.help);
      button("back", t("Back", "Volver"), back);
    } else {
      title.textContent = ctx.variant
        ? t("Leave challenge?", "¿Salir del reto?")
        : t("Restart?", "¿Reiniciar?");
      copy.textContent = t(
        "Only this attempt will end. Records and stars are kept.",
        "Solo terminará este intento. Conservarás tus récords y estrellas.",
      );
      button("cancel", t("Cancel", "Cancelar"), back);
      button(
        "confirm",
        ctx.variant ? t("Leave", "Salir") : t("Restart", "Reiniciar"),
        () => (ctx.variant ? commands.leave() : commands.select(p.level, true)),
      );
    }
    if (!box.open) box.showModal();
    box.scrollTop = 0;
    const focus =
      page === "route"
        ? box.querySelector<HTMLButtonElement>(
            "#dm-sector-" + (p.level || unlocked(saved)),
          )
        : null;
    (focus ?? box.querySelector("button"))!.focus();
  }
  return {
    show,
    back,
    poll() {
      if (input.tap("down") || input.tap("right")) move(1);
      if (input.tap("up") || input.tap("left")) move(-1);
      if (input.tap("boost"))
        box.querySelector<HTMLButtonElement>("button:focus")?.click();
    },
  };
}
