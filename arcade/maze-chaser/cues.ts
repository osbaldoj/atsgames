import type { GameContext } from "../kit/core";
import { numberOf, type Play } from "./maze";

export function guidance(ctx: GameContext, run: Play) {
  const { t } = ctx;
  const m = run.board.mission;
  if (!m || ctx.saved.mazeTips || run.over) return "";
  if (run.ready)
    return t(
      "Exit open! Reach the green arch ↑",
      "¡Salida abierta! Llega al arco verde ↑",
    );
  if (!run.unlocked && !run.gems.size)
    return t(
      "Get the key to activate the exit.",
      "Necesitas la llave para abrir la salida.",
    );
  if (run.pos.turns >= 3) return "";
  const n = numberOf(run.level);
  if (n === 1) {
    if (!run.pos.turns)
      return ctx.input.method === "touch"
        ? t(
            "Swipe right to start. Collect ◆, then reach ↑.",
            "Desliza a la derecha. Recoge los ◆ y llega a ↑.",
          )
        : ctx.input.method === "pad"
          ? t(
              "Press → on the pad. Collect ◆, then reach ↑.",
              "Pulsa → en la cruceta. Recoge los ◆ y llega a ↑.",
            )
          : t(
              "Move right with → or a click. Collect ◆, then reach ↑.",
              "Usa → o haz clic a la derecha. Recoge los ◆ y llega a ↑.",
            );
    return t(
      "! moves · Ⅱ rests. Avoid the ×.",
      "! avanza · Ⅱ descansa. Evita la ×.",
    );
  }
  if (n === 2)
    return t(
      "The arch must be your last stop. Plan backward.",
      "El arco es tu última parada. Planea desde ahí.",
    );
  if (n === 3)
    return t(
      "Pulse freezes bats for 3 steps. Undo with ↶.",
      "Pulso congela por 3 pasos. Deshaz con ↶.",
    );
  if (m.spawns.length > 1 && n === 17)
    return t(
      "Two bats. Check both before you move.",
      "Hay dos murciélagos. Mira ambos antes de avanzar.",
    );
  if (m.bridges.length)
    return t(
      "Wood collapses behind you. Bats fly over gaps.",
      "La madera se rompe al salir. Los murciélagos vuelan.",
    );
  if (m.gates.length)
    return t(
      "Blue portals move only you. Plan the landing.",
      "Solo tú usas los portales azules. Planea dónde salir.",
    );
  if (m.locks.length)
    return t(
      "Find the key to unlock the bars and arch.",
      "Busca la llave para abrir las rejas y el arco.",
    );
  return "";
}
export function cues(ctx: GameContext) {
  const pool: number[] = [];
  function note(
    hz: number,
    to: number,
    length: number,
    volume: number,
    delay = 0,
    type: OscillatorType = "sine",
  ) {
    const now = performance.now();
    while (pool.length && pool[0] < now) pool.shift();
    if (pool.length >= 8) return;
    pool.push(now + 1000 * (length + delay));
    pool.sort((a, b) => a - b);
    ctx.audio.tone(hz, to, length, volume, type, delay);
  }
  const chime = (tones: number[]) =>
    tones.forEach((hz, i) => note(hz, hz, 0.19, 0.088, i * 0.063));
  return (kind: string, run: Play) => {
    switch (kind) {
      case "step":
        note([290, 362, 315, 380][run.pos.turns % 4], 155, 0.064, 0.042);
        break;
      case "blocked":
      case "broken":
        note(166, 67, 0.09, 0.085);
        break;
      case "locked":
        note(247, 132, 0.1, 0.065, 0, "triangle");
        note(215, 120, 0.09, 0.06, 0.08);
        break;
      case "gate":
        note(320, 1240, 0.29, 0.09);
        note(790, 1580, 0.29, 0.05, 0.09);
        break;
      case "freeze":
        chime([1046, 1318, 1568]);
        break;
      case "undo":
        note(600, 289, 0.12, 0.06);
        break;
      case "lost":
      case "expired":
        note(350, 75, 0.42, 0.13);
        note(195, 45, 0.46, 0.1, 0.13);
        break;
      case "collapse":
        note(173, 56, 0.17, 0.11, 0, "triangle");
        note(92, 46, 0.09, 0.08, 0.085);
        break;
      case "unlock":
        chime([494, 740, 988]);
        break;
      case "exit":
        chime([523, 659, 784, 1046]);
        break;
      case "won":
        chime([587, 740, 880, 1175]);
        break;
      case "gem": {
        const hz = [523, 587, 659, 784, 880, 988][
          (run.board.crystals.length - run.gems.size - 1) % 6
        ];
        chime([hz, hz * 1.5]);
        break;
      }
    }
    if (
      !run.over &&
      kind === "step" &&
      run.pos.hunters.length &&
      [0, 1, 2, 3].some((d) => run.preview(d)?.caught)
    )
      note(165, 125, 0.14, 0.055, 0.08);
  };
}
