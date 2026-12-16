import type { Copy } from "../../kit/core";
import { read, store, saveKey } from "../config";
import { controls } from "../controls";
import { rules } from "../../classics/rules/dots";
import { drawLines, type Cue } from "./board";
import { identify, mark } from "./notation";
import {
  lessons,
  mix,
  position,
  task,
  version,
  score,
  continuation,
  label,
} from "./tactics";

const topics = [
  ["Close a box", "Cierra una caja"],
  ["Double play", "Jugada doble"],
  ["Chain reaction", "En cadena"],
  ["Safe edges", "Lados seguros"],
  ["Limit the loss", "Cede lo mínimo"],
  ["Give two to win", "Cede dos para ganar"],
  ["Endgame shuffle", "Final sorpresa"],
] as const;
const key = saveKey("dots") + ".training.v" + version;
const total = lessons.length;
const bit = (k: number) => 1 << k;
const count = (n: number) => lessons.filter((_, i) => n & bit(i)).length;
const valid = (n: number, max: number) =>
  Number.isInteger(n) && n >= 0 && n <= max;
function progress() {
  const p = read(key, {
    done: 0,
    stars: 0,
    index: 0,
    seed: 1,
    assisted: false,
    steps: [] as number[],
  });
  const done = valid(p.done, bit(total) - 1) ? p.done : 0;
  return {
    done,
    stars: done & p.stars,
    index: valid(p.index, total) ? p.index : 0,
    seed: valid(p.seed, 0xffffffff) ? p.seed : 1,
    assisted: !!p.assisted,
    steps: Array.isArray(p.steps) ? p.steps.slice(0, 9) : [],
  };
}
export function trainingLink(t: Copy) {
  return `<button data-start="drills">${t("Training", "Entrenar")} · ${count(progress().done)}/${total}</button>`;
}

