import type { GameContext } from "../../kit/core";
import { button } from "../table";
import { NOTES, HINT, LEVEL } from "../latin";
import { levels, type Grid } from "./logic";
import type { Run } from "./session";

const paths = {
  menu: "M3 5h18M3 12h18M3 19h18",
  undo: "M8 5l-5 5 5 5M3 10h11a6 6 0 010 12",
  redo: "M16 5l5 5-5 5M21 10H10a6 6 0 000 12",
  ink: "M10 3L6 21M18 3l-4 18M4 9h17M3 15h17",
  verify: "M15 15l6 6M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M7 10l2 2 4-4",
  notes: "M4 16L16 4l4 4L8 20H4zM13 7l4 4",
  erase: "M3 14l11-11 7 7-11 11H9zM8 9l7 7M9 21h12",
  logic: "M9 18c0-4-4-4-4-9a7 7 0 1114 0c0 5-4 5-4 9zM10 21h4",
  hint: "M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z",
  rules: "M5 4h6l1 2 1-2h6v16h-6l-1 1-1-1H5zM12 6v14",
};
const icon = (key: keyof typeof paths) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  paths[key] +
  '"/></svg>';
export function view(
  root: HTMLElement,
  { t, listing, reducedMotion }: GameContext,
  g: Grid,
) {
  const { n, digits, cells, row, col, peers } = g,
    base = n * n;
  const control = (id: keyof typeof paths, name: string, move?: number) =>
    '<button id="' +
    id +
    '" aria-label="' +
    name +
    '" ' +
    (move ? 'data-move="' + move + '"' : "") +
    ">" +
    icon(id) +
    "<span>" +
    name +
    "</span></button>";
  root.innerHTML = `<header><button id="sdk-menu" aria-label="${t("Main menu", "Menú principal")}">${icon("menu")}<span>${listing!.title.split(" · ")[0]} <b>${n}×${n}</b></span></button></header>
 <div class="workspace">
 <div class="digits" data-size="${n}">${cells.map((i) => button(i, "")).join("")}</div>
 <div class="console">
 <div class="readout"><b></b><small></small></div>
 <div class="tier"></div>
 <div class="sdk-notice" role="status" aria-live="polite"></div>
 <div class="digit-keys">${digits.map((d) => button(base + d, d + "<small></small>")).join("")}</div>
 <div class="helpers">${control("notes", t("Pencil", "Lápiz"), NOTES)}${control("ink", t("Number", "Cifra"))}${control("erase", t("Erase", "Borrar"), base)}${control("logic", t("Logic", "Lógica"))}${control("hint", t("Hint", "Pista"), HINT)}</div>
 <div class="history">${control("undo", t("Undo", "Deshacer"))}${control("redo", t("Redo", "Rehacer"))}${control("verify", t("Check", "Revisar"))}${control("rules", t("Rules", "Reglas"))}</div>
 </div></div>`;
  const find = (q: string) => root.querySelector<HTMLElement>(q)!;
  const board = find(".digits"),
    status = find(".sdk-notice"),
    tier = find(".tier");
  const keys = [
    ...root.querySelectorAll<HTMLButtonElement>(".digit-keys button"),
  ];
  const squares = [...board.querySelectorAll("button")];
  board.style.setProperty("--side", String(n));
  board.style.setProperty("--columns", String(g.width));
  root.classList.toggle("mini", n === 6);
  function paint(
    run: Run,
    slot: number,
    locked: boolean,
    selected: number,
    message = "",
    errors: number[] = [],
    effects: number[] = [],
    placed = -1,
  ) {
    const s = run.state,
      remaining = s.b.filter((x) => !x).length;
    const prev = document.activeElement as HTMLElement;
    const active = s.b[selected];
    find(".readout b").textContent =
      (slot ? t("Stage ", "Reto ") + slot + " · " : "") +
      remaining +
      t(" left", " pendientes");
    find(".readout small").textContent = t("Moves ", "Jugadas ") + s.steps;
    const level = t(...levels[s.level]);
    const mode = s.steps ? "meter" : "choose";
    if (tier.dataset.mode !== mode) {
      tier.dataset.mode = mode;
      tier.classList.toggle("levels", mode === "choose");
      tier.innerHTML =
        mode === "meter"
          ? '<div class="level-meter"></div><progress max="' +
            base +
            '" aria-label="' +
            t("Filled", "Rellenas") +
            '"></progress><b></b>'
          : levels.map((v, i) => button(LEVEL + i, t(...v))).join("");
    }
    if (mode === "meter") {
      find(".level-meter").textContent = level;
      tier.querySelector("progress")!.value = base - remaining;
      find(".tier b").textContent = t("Hints ", "Pistas ") + s.hints;
    } else
      tier.querySelectorAll("button").forEach((el, i) => {
        el.disabled = locked;
        el.setAttribute("aria-pressed", String(s.level === i));
      });
    const feedback =
      message ||
      (s.given[selected]
        ? t(
            "Fixed digit · choose an empty cell",
            "Cifra fija · toca una casilla vacía",
          )
        : !remaining
          ? t(
              "Grid full · use Check to find repeats",
              "Tablero lleno · toca Revisar",
            )
          : s.pencil
            ? s.marks[selected]
              ? t(
                  "To confirm, tap Number then a digit",
                  "Para confirmar, toca Cifra y luego un número",
                )
              : t(
                  "Pencil · choose one or more digits",
                  "Lápiz · anota una o varias opciones",
                )
            : s.marks[selected]
              ? t(
                  "Tap a digit to replace your notes",
                  "Elige una cifra para sustituir tus notas",
                )
              : !s.steps
                ? t(
                    "Tap a cell · try Pencil for small notes",
                    "Elige una casilla · usa Lápiz para anotar",
                  )
                : t(
                    "Check highlights repeated digits",
                    "Revisar señala cifras repetidas",
                  ));
    root.classList.toggle("pencil", s.pencil);
    find("#ink").setAttribute("aria-pressed", String(!s.pencil));
    status.textContent = feedback;
    status.className =
      "sdk-notice" + (errors.length ? " warning" : message ? " positive" : "");
    for (const i of cells) {
      const el = squares[i],
        d = s.b[i],
        isPick = i === selected;
      const flags = [
        s.given[i] ? "given" : "edit",
        isPick ? "chosen" : peers[selected].includes(i) ? "peer" : "",
        d && d === active ? "twin" : "",
        col(i) && col(i) % g.width === 0 ? "vertical" : "",
        row(i) && row(i) % g.height === 0 ? "horizontal" : "",
        errors.includes(i) ? "conflict" : "",
        effects.includes(i) ? "complete" : "",
        placed === i ? "placed" : "",
      ]
        .filter(Boolean)
        .join(" ");
      if (s.end) el.style.setProperty("--wave", String(row(i) + col(i)));
      if (el.className !== flags) el.className = flags;
      el.tabIndex = isPick ? 0 : -1;
      if (el.getAttribute("aria-pressed") !== String(isPick))
        el.setAttribute("aria-pressed", String(isPick));
      if (
        el.dataset.value === String(d) &&
        el.dataset.bits === String(s.marks[i])
      )
        continue;
      el.dataset.value = String(d);
      el.dataset.bits = String(s.marks[i]);
      const marked = digits.filter((v) => s.marks[i] & (1 << (v - 1)));
      el.setAttribute(
        "aria-label",
        t("Row ", "Fila ") +
          (row(i) + 1) +
          t(", column ", ", columna ") +
          (col(i) + 1) +
          ", " +
          (d
            ? d + (s.given[i] ? t(" fixed", " fija") : "")
            : marked.length
              ? t("Notes ", "Notas ") + marked.join(", ")
              : t("empty", "vacía")),
      );
      el.innerHTML = d
        ? "<span>" + d + "</span>"
        : marked.length
          ? '<span class="candidates">' +
            digits
              .map((v) => "<span>" + (marked.includes(v) ? v : "") + "</span>")
              .join("") +
            "</span>"
          : "";
    }
    for (const d of digits) {
      const key = keys[d - 1],
        count = Math.max(0, n - s.b.filter((v) => v === d).length);
      key.querySelector("small")!.textContent = count ? String(count) : "✓";
      key.className = count ? "" : "done";
      key.setAttribute(
        "aria-label",
        d + " · " + count + t(" left", " pendientes"),
      );
      key.setAttribute(
        "aria-pressed",
        String(
          s.pencil &&
            !s.given[selected] &&
            !!(s.marks[selected] & (1 << (d - 1))),
        ),
      );
    }
    find("#notes").setAttribute("aria-pressed", String(s.pencil));
    (find("#undo") as HTMLButtonElement).disabled = !run.undoable;
    (find("#redo") as HTMLButtonElement).disabled = !run.redoable;
    if (board.contains(prev) || !prev.isConnected)
      squares[selected].focus({ preventScroll: true });
    root.classList.toggle("still", reducedMotion);
    root.classList.toggle("solved", !!s.end);
  }
  return { paint, squares, status };
}
