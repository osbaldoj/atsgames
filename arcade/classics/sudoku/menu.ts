import { rateButton } from "../../kit/rate";
import type { GameContext } from "../../kit/core";
import { course, levels } from "./logic";

export function menu(
  ctx: GameContext,
  root: HTMLElement,
  n: number,
  onSelect: (slot: number, fresh: boolean) => void,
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
  const close = () => {
    sheet.hidden = true;
    root.inert = false;
    if (prior?.isConnected) prior.focus({ preventScroll: true });
  };
  function render(
    title: string,
    body: string,
    actions: Record<string, () => void>,
  ) {
    if (sheet.hidden) prior = document.activeElement as HTMLElement;
    root.inert = true;
    sheet.hidden = false;
    sheet.innerHTML =
      '<section><h2 id="sdk-heading">' + title + "</h2>" + body + "</section>";
    for (const [id, fn] of Object.entries(actions))
      sheet.querySelector<HTMLButtonElement>("#" + id)!.onclick = fn;
    sheet.scrollTop = 0;
    sheet.querySelector("button")!.focus({ preventScroll: true });
  }
  const action = (id: string, name: string) =>
    '<button id="' + id + '">' + name + "</button>";
  function rules() {
    render(
      t("How to play", "Cómo jugar"),
      "<p>" +
        t(
          "Use each digit once per row, column and box.",
          "Usa cada cifra una vez por fila, columna y bloque.",
        ) +
        "</p><p>" +
        t(
          "Pencil (N) lets you write several small digits, like 1 and 4. Tap one again to remove it. Tap Number, then your answer.",
          "Con Lápiz (N), anota el 1 y el 4 en pequeño. Repite una cifra para quitarla. Cuando decidas, toca Cifra y escribe tu respuesta.",
        ) +
        "</p><p>" +
        t(
          "Check (V) shows repeats without giving the answer. Logic (L) explains a step. Hint (H) fills a cell or corrects an error. Both aids cost the star.",
          "Revisar (V) señala repeticiones sin revelar la solución. Lógica (L) explica un paso. Pista (H) llena una casilla o corrige un error. Ambas ayudas cuestan la estrella.",
        ) +
        "</p>" +
        action("sdk-back", t("Back", "Volver")),
      { "sdk-back": close },
    );
  }
  function open(slot: number, progress: boolean) {
    const go = (target: number, fresh = false) => {
      close();
      onSelect(target, fresh);
    };
    const confirm = () =>
      render(
        t("New puzzle?", "¿Nuevo tablero?"),
        "<p>" +
          t(
            "This replaces your free game only.",
            "Se perderá solo tu partida libre.",
          ) +
          "</p>" +
          action("sdk-cancel", t("Cancel", "Cancelar")) +
          action("sdk-new", t("New puzzle", "Nuevo tablero")),
        {
          "sdk-cancel": () => open(slot, progress),
          "sdk-new": () => go(0, true),
        },
      );
    const stars = course.filter((_, i) => saved["star" + (i + 1)]).length;
    let body = action(
      "sdk-continue",
      t("Continue", "Continuar") +
        " · " +
        (variant === "daily"
          ? "ATS Daily"
          : variant
            ? t("Duel", "Duelo")
            : slot
              ? t("Stage ", "Reto ") + slot
              : t("Free play", "Libre")),
    );
    body += rateButton(t);
    const actions: Record<string, () => void> = { "sdk-continue": close };
    if (variant) {
      body += action(
        "sdk-leave",
        t("Go to regular games", "Ir a partidas normales"),
      );
      actions["sdk-leave"] = () => onSelect(0, false);
    } else {
      body +=
        '<div class="sdk-options">' +
        (slot
          ? action("sdk-free", t("Free play", "Partida libre"))
          : action("sdk-new", t("New puzzle", "Nuevo tablero"))) +
        (n === 9 ? action("sdk-daily", "ATS Daily") : "") +
        "</div>";
      if (slot) actions["sdk-free"] = () => go(0);
      else actions["sdk-new"] = () => (progress ? confirm() : go(0, true));
      if (n === 9)
        actions["sdk-daily"] = () => {
          const url = new URL(location.href);
          url.searchParams.set(
            "daily",
            String(Math.floor(Date.now() / 86400000)),
          );
          url.hash = "";
          location.assign(url);
        };
      body +=
        "<h3>" +
        t("Practice", "Práctica") +
        " · ★ " +
        stars +
        "/" +
        course.length +
        "</h3>";
      for (const [level, label] of levels.entries()) {
        body += '<div class="sdk-stage"><span>' + t(...label) + "</span>";
        course.forEach((entry, i) => {
          if (entry.level !== level) return;
          const number = i + 1,
            mark = saved["star" + number]
              ? "★"
              : saved["clear" + number]
                ? "✓"
                : "";
          body +=
            '<button data-stage="' +
            number +
            '" aria-pressed="' +
            (slot === number) +
            '">' +
            number +
            "<b>" +
            mark +
            "</b></button>";
        });
        body += "</div>";
      }
      body +=
        "<small>" +
        t("★ Solve without Logic or Hint", "★ Resuelve sin Lógica ni Pista") +
        "</small>";
    }
    render(
      t("Main menu", "Menú principal") + " · " + n + "×" + n,
      body,
      actions,
    );
    sheet
      .querySelectorAll<HTMLButtonElement>("[data-stage]")
      .forEach((b) => (b.onclick = () => go(Number(b.dataset.stage))));
  }
  return { rules, open, close, sheet };
}
