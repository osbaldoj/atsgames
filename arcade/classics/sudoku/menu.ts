import { rateButton } from "../../kit/rate";
import type { GameContext } from "../../kit/core";
import { course, levels, type Puzzle } from "./logic";

type Action = () => void;
const button = (id: string, label: string) =>
  '<button id="' + id + '">' + label + "</button>";

export function menu(
  ctx: GameContext,
  root: HTMLElement,
  n: number,
  onSelect: (slot: number, level?: number) => void,
) {
  const { t, saved, variant } = ctx;
  const sheet = document.createElement("div");
  sheet.className = "sdk-sheet";
  sheet.hidden = true;
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-labelledby", "sdk-heading");
  root.after(sheet);
  let prior: HTMLElement | null = null;
  const dismiss = () => {
    sheet.hidden = true;
    sheet.replaceChildren();
    root.inert = false;
    if (prior?.isConnected) prior.focus({ preventScroll: true });
  };
  let back: Action = dismiss;
  const backButton = button("sdk-back", t("Back", "Volver"));
  function render(
    title: string,
    body: string,
    actions: Record<string, Action>,
    returnTo: Action,
  ) {
    if (sheet.hidden) prior = document.activeElement as HTMLElement;
    back = returnTo;
    root.inert = true;
    sheet.hidden = false;
    sheet.innerHTML =
      '<section><header><span class="sdk-mark" aria-hidden="true"></span><h2 id="sdk-heading"></h2><small>' +
      n +
      " × " +
      n +
      "</small></header>" +
      body +
      "</section>";
    sheet.querySelector("h2")!.textContent = title;
    for (const [id, fn] of Object.entries(actions)) {
      const el = sheet.querySelector<HTMLButtonElement>("#" + id);
      if (el) el.onclick = fn;
    }
    sheet.scrollTop = 0;
    sheet.querySelector("button")!.focus({ preventScroll: true });
  }
  function rules(returnTo: Action = dismiss) {
    let step = 0;
    const example = [
      [t("Try Pencil. Add 1 as a note.", "Prueba el Lápiz. Anota el 1."), "1"],
      [t("Add 4 to the same cell.", "Añade el 4 en la misma casilla."), "4"],
      [
        t("Switch to Number to commit.", "Cambia a Cifra para decidir."),
        t("Number", "Cifra"),
      ],
      [
        t(
          "Enter 4 to replace both notes.",
          "Escribe el 4 para sustituir las notas.",
        ),
        "4",
      ],
      [
        t(
          "Exactly. The cell stays selected.",
          "¡Listo! La casilla sigue seleccionada.",
        ),
        t("Again", "Repetir"),
      ],
    ];
    render(
      t("How to play", "Cómo jugar"),
      "<p>" +
        t("Use 1–", "Usa del 1 al ") +
        n +
        t(
          " once in each row, column and box. Tap a cell, then a digit.",
          " una vez por fila, columna y bloque. Toca una casilla y luego una cifra.",
        ) +
        "</p>" +
        '<div class="sdk-example"><output></output><span aria-live="polite"></span>' +
        button("sdk-try", "") +
        "</div>" +
        "<p>" +
        t(
          "Pencil (N) toggles notes. Enter a digit again to remove that note. Check (V) shows repeats only.",
          "Activa el Lápiz con N. Repite una cifra para quitar su nota. Revisar (V) solo marca repeticiones.",
        ) +
        "</p><p>" +
        t(
          "Logic (L) explains a step. Hint (H) fills or corrects one cell. Using either costs the star.",
          "Lógica (L) explica un paso. Pista (H) rellena o corrige una casilla. Ambas ayudas cuestan la estrella.",
        ) +
        "</p>" +
        backButton,
      { "sdk-back": returnTo },
      returnTo,
    );
    const next = sheet.querySelector<HTMLButtonElement>("#sdk-try")!;
    function update() {
      sheet.querySelector(".sdk-example span")!.textContent = example[step][0];
      sheet.querySelector("output")!.innerHTML =
        step === 4
          ? "4"
          : step
            ? "<small>1<br>" + (step >= 2 ? "4" : "") + "</small>"
            : "";
      next.textContent = example[step][1];
    }
    next.onclick = () => {
      step = (step + 1) % example.length;
      update();
    };
    update();
  }

  function open(slot: number, state?: Puzzle) {
    const go = (target: number, level?: number) => {
      dismiss();
      onSelect(target, level);
    };
    const main = () => open(slot, state);
    const quit = () => ctx.quit?.();
    const title = ctx.listing!.title.split(" · ")[0];
    const stars = course.filter((_, i) => saved["star" + (i + 1)]).length;
    const practice = () => {
      let body =
        "<p>★ " +
        stars +
        " / " +
        course.length +
        " · " +
        t("Solve without Logic or Hint", "Resuelve sin Lógica ni Pista") +
        "</p>";
      for (const [level, label] of levels.entries()) {
        body += '<div class="sdk-stage"><span>' + t(...label) + "</span>";
        course.forEach((entry, i) => {
          if (entry.level !== level) return;
          const k = i + 1,
            mark = saved["star" + k] ? "★" : saved["clear" + k] ? "✓" : "";
          body +=
            '<button data-stage="' +
            k +
            '" aria-pressed="' +
            (slot === k) +
            '">' +
            k +
            "<b>" +
            mark +
            "</b></button>";
        });
        body += "</div>";
      }
      render(
        t("Practice", "Práctica"),
        body + backButton,
        { "sdk-back": main },
        main,
      );
      sheet
        .querySelectorAll<HTMLButtonElement>("[data-stage]")
        .forEach((b) => (b.onclick = () => go(Number(b.dataset.stage))));
    };
    const choose = (level: number) => {
      if (!state?.steps || slot) return go(0, level);
      render(
        t("Replace game?", "¿Cambiar partida?"),
        "<p>" +
          t(
            "Starting a new game will erase your current free game.",
            "Si empiezas otra partida, perderás tu progreso en la partida libre.",
          ) +
          "</p>" +
          button("sdk-cancel", t("Keep playing", "Seguir jugando")) +
          button(
            "sdk-replace",
            t("Start", "Empezar") + " · " + t(...levels[level]),
          ),
        { "sdk-cancel": dismiss, "sdk-replace": () => go(0, level) },
        picker,
      );
    };
    const choices =
      "<p>" +
      t(
        "Choose a difficulty for a new puzzle.",
        "Elige la dificultad de tu nueva partida.",
      ) +
      '</p><div class="sdk-options">' +
      levels
        .map((v, i) =>
          button(
            "sdk-level-" + i,
            '<span class="sdk-rank" aria-hidden="true">' +
              levels
                .map(
                  (_, j) => '<i class="' + (j <= i ? "filled" : "") + '"></i>',
                )
                .join("") +
              "</span>" +
              t(...v),
          ),
        )
        .join("") +
      "</div>";
    const pickActions = Object.fromEntries(
      levels.map((_, i) => ["sdk-level-" + i, () => choose(i)]),
    );
    function picker() {
      render(
        t("New game", "Nueva partida"),
        choices + backButton,
        { ...pickActions, "sdk-back": main },
        main,
      );
    }
    let body = "";
    if (state) {
      const name =
        variant === "daily"
          ? "ATS Daily"
          : variant
            ? t("Duel", "Duelo")
            : slot
              ? t("Stage ", "Reto ") + slot
              : t("Free play", "Partida libre");
      const left = state.b.filter((v) => !v).length;
      body = button(
        "sdk-continue",
        "<strong>" +
          t("Continue", "Continuar") +
          " ›</strong><span>" +
          name +
          " · " +
          t(...levels[state.level]) +
          " · " +
          left +
          t(" left", " pendientes") +
          "</span>",
      );
    }
    if (variant)
      body += button("sdk-leave", t("Regular games", "Partidas normales"));
    else {
      body += state
        ? slot
          ? button("sdk-free", t("Free play", "Partida libre"))
          : button("sdk-new", t("New game", "Nueva partida"))
        : choices;
      body +=
        '<div class="sdk-options">' +
        button(
          "sdk-practice",
          t("Practice", "Práctica") + " · ★ " + stars + "/" + course.length,
        ) +
        (n === 9 ? button("sdk-daily", "ATS Daily") : "") +
        "</div>";
    }
    body +=
      "<footer>" +
      button("sdk-guide", t("How to play", "Cómo jugar")) +
      rateButton(t) +
      button("sdk-quit", t("Exit", "Salir")) +
      "</footer>";
    render(
      title,
      body,
      {
        ...pickActions,
        "sdk-continue": dismiss,
        "sdk-leave": () => go(0),
        "sdk-new": picker,
        "sdk-free": () => go(0),
        "sdk-practice": practice,
        "sdk-guide": () => rules(main),
        "sdk-quit": quit,
        "sdk-daily": () => {
          const url = new URL(location.href);
          url.searchParams.set(
            "daily",
            String(Math.floor(Date.now() / 86400000)),
          );
          url.hash = "";
          location.assign(url);
        },
      },
      state ? dismiss : quit,
    );
  }
  return { rules, open, close: () => back(), sheet };
}
