import { day } from "./progress";
import type { GameContext } from "../kit/core";
import {
  chapterSize,
  chapter,
  stages,
  shuffle,
  daily,
  Play,
  duration,
} from "./maze";
export const stars = (n: number) => "★".repeat(n) + "☆".repeat(3 - n);
export function navigation(
  ctx: GameContext,
  dialog: HTMLDialogElement,
  current: () => Play,
  choose: (n: number) => void,
  leave: () => void,
) {
  const { t, saved } = ctx;
  const worlds = [
    t("Moss Grove", "Bosque de musgo"),
    t("Moon Tide", "Marea lunar"),
    t("Ember Keep", "Fortaleza de fuego"),
  ];
  const name = (run: Play) =>
    ctx.variant
      ? t("Challenge", "Desafío")
      : run.level === 0
        ? t("Classic", "Clásico")
        : run.level === daily
          ? t("Daily", "Reto diario")
          : run.level === shuffle
            ? t("Free play", "Libre")
            : t("Level ", "Nivel ") + run.level;
  const world = (run: Play) => worlds[chapter(run.level, run.seed)];
  const button = (id: string, label: string, cls = "") =>
    '<button id="mc-' + id + '" class="' + cls + '">' + label + "</button>";
  const buttons = () => Array.from(dialog.querySelectorAll("button"));
  function close() {
    dialog.close();
    leave();
  }
  let page = "home",
    tab = 0;
  function show(
    target = "home",
    index = chapter(current().level, current().seed),
  ) {
    page = target;
    tab = index;
    const run = current();
    const home = button("return", "‹ " + t("Main menu", "Menú principal"));
    const count = Array.from(
      { length: stages },
      (_, i) => saved["mazeStars" + (i + 1)] || 0,
    ).reduce((a, b) => a + b, 0);
    const levels = Array.from({ length: chapterSize }, (_, i) => {
      const n = chapterSize * tab + i + 1;
      const best = saved["mazeBest" + n];
      return button(
        "go-" + n,
        n +
          "<small>" +
          stars(saved["mazeStars" + n] || 0) +
          "</small>" +
          (best
            ? "<small>" + best + " " + t("steps", "pasos") + "</small>"
            : ""),
        run.level === n ? "selected" : "",
      );
    }).join("");
    const guide = [
      t(
        "You are the white fox. Collect every gold crystal. The bats only act after you move.",
        "Eres el zorro blanco. Recoge todos los cristales dorados. Los murciélagos solo actúan después de tu paso.",
      ),
      t(
        "Tap toward a tile, swipe or use arrows / WASD. Hold a swipe to keep walking until a crystal, a gate or danger.",
        "Toca en la dirección deseada, desliza o usa flechas / WASD. Mantén el gesto para avanzar hasta un cristal, portal o peligro.",
      ),
      t(
        "! moves · Ⅱ rests · × means capture. Blue rings teleport only you.",
        "! avanza · Ⅱ descansa · × indica captura. Solo tú puedes cruzar los portales azules.",
      ),
      t(
        "Pulse (Space / A) freezes bats for " +
          duration +
          " moves. Touching them still costs the round.",
        "Pulso (espacio / A del mando) congela a los murciélagos por " +
          duration +
          " pasos. Si los tocas, pierdes.",
      ),
      t(
        "Earn a star for finishing, one for matching or beating the step target and one for saving your pulse.",
        "Gana una estrella por terminar, otra por igualar o mejorar la meta de pasos y otra por guardar el pulso.",
      ),
    ];
    dialog.innerHTML =
      '<div class="mc-label">MAZE CHASER</div>' +
      (page === "help"
        ? "<h2>" +
          t("How to play", "Cómo jugar") +
          "</h2>" +
          guide.map((line) => "<p>" + line + "</p>").join("") +
          home
        : page === "levels"
          ? "<h2>" +
            worlds[tab] +
            '</h2><div class="mc-tabs">' +
            worlds
              .map((_, i) =>
                button(
                  "tab-" + i,
                  t("Zone ", "Zona ") + (i + 1),
                  tab === i ? "selected" : "",
                ),
              )
              .join("") +
            '</div><div class="mc-levels">' +
            levels +
            "</div><p>" +
            t(
              "Stars for finishing, hitting the target and saving your pulse.",
              "Estrellas por terminar, cumplir la meta y guardar el pulso.",
            ) +
            "</p>" +
            home
          : "<h2>" +
            name(run) +
            " · " +
            world(run) +
            "</h2>" +
            button(
              "continue",
              t("Continue", "Continuar") +
                " · " +
                run.pos.turns +
                " " +
                t("steps", "pasos"),
              "primary",
            ) +
            (ctx.variant
              ? button("normal", t("Leave challenge", "Salir del desafío"))
              : button(
                  "levels",
                  t("Choose level", "Elegir nivel") +
                    " · ★ " +
                    count +
                    "/" +
                    stages * 3,
                ) +
                '<div class="mc-tabs">' +
                button("go-0", t("Classic", "Clásico")) +
                button(
                  "go-" + daily,
                  t("Daily", "Diario") + (saved.mazeDay === day() ? " ✓" : ""),
                ) +
                button("go-" + shuffle, t("Free", "Libre")) +
                "</div>" +
                (run.level === shuffle
                  ? button("roll", t("New free map", "Nuevo mapa libre"))
                  : "")) +
            button("help", t("How to play", "Cómo jugar")) +
            button("exit", t("Back to catalog", "Volver al catálogo")));
    if (!dialog.open) dialog.showModal();
    (
      dialog.querySelector<HTMLButtonElement>(".selected") || buttons()[0]
    ).focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }
  function back() {
    if (page === "home") close();
    else show();
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    back();
  };
  dialog.onclick = (e) => {
    const id = (e.target as HTMLElement).closest("button")?.id.slice(3);
    if (!id) return;
    if (id === "continue") close();
    else if (id === "normal") {
      dialog.close();
      ctx.openGameMenu?.();
    } else if (id === "exit") {
      dialog.close();
      ctx.quit?.();
    } else if (id === "roll") {
      if (current().pos.turns || current().spent) {
        const roll = dialog.querySelector<HTMLButtonElement>("#mc-roll")!;
        if (!roll.dataset.sure) {
          roll.dataset.sure = "1";
          roll.textContent = t(
            "Replace current map?",
            "¿Reemplazar mapa actual?",
          );
          return;
        }
      }
      ctx.save({ mazeSeed: crypto.getRandomValues(new Uint32Array(1))[0] });
      choose(shuffle);
      close();
    } else if (id.startsWith("go-")) {
      const n = +id.slice(3);
      if (n !== current().level || (n === daily && current().seed !== day()))
        choose(n);
      close();
    } else if (id.startsWith("tab-")) show("levels", +id.slice(4));
    else show(id);
  };
  function navigate(d: number) {
    const list = buttons(),
      i = list.indexOf(document.activeElement as HTMLButtonElement);
    const grid = list[i]?.closest(".mc-levels");
    const step = grid && d % 2 ? 4 : 1;
    const next = i + (d === 0 || d === 1 ? step : -step);
    list[next < 0 ? list.length - 1 : next >= list.length ? 0 : next].focus();
  }
  dialog.onkeydown = (e) => {
    if (!dialog.open) return;
    const d = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].indexOf(
      e.key,
    );
    if (d >= 0) {
      e.preventDefault();
      navigate(d);
    }
  };
  return { show, back, navigate, name, world };
}
