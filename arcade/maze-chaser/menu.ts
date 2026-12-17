import { rateButton } from "../kit/rate";
import { day } from "./progress";
import type { GameContext } from "../kit/core";
import {
  chapterSize,
  chapter,
  shuffle,
  daily,
  Play,
  duration,
  numberOf,
  escapeLevel,
} from "./maze";
import { panorama } from "./art";
export const stars = (n: number) => "★".repeat(n) + "☆".repeat(3 - n);
type Page = "home" | "modes" | "help";
const icon = (path: string) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
const arrow = icon("M9 5l7 7-7 7"),
  back = icon("M15 5l-7 7 7 7"),
  cross = icon("M6 6l12 12M18 6L6 18");
const button = (id: string, label: string, cls = "", aria = "") =>
  '<button id="mc-' +
  id +
  '" class="' +
  cls +
  '"' +
  (aria ? ' aria-label="' + aria + '"' : "") +
  ">" +
  label +
  "</button>";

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
  const name = (r: Play) =>
    ctx.variant
      ? t("Challenge", "Desafío")
      : r.level === 0
        ? t("Classic", "Clásico")
        : r.level === daily
          ? t("Daily", "Reto diario")
          : r.level === shuffle
            ? t("Free play", "Libre")
            : (escapeLevel(r.level)
                ? t("Escape ", "Escape ")
                : t("Original ", "Original ")) + numberOf(r.level);
  const world = (r: Play) => worlds[chapter(r.level, r.seed)];
  let page: Page = "home",
    tab = 0,
    original = false;
  const buttons = () => Array.from(dialog.querySelectorAll("button"));
  function close() {
    dialog.close();
    leave();
  }
  function help() {
    const control =
      ctx.input.method === "pad"
        ? t(
            "Move with the D-pad. A freezes, X undoes.",
            "Cruceta para avanzar. A congela y X deshace.",
          )
        : ctx.input.method === "touch"
          ? t(
              "Tap toward a tile or swipe. Hold a swipe to keep moving.",
              "Toca hacia una casilla o desliza. Mantén el gesto para seguir.",
            )
          : t(
              "Click toward a tile or use arrows / WASD. Space freezes and Z undoes.",
              "Haz clic hacia una casilla o usa flechas / WASD. Espacio congela y Z deshace.",
            );
    const lines = [
      [t("Move the fox", "Mueve al zorro"), control],
      [
        t("Escape", "Escapa"),
        t(
          "Collect every ◆ and reach the arch before running out of steps. Original maps end at the last ◆.",
          "Recoge todos los ◆ y llega al arco antes de agotar tus pasos. En Original terminas con el último ◆.",
        ),
      ],
      [
        t("Plan ahead", "Anticípate"),
        t(
          "! moves · Ⅱ rests · × catches you. Pulse freezes bats for " +
            duration +
            " steps. Never touch them.",
          "! avanza · Ⅱ descansa · × te atrapa. Pulso congela a los murciélagos por " +
            duration +
            " pasos. Evita tocarlos.",
        ),
      ],
      [
        t("Find the key", "Busca la llave"),
        t(
          "It unlocks the bars and the exit. Bats fly over the bars.",
          "Abre las rejas y la salida. Los murciélagos vuelan sobre las rejas.",
        ),
      ],
      [
        t("Shortcuts", "Atajos"),
        t(
          "Blue portals only move you. Wood breaks when you leave it. Undo restores it.",
          "Solo tú usas los portales azules. La madera se rompe al salir. Deshacer la restaura.",
        ),
      ],
      [
        "★★★",
        t(
          "One star each for finishing, meeting the step target and saving Pulse.",
          "Una estrella por terminar, otra por cumplir la meta de pasos y otra por guardar el pulso.",
        ),
      ],
    ];
    return lines
      .map(([label, line]) => "<p><b>" + label + "</b>" + line + "</p>")
      .join("");
  }
  function route(run: Play) {
    const base = (original ? 0 : shuffle) + tab * chapterSize;
    let count = 0;
    const nodes = Array.from({ length: chapterSize }, (_, i) => {
      const id = base + i + 1,
        num = numberOf(id),
        earned = saved["mazeStars" + id] || 0,
        best = saved["mazeBest" + id],
        active = id === run.level;
      count += earned;
      return button(
        "go-" + id,
        "<b>" + num + "</b><small>" + stars(earned) + "</small>",
        (active ? "selected " : "") + (earned ? "cleared" : ""),
        t("Level ", "Nivel ") +
          num +
          " · " +
          earned +
          " ★" +
          (best ? " · " + best + " " + t("steps", "pasos") : ""),
      );
    }).join("");
    const detail = original
      ? t("Collect the crystals", "Recoge los cristales")
      : [
          t("Crystals, keys and exits", "Cristales, llaves y salidas"),
          t("Portals and fragile bridges", "Portales y puentes frágiles"),
          t("Two bats, one escape", "Dos murciélagos, una salida"),
        ][tab];
    return (
      '<div class="mc-chapter">' +
      button("prev", back, "", t("Previous zone", "Zona anterior")) +
      "<div><small>" +
      (original ? t("Original", "Original") : t("Escape", "Escape")) +
      "   0" +
      (tab + 1) +
      " / 0" +
      worlds.length +
      "</small><h2>" +
      worlds[tab] +
      "</h2></div>" +
      button("next-zone", arrow, "", t("Next zone", "Zona siguiente")) +
      "</div>" +
      '<div class="mc-summary"><span>' +
      detail +
      "</span><b>★ " +
      count +
      " / " +
      chapterSize * 3 +
      "</b></div>" +
      '<div class="mc-levels"><svg aria-hidden="true" viewBox="0 0 400 160" preserveAspectRatio="none"><path d="M50 40H350Q394 40 394 80Q394 120 350 120H50"/></svg>' +
      nodes +
      "</div>"
    );
  }
  function modes(run: Play) {
    const choice = (id: string, title: string, sub: string) =>
      button(
        id,
        "<span>" + title + "<small>" + sub + "</small></span>" + arrow,
        "mc-choice",
      );
    return (
      choice(
        "switch",
        original
          ? t("Escape campaign", "Campaña de escape")
          : t("Original campaign", "Campaña original"),
        original
          ? t("Plan a route to the exit", "Planea el camino de salida")
          : t(
              "24 relaxed mazes · no step limit",
              "24 laberintos sin límite de pasos",
            ),
      ) +
      (saved.mazeOriginal && !original
        ? choice(
            "go-" + saved.mazeOriginal,
            t("Resume original ", "Retomar original ") + saved.mazeOriginal,
            t("Previous campaign", "Campaña anterior"),
          )
        : "") +
      choice(
        "go-" + daily,
        t("Daily", "Diario") + (saved.mazeDay === day() ? " ✓" : ""),
        t("A new maze each day · UTC", "Un mapa cada día · UTC"),
      ) +
      choice(
        "go-" + shuffle,
        t("Free play", "Libre"),
        t("Explore generated mazes", "Explora mapas generados"),
      ) +
      (run.level === shuffle
        ? button("roll", t("New free map", "Nuevo mapa libre"))
        : "") +
      choice(
        "go-0",
        t("Classic", "Clásico"),
        t("The first eight-crystal maze", "El primer mapa de ocho cristales"),
      )
    );
  }
  function render(focus = "continue") {
    const run = current(),
      home = page === "home",
      special = !!ctx.variant;
    const title = home
      ? "Maze Chaser"
      : page === "help"
        ? t("How to play", "Cómo jugar")
        : t("Game modes", "Modos de juego");
    const banner =
      '<div class="mc-art"><canvas width="900" height="288" aria-hidden="true"></canvas><div class="mc-mast"><small>' +
      (home ? t("Adventure map", "Mapa de aventura") : "MAZE CHASER") +
      "</small><h2>" +
      title +
      "</h2></div>" +
      button(
        home ? "close" : "return",
        home ? cross : back,
        "",
        home ? t("Close", "Cerrar") : t("Back", "Volver"),
      ) +
      "</div>";
    const best = saved["mazeBest" + run.level];
    const base = (original ? 0 : shuffle) + tab * chapterSize;
    const target =
      Array.from({ length: chapterSize }, (_, i) => base + 1 + i).find(
        (id) => !saved["mazeStars" + id],
      ) ?? base + 1;
    const inZone = run.level > base && run.level <= base + chapterSize;
    const other =
      !special &&
      !inZone &&
      (run.level > shuffle || (run.level > 0 && run.level < daily));
    const cta = other
      ? button(
          "zone",
          "▶ " +
            t("Play ", "Jugar ") +
            (original ? "Original " : "Escape ") +
            numberOf(target),
          "mc-resume",
        )
      : button(
          "continue",
          "<span>▶</span><span>" +
            (run.pos.turns || run.spent
              ? t("Continue", "Continuar")
              : t("Play", "Jugar")) +
            " · " +
            name(run) +
            "<small>" +
            run.pos.turns +
            " " +
            t("steps", "pasos") +
            " · " +
            (best && !special && run.level !== shuffle && run.level !== daily
              ? t("Best ", "Récord ") + best
              : t("Target ", "Meta ") + run.par) +
            "</small></span>",
          "mc-resume",
        );
    const foot =
      '<div class="mc-foot">' +
      (special
        ? button("normal", t("Leave challenge", "Salir del reto"))
        : button(
            "modes",
            icon("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z") +
              t("Modes", "Modos"),
          )) +
      button(
        "help",
        icon(
          "M9 8a3 3 0 1 1 5 2l-2 2v2M12 17v.1M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
        ) + t("Guide", "Guía"),
      ) +
      rateButton(t) +
      button("exit", t("Catalog", "Catálogo")) +
      "</div>";
    dialog.dataset.world = String(tab);
    dialog.dataset.target = String(target);
    dialog.dataset.page = page;
    dialog.innerHTML =
      banner +
      '<div class="mc-sheet">' +
      (home
        ? (!special ? route(run) : "<h2>" + world(run) + "</h2>") + cta + foot
        : page === "help"
          ? help() + button("guide", t("Replay tips", "Repetir consejos"))
          : modes(run)) +
      "</div>";
    if (!dialog.open) dialog.showModal();
    panorama(dialog.querySelector("canvas")!, tab);
    (
      dialog.querySelector<HTMLButtonElement>("#mc-" + focus) || buttons()[0]
    ).focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }
  function show() {
    const run = current();
    tab = chapter(run.level, run.seed);
    original = run.level > 0 && run.level < daily;
    page = "home";
    render();
  }
  function backPage() {
    if (page === "home") close();
    else {
      const from = page;
      page = "home";
      render(from);
    }
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    backPage();
  };
  dialog.onclick = (e) => {
    const id = (e.target as HTMLElement).closest("button")?.id.slice(3);
    if (!id) return;
    switch (id) {
      case "zone":
        choose(Number(dialog.dataset.target));
        close();
        break;
      case "continue":
      case "close":
        close();
        break;
      case "return":
        backPage();
        break;
      case "help":
      case "modes":
        page = id;
        render("return");
        break;
      case "guide":
        ctx.save({ mazeTips: 0 });
        close();
        break;
      case "normal":
        dialog.close();
        ctx.openGameMenu?.();
        break;
      case "exit":
        dialog.close();
        ctx.quit?.();
        break;
      case "switch":
        original = !original;
        tab = 0;
        page = "home";
        render("go-" + (original ? 1 : shuffle + 1));
        break;
      case "prev":
      case "next-zone":
        tab = (tab + (id === "prev" ? -1 : 1) + worlds.length) % worlds.length;
        render(id);
        break;
      case "roll": {
        const roll = dialog.querySelector<HTMLButtonElement>("#mc-roll")!;
        if ((current().pos.turns || current().spent) && !roll.dataset.sure) {
          roll.dataset.sure = "1";
          roll.textContent = t("Replace this map?", "¿Reemplazar mapa?");
          return;
        }
        ctx.save({ mazeSeed: crypto.getRandomValues(new Uint32Array(1))[0] });
        choose(shuffle);
        close();
        break;
      }
      default:
        if (id.startsWith("go-")) {
          const n = +id.slice(3);
          if (
            n !== current().level ||
            (n === daily && current().seed !== day())
          )
            choose(n);
          close();
        }
    }
  };
  function navigate(d: number) {
    const list = buttons(),
      active = document.activeElement as HTMLButtonElement;
    if (!list.includes(active)) {
      list[0].focus();
      return;
    }
    const center = (b: HTMLElement) => {
      const r = b.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    const start = center(active),
      axis = d % 2;
    let next = active,
      cost = Infinity;
    for (const b of list) {
      const end = center(b),
        forward = (end[axis] - start[axis]) * (d < 2 ? 1 : -1),
        lateral = Math.abs(end[1 - axis] - start[1 - axis]);
      if (forward > 2 && forward + lateral * 2 < cost) {
        cost = forward + lateral * 2;
        next = b;
      }
    }
    next.focus();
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
  return { name, world, show, back: backPage, navigate };
}
