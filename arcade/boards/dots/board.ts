import type { GameContext } from "../../kit/core";
import type { Match } from "../match";
import { player } from "../display";
import { centers } from "../../classics/rules/dots";
import { label, score, tally } from "./tactics";
import { mark, identify, hint } from "./notation";

export type Cue = "ink" | "one" | "two" | "solve" | "retry" | "hint";
export function cue(ctx: GameContext, sound: boolean, event: Cue) {
  if (!sound) return;
  const audio = ctx.audio;
  const ink = event === "ink";
  if (ink || event === "one" || event === "two") {
    audio.noise(0.044, 0.076, 3150);
    audio.tone(710, 226, 0.055, 0.047, "triangle");
  }
  if (ink) return;
  const notes = {
    one: [554, 830],
    two: [554, 830, 1109, 1397],
    solve: [440, 659, 880, 1109],
    hint: [740, 988],
    retry: [370, 294],
  };
  notes[event].forEach((hz, k) => {
    audio.tone(hz, hz * 0.999, 0.17, 0.054, "sine", 0.037 + k * 0.078);
    audio.tone(hz * 2.01, hz * 2, 0.08, 0.012, "triangle", 0.038 + k * 0.078);
  });
}
export function drawLines(root: HTMLElement, play: (i: number) => void) {
  const abort = new AbortController(),
    opts = { signal: abort.signal };
  let drag: { id: number; from: number; board: Element } | undefined;
  let guide: Element | null = null;
  function cancel() {
    drag = undefined;
    guide?.classList.remove("tracing");
    guide = null;
  }
  function trace(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    const node = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>("[data-point]");
    const a = drag.from,
      b = Number(node?.dataset.point);
    const valid =
      node &&
      drag.board.contains(node) &&
      [2, 14].includes(Math.abs(b - a)) &&
      (!((b - a) % 14) || Math.floor(b / 7) === Math.floor(a / 7));
    const line = valid
      ? drag.board.querySelector<HTMLElement>(
          'button[data-move="' + (a + b) / 2 + '"]:not([aria-disabled])',
        )
      : null;
    if (guide !== line) {
      guide?.classList.remove("tracing");
      guide = line;
      line?.classList.add("tracing");
    }
    return line;
  }
  root.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isPrimary || e.button || root.inert) return;
      const source = (e.target as Element).closest<HTMLElement>(
        ".surface:not(.thinking) [data-point]",
      );
      if (!source) return;
      cancel();
      drag = {
        id: e.pointerId,
        from: Number(source.dataset.point),
        board: source.parentElement!,
      };
      source.setPointerCapture(e.pointerId);
    },
    opts,
  );
  root.addEventListener("pointermove", trace, opts);
  root.addEventListener(
    "pointerup",
    (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const line = trace(e);
      cancel();
      if (line && !root.inert) play(Number(line.dataset.move));
    },
    opts,
  );
  for (const event of ["lostpointercapture", "pointercancel"])
    root.addEventListener(event, cancel, opts);
  window.addEventListener("blur", cancel, opts);
  document.querySelector("#pause")?.addEventListener("click", cancel, opts);
  return () => {
    cancel();
    abort.abort();
  };
}

function gain(m: Match, k: number) {
  const l = m.lines[k];
  return (
    tally(l.state.b, l.who) - tally((m.lines[k - 1]?.state ?? m.start).b, l.who)
  );
}
export function decorate(root: HTMLElement, m: Match) {
  const {
    t,
    position: { turn, b },
    lines,
  } = m;
  identify(root, b, t, lines.at(-1)?.taps[0]);
  for (const sign of [1, -1]) {
    const seat = root.querySelector<HTMLElement>('[data-side="' + sign + '"]')!;
    seat.insertAdjacentHTML(
      "beforeend",
      `<div class="db-score" aria-label="${t("Boxes", "Cajas")}">${mark(sign)} <strong>${tally(b, sign)}</strong></div>`,
    );
  }
  const n = lines.length ? gain(m, lines.length - 1) : 0;
  const strong = root.querySelector<HTMLElement>(".readout strong")!;
  strong.textContent =
    mark(turn) +
    " " +
    (n
      ? "+" + n + t(" · play again", " · repite turno")
      : m.ai
        ? strong.textContent
        : !lines.length
          ? t("Take 5 boxes to win", "Gana con 5 cajas")
          : player(m, turn) + t(" · your move", " · juega"));
  strong.dataset.side = String(turn);
  const log = root.querySelector<HTMLElement>(".logbook")!;
  log.innerHTML =
    lines
      .map((l, k) => {
        const diff = gain(m, k);
        return `<span data-side="${l.who}">${k + 1}. <b>${label(l.taps[0])}</b> ${diff ? "+" + diff : ""}</span>`;
      })
      .join("") ||
    `<small>${t("Tap an edge or drag between adjacent dots.", "Toca un lado o arrastra entre puntos vecinos.")}</small>`;
  log.scrollTop = log.scrollHeight;
  if (m.data.options.mode === "study") {
    const base = strong.textContent;
    root
      .querySelectorAll<HTMLElement>(".boxes [data-move]:not([aria-disabled])")
      .forEach((edge) => {
        const show = () => {
          strong.textContent = hint(b, Number(edge.dataset.move), t);
        };
        const restore = () => {
          strong.textContent = base;
        };
        edge.onfocus = show;
        edge.onblur = restore;
        edge.onpointerenter = (e) => {
          if (e.pointerType === "mouse") show();
        };
        edge.onpointerleave = restore;
      });
  }
}
export function feedback(root: HTMLElement, m: Match, ctx: GameContext) {
  const b = m.position.b,
    prev = (m.lines.at(-2)?.state ?? m.start).b;
  const captured = centers.filter((i) => b[i] && !prev[i]);
  cue(
    ctx,
    m.data.options.sound,
    captured.length === 2 ? "two" : captured.length ? "one" : "ink",
  );
  if (ctx.reducedMotion) return;
  const board = root.querySelector(".boxes")!;
  board
    .querySelector(".db-last")
    ?.animate([{ opacity: 0.26 }, { opacity: 1 }], { duration: 145 });
  captured.forEach((i, k) =>
    board.children[i].animate(
      [
        { transform: "scale(.55)", opacity: 0.4 },
        { transform: "scale(1.09)" },
        { transform: "scale(1)", opacity: 1 },
      ],
      { duration: 320, delay: k * 70, easing: "ease-out" },
    ),
  );
}
export function summary(m: Match) {
  const [a, b] = score(m.position.b);
  let best = 0,
    run = 0;
  m.lines.forEach((l, k) => {
    const n = gain(m, k);
    run = n ? run + n : 0;
    best = Math.max(best, run);
  });
  return `<div class="db-final"><b data-side="1">× ${a}</b><span>${m.t("Boxes", "Cajas")}</span><b data-side="-1">○ ${b}</b></div>${best ? `<small>${m.t("Longest chain", "Mayor cadena")} · ${best}</small>` : ""}`;
}