export function mountDrills(
  root: HTMLElement,
  t: Copy,
  menu: () => void,
  play: (event: Cue) => void,
) {
  const p = progress();
  const title = (i: number) => t(topics[i][0], topics[i][1]);
  const button = (a: string, text: string, cls = "") =>
    `<button class="${cls}" data-action="${a}">${text}</button>`;
  const back = () => button("menu", t("Main menu", "Menú principal"));
  let current = lessons[0],
    state = position(current.moves),
    solved = false,
    path: number[] = [],
    cursor = 0,
    notice = "",
    highlight = 0,
    wrong = 0;
  let writable = true;
  function save() {
    writable = store(key, p);
  }
  function map() {
    root.innerHTML = `<div class="board-start db-lab db-map">
 <div class="eyebrow">${t("Training", "Entrenamiento")} · ${count(p.done)}/${total} · ★ ${count(p.stars)}</div>
 <p>${t("Solve on your first try without hints for a star.", "Gana una estrella al resolver a la primera sin pistas.")}</p>
 ${topics
   .slice(0, -1)
   .map(
     (_, j) =>
       `<div class="db-set"><b>${title(j)}</b>${lessons.map((item, i) => (item.topic === j ? button("level-" + i, i + 1 + " " + (p.stars & bit(i) ? "★" : p.done & bit(i) ? "✓" : ""), p.index === i ? "selected" : "") : "")).join("")}</div>`,
   )
   .join("")}
 ${button("level-" + total, title(6) + " · #" + p.seed, p.index === total ? "selected" : "")}
 ${button("resume", (p.steps.length ? t("Continue", "Continuar") : t("Play", "Jugar")) + " · " + (p.index === total ? title(6) : p.index + 1), "primary")}
 ${back()}</div>`;
    root.scrollTop = 0;
  }
  function start(index: number, reset = false) {
    if (index !== p.index || reset) {
      p.steps = [];
      p.assisted = false;
    }
    p.index = index;
    current = index === total ? mix(p.seed) : lessons[index];
    state = position(current.moves);
    const steps = p.steps;
    p.steps = [];
    for (const i of steps) {
      if (current.topic !== 2 || !task(2, state).correct.includes(i)) break;
      const next = position([...current.moves, ...p.steps, i]);
      if (!task(2, state).options.find((x) => x.i === i)?.chain) break;
      state = next;
      p.steps.push(i);
    }
    path = [];
    solved = false;
    cursor = wrong = highlight = 0;
    notice = "";
    save();
    draw();
    root.scrollTop = 0;
  }
  function goal() {
    switch (current.topic) {
      case 0:
        return t(
          "Tap the missing fourth side. You keep the turn.",
          "Toca el cuarto lado que falta. Vuelves a jugar.",
        );
      case 1:
        return t(
          "Close two boxes with their shared edge.",
          "Cierra dos cajas con el lado que comparten.",
        );
      case 2:
        return (
          t(
            "Keep scoring without passing the turn. Left to take · ",
            "Sigue cerrando sin pasar el turno. Faltan · ",
          ) + task(2, state).target
        );
      case 3:
        return t(
          "Leave no box with three sides.",
          "Evita dejar una caja con tres lados.",
        );
      case 4:
        return t(
          "Every move gives boxes away. Leave the shortest chain.",
          "Todos los lados regalan cajas. Deja la cadena más corta.",
        );
      case 5:
        return t(
          "Skip a capture. Leave two boxes so your rival must open the last chain.",
          "Deja dos cajas sin cerrar para que el rival abra la última cadena.",
        );
      default:
        return t(
          "Find the best score against perfect play.",
          "Busca el mejor resultado contra un rival perfecto.",
        );
    }
  }
  function draw() {
    const [a, b] = score(state.b),
      index = p.index;
    const next =
      index === total
        ? t("New deal", "Otro final")
        : index === total - 1
          ? t("Results", "Resultados")
          : t("Next", "Siguiente");
    root.innerHTML = `<div class="match-area db-lab">
 <div class="top-seat"><strong>${title(current.topic)}</strong> <span>${index === total ? "#" + p.seed : index + 1 + " / " + total}</span></div>
 <div class="surface">${rules.view(state, t)}</div>
 <div class="bottom-seat"><b data-side="1">× ${a}</b><span>${state.end ? t("Final score", "Resultado") : t("Turn ", "Turno ") + mark(state.turn)}</span><b data-side="-1">○ ${b}</b></div>
 <aside class="console"><div role="status">${solved ? "<strong>" + (index < total && !p.assisted ? "★ " : "") + t("Solved", "Resuelto") + "</strong> " : ""}${notice || goal()}${writable ? "" : " · " + t("Not saved", "Sin guardar")}</div>
 <div class="db-tools">${solved ? button("next", next, "primary") + (path.length > 1 ? button("line", cursor === path.length ? t("Replay line", "Repetir línea") : t("See reply", "Ver respuesta") + " " + cursor + "/" + (path.length - 1)) : "") : button("hint", t("Hint", "Pista"))}${button("reset", t("Retry", "Reintentar"))}${button("map", t("Training", "Ejercicios"))}</div></aside></div>`;
    identify(root, state.b, t, path[cursor - 1] ?? p.steps.at(-1));
    if (wrong || highlight)
      root
        .querySelector('[data-move="' + (wrong || highlight) + '"]')
        ?.classList.add(wrong ? "db-bad" : "suggested");
    if (solved) root.querySelector<HTMLElement>(".surface")!.inert = true;
  }
  function move(i: number, from?: number) {
    if (from !== undefined) return;
    if (solved || !root.querySelector(".match-area") || state.b[i]) return;
    const { correct, options, least, result } = task(current.topic, state);
    const opt = options.find((x) => x.i === i);
    if (!opt) return;
    wrong = highlight = 0;
    if (!correct.includes(i)) {
      p.assisted = true;
      wrong = i;
      play("retry");
      const better = result
        ? (Math.max(...result.values()) - result.get(i)!) / 2
        : 0;
      notice =
        label(i) +
        " · " +
        (current.topic <= 2
          ? t(
              "Look for three sides already drawn.",
              "Busca tres lados ya trazados.",
            )
          : current.topic === 5 && opt.now
            ? t(
                "Taking now lets your rival run the table.",
                "Si cierras ahora, el rival se lleva la cadena.",
              )
            : result
              ? t("You could score more · +", "Puedes sumar más · +") + better
              : t("Your rival can take ", "El rival puede llevarse ") +
                opt.chain +
                (least ? t(" · minimum ", " · mínimo ") + least : ""));
      save();
      draw();
      return;
    }
    if (result) {
      path = continuation(state, i);
      cursor = 1;
    }
    rules.play(state, i, t);
    if (current.topic === 2 && opt.chain) {
      p.steps.push(i);
      notice = "";
      play(opt.now === 2 ? "two" : "one");
    } else {
      solved = true;
      if (p.index < total) {
        p.done |= bit(p.index);
        if (!p.assisted) p.stars |= bit(p.index);
      }
      notice = [
        t("One box and another turn.", "Una caja y otro turno."),
        t("Two boxes with one stroke.", "Dos cajas de un trazo."),
        t("You kept the whole chain.", "Te llevaste toda la cadena."),
        t("No immediate capture.", "No dejas una captura."),
        t("Fewest boxes offered · ", "Mínimo de cajas cedidas · ") + least,
        t(
          "Two now to control the finish.",
          "Cedes dos para controlar el final.",
        ),
        t("Best possible move.", "La mejor jugada."),
      ][current.topic];
      if (path.length)
        notice +=
          " × " + score(position([...current.moves, ...path]).b).join(" – ○ ");
      p.steps = [];
      play("solve");
    }
    save();
    draw();
    if (solved)
      root
        .querySelector<HTMLElement>("[data-action=next]")!
        .focus({ preventScroll: true });
  }
  function action(a: string) {
    if (a === "menu") return menu();
    if (a === "map") return map();
    if (a === "resume") return start(p.index);
    if (a.startsWith("level-")) return start(Number(a.slice(6)));
    if (a === "reset") return start(p.index, true);
    if (a === "hint" && !solved) {
      p.assisted = true;
      wrong = 0;
      highlight = task(current.topic, state).correct[0];
      notice = label(highlight) + " · " + goal();
      play("hint");
      save();
      draw();
    }
    if (a === "line" && path.length) {
      cursor = cursor === path.length ? 1 : cursor + 1;
      state = position([...current.moves, ...path.slice(0, cursor)]);
      notice =
        mark(state.b[path[cursor - 1]]) +
        " " +
        label(path[cursor - 1]) +
        " · " +
        cursor +
        "/" +
        path.length;
      play("ink");
      draw();
      root
        .querySelector<HTMLElement>("[data-action=line]")
        ?.focus({ preventScroll: true });
    }
    if (a === "next" && solved) {
      if (p.index === total) p.seed = (p.seed + 1) >>> 0;
      if (p.index === total - 1) {
        p.index = lessons.findIndex((_, i) => !(p.done & bit(i)));
        if (p.index < 0) p.index = total;
        p.assisted = false;
        save();
        return map();
      }
      start(Math.min(total, p.index + 1), true);
    }
  }
  const unbind = controls(root, action, move),
    untrace = drawLines(root, move);
  map();
  return () => {
    unbind();
    untrace();
  };
}
