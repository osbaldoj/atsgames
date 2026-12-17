import { rateLabel } from "../kit/rate";
import type { GameContext } from "../kit/core";
import type { Play } from "./run";
import { rivals } from "./courts";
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
    title.id = "np-heading";
    box.append(title, copy);
    const button = (
      id: string,
      label: string,
      click: () => void,
      host: HTMLElement = box,
    ) => {
      const b = document.createElement("button");
      b.id = "np-" + id;
      b.textContent = label;
      b.onclick = click;
      host.append(b);
      return b;
    };
    if (page === "home") {
      title.textContent = ctx.variant ? t("Challenge", "Reto") : "Neon Paddle";
      copy.textContent =
        (p.level ? p.rival.name : goal || t("Classic", "Clásico")) +
        "  ·  " +
        p.wins +
        " – " +
        p.ai;
      button(
        "continue",
        p.started
          ? t("Continue", "Continuar")
          : t("Back to court", "Volver a la pista"),
        commands.go,
      );
      if (!ctx.variant) {
        const count = rivals.reduce(
          (n, _, i) => n + total(saved["npStars" + (i + 1)]),
          0,
        );
        button(
          "route",
          t("Circuit", "Circuito") +
            " · " +
            count +
            "/" +
            rivals.length * 3 +
            " ★",
          () => show("route"),
        );
        if (p.level)
          button("classic", t("Classic", "Clásico"), () => commands.select(0));
      }
      if (ctx.rate) button("rate", rateLabel(t), ctx.rate);
      button("help", t("How to play", "Cómo jugar"), () => show("guide"));
      if (ctx.variant || p.started)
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
      title.textContent = t("Circuit", "Circuito");
      copy.textContent = t(
        "First to five. Earn stars for winning, scoring a smash and keeping the rival at or below the limit.",
        "Gana con cinco puntos. Una estrella por ganar, otra por marcar de remate y otra si el rival no supera su límite.",
      );
      const grid = document.createElement("div");
      grid.className = "np-map";
      box.append(grid);
      rivals.forEach((s, i) => {
        const level = i + 1,
          locked = level > unlocked(saved);
        const b = button(
          "court-" + level,
          s.name,
          () => commands.select(level),
          grid,
        );
        b.disabled = locked;
        const stars = total(saved["npStars" + level]);
        const row = document.createElement("small");
        row.textContent = locked
          ? "—"
          : "★".repeat(stars) + "☆".repeat(3 - stars);
        b.append(row);
        if (!locked) {
          const target = document.createElement("small");
          target.textContent = t("Rival ≤ ", "Rival ≤ ") + s.limit;
          b.append(target);
        }
        b.setAttribute(
          "aria-label",
          level +
            " · " +
            s.name +
            " · " +
            stars +
            "/3 · " +
            t("Limit ", "Límite ") +
            s.limit,
        );
        if (level === p.level) b.setAttribute("aria-current", "true");
      });
      button("back", t("Back", "Volver"), back);
    } else if (page === "guide") {
      title.textContent = t("How to play", "Cómo jugar");
      copy.textContent = t(
        "Drag or use ← → to move. Slide before serving to aim. Use the paddle tips for sharp returns. Each return charges Smash. When the ball comes back, tap Smash or press Space or gamepad A just before contact. Score with it for a bonus.",
        "Arrastra o usa ← → para moverte. Apunta antes de sacar. Devuelve con los extremos para abrir el ángulo. Cada devolución carga el remate. Cuando vuelva la pelota, pulsa Remate, Espacio o A del mando justo antes de golpearla. Marca así para ganar un extra.",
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
            "#np-court-" + (p.level || unlocked(saved)),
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
