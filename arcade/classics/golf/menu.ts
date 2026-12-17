import { rateButton } from "../../kit/rate";
import type { GameContext } from "../../kit/core";
import {
  classic,
  course,
  daily,
  greens,
  label,
  remaining,
  rules,
} from "./model";
import { bestKey, restore, keyFor, type Run } from "./session";
export function navigation(
  ctx: GameContext,
  root: HTMLElement,
  change: (slot: number, fresh?: boolean) => void,
  teach: () => void,
) {
  const { t, saved } = ctx,
    menu = document.createElement("dialog");
  menu.className = "g-pop board-pop";
  root.append(menu);
  let run: Run,
    origin: HTMLElement | null,
    fromMenu = false,
    confirming = false;
  const button = (id: string, title: string, cls = "") =>
    '<button id="g-' + id + '" class="' + cls + '">' + title + "</button>";
  function render(title: string, html: string, focus: string) {
    menu.setAttribute("aria-label", title);
    menu.innerHTML =
      "<header><h2>" +
      title +
      '</h2><button id="g-close" data-action="close" aria-label="' +
      t("Close", "Cerrar") +
      '">×</button></header>' +
      html;
    if (!menu.open) menu.showModal();
    menu.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
    menu.scrollTop = 0;
  }
  function home() {
    fromMenu = confirming = false;
    const sum = course.reduce((n, h) => n + (saved[bestKey(h.slot)] || 0), 0);
    const slot = run.deal.slot;
    let html = button(
      "continue",
      "<span>" +
        t("Continue", "Continuar") +
        " · " +
        label(slot, t) +
        "</span><small>" +
        remaining(run.table) +
        t(" cards", " cartas") +
        " ↗</small>",
      "g-main",
    );
    html += rateButton(t);
    if (!ctx.variant) {
      html +=
        '<div class="g-modes">' +
        button("classic", t("Classic", "Clásico")) +
        button("daily", t("Daily deal", "Reto diario")) +
        "</div>";
      html +=
        '<div class="g-sub">' +
        t("Course", "Recorrido") +
        " <b>★ " +
        sum +
        " / " +
        course.length * 3 +
        "</b></div>";
      greens.forEach(({ name }, index) => {
        html +=
          "<section><h3>" + t(name[0], name[1]) + '</h3><div class="g-holes">';
        for (const h of course.filter((h) => h.green === index)) {
          const n = h.slot,
            score = saved[bestKey(n)] || 0,
            started = !!restore(keyFor(n))?.log?.length;
          html +=
            '<button data-hole="' +
            n +
            '" ' +
            (n === slot ? 'aria-current="true"' : "") +
            ' aria-label="' +
            label(n, t) +
            " · " +
            score +
            t(" stars", " estrellas") +
            '">' +
            (started ? "• " : "") +
            n +
            "<small>" +
            "★".repeat(score) +
            "☆".repeat(3 - score) +
            "</small></button>";
        }
        html += "</div></section>";
      });
      if (slot === classic)
        html += button("new", t("New deal", "Nuevo reparto"), "g-wide");
    }
    html += button("help", t("How to play", "Cómo jugar"), "g-wide");
    render(t("Golf Solitaire", "Solitario Golf"), html, "#g-continue");
  }
  function help() {
    render(
      t("How to play", "Cómo jugar"),
      '<div class="rule-sheet"><div class="g-example">5♣ ← <b>6♥</b> → 7♠</div><p>' +
        t(...rules.help) +
        "</p><p>" +
        t(
          "Draw from the deck when stuck. Drawing ends your streak. Finish plays a winning chain.",
          "Roba del mazo cuando te atasques. Robar corta tu racha. Terminar juega una cadena ganadora.",
        ) +
        "</p><p>" +
        t(
          "On the course, earn a star for clearing the table, one for staying at or under par (draws), and one for the streak target.",
          "En el recorrido, gana una estrella por vaciar la mesa, otra por no superar el par de robos y otra por alcanzar la racha indicada.",
        ) +
        "</p><p>" +
        t(
          "The daily deal changes at midnight UTC. Classic uses a random deck and can be impossible.",
          "El reto diario cambia a medianoche UTC. El clásico usa una baraja al azar y puede no tener solución.",
        ) +
        "</p>" +
        (ctx.input.method === "touch"
          ? ""
          : "<p>" +
            t(
              "1–7 columns · 8 draw · Z undo · Y redo",
              "1–7 columnas · 8 robar · Z deshacer · Y rehacer",
            ) +
            "</p>") +
        "</div>" +
        button("teach", t("Guide me here", "Guiarme en esta mesa"), "g-main") +
        button("back", t("Back", "Volver"), "g-wide"),
      "#g-teach",
    );
  }
  function close() {
    menu.close();
    origin?.focus({ preventScroll: true });
  }
  function back() {
    if (!menu.open) return false;
    if (confirming || fromMenu) home();
    else close();
    return true;
  }
  menu.oncancel = (e) => {
    e.preventDefault();
    back();
  };
  menu.onclick = (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (!b) return;
    const id = b.id;
    if (id === "g-help") {
      fromMenu = true;
      help();
      return;
    }
    if (id === "g-back") {
      back();
      return;
    }
    if (id === "g-continue" || id === "g-close") {
      close();
      return;
    }
    if (id === "g-teach") {
      close();
      teach();
      return;
    }
    if (id === "g-new" && run.table.steps) {
      confirming = true;
      render(
        t("Replace this deal?", "¿Cambiar de reparto?"),
        "<p>" +
          t(
            "You will lose the current classic hand.",
            "Se perderá la mano clásica actual.",
          ) +
          "</p>" +
          button(
            "confirm",
            t("Deal new cards", "Repartir de nuevo"),
            "g-main",
          ) +
          button("back", t("Cancel", "Cancelar"), "g-wide"),
        "#g-back",
      );
      return;
    }
    close();
    const fresh = id === "g-new" || id === "g-confirm";
    const slot = b.dataset.hole
      ? Number(b.dataset.hole)
      : id === "g-daily"
        ? daily
        : classic;
    if (slot !== run.deal.slot || fresh) change(slot, fresh);
  };
  return {
    menu,
    back,
    open(current: Run, guide = false) {
      origin = document.activeElement as HTMLElement;
      run = current;
      fromMenu = confirming = false;
      if (guide) help();
      else home();
    },
  };
}
