import { rateLabel } from "../kit/rate";
import type { GameContext } from "../kit/core";
import type { Play } from "./run";
import { zones } from "./space";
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
    title.id = "sg-heading";
    box.append(title, copy);
    const button = (
      id: string,
      label: string,
      click: () => void,
      host: HTMLElement = box,
    ) => {
      const b = document.createElement("button");
      b.id = "sg-" + id;
      b.textContent = label;
      b.onclick = click;
      host.append(b);
      return b;
    };
    if (page === "home") {
      title.textContent = ctx.variant ? t("Challenge", "Reto") : "Singularity";
      copy.textContent =
        (p.level ? p.zone.name : goal || t("Survival", "Supervivencia")) +
        "  ·  " +
        p.remaining +
        " s · ☀ " +
        p.suns +
        (p.level ? "/" + p.zone.suns : "");
      button(
        "continue",
        p.started
          ? t("Continue", "Continuar")
          : t("Back to space", "Volver al espacio"),
        commands.go,
      );
      if (!ctx.variant) {
        const count = zones.reduce(
          (n, _, i) => n + total(saved["sgStars" + (i + 1)]),
          0,
        );
        button(
          "route",
          t("Expeditions", "Expediciones") +
            " · " +
            count +
            "/" +
            zones.length * 3 +
            " ★",
          () => show("route"),
        );
        if (p.level)
          button("classic", t("Survival", "Supervivencia"), () =>
            commands.select(0),
          );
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
      title.textContent = t("Expeditions", "Expediciones");
      copy.textContent = t(
        "Collect the suns in time. Bonus stars for a clean run and the combo shown.",
        "Atrapa los soles a tiempo. Estrellas extra por no recibir daño y alcanzar el combo indicado.",
      );
      const grid = document.createElement("div");
      grid.className = "sg-map";
      box.append(grid);
      zones.forEach((s, i) => {
        const level = i + 1,
          locked = level > unlocked(saved);
        const b = button(
          "zone-" + level,
          s.name,
          () => commands.select(level),
          grid,
        );
        b.disabled = locked;
        const stars = total(saved["sgStars" + level]);
        const row = document.createElement("small");
        row.textContent = locked
          ? "—"
          : "★".repeat(stars) + "☆".repeat(3 - stars);
        b.append(row);
        if (!locked) {
          const target = document.createElement("small");
          target.textContent = "☀ " + s.suns + " · ×" + s.combo;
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
            s.suns +
            t(" suns, combo ", " soles, combo ") +
            s.combo,
        );
        if (level === p.level) b.setAttribute("aria-current", "true");
      });
      button("back", t("Back", "Volver"), back);
    } else if (page === "guide") {
      title.textContent = t("How to play", "Cómo jugar");
      copy.textContent = t(
        "Drag or use arrows to eat small worlds. Avoid ! and leave red circles before they flash. Pulse (Space or gamepad A) pulls food in and shields you for a second. Eat to reveal golden suns. Stay on each until captured. Every third sun heals a heart.",
        "Arrastra o usa las flechas para comer planetas. Evita los ! y sal de los círculos rojos antes del destello. Pulso (Espacio o A del mando) atrae comida y te protege un segundo. Come para revelar soles. Quédate encima para capturarlos. Cada tercer sol recupera un corazón.",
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
            "#sg-zone-" + (p.level || unlocked(saved)),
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
