import * as marks from "./marks/board";
import { mountArena } from "./marks/arena";
import { ensureInteractiveStyle } from "../kit/game-style";
import { mountDrills } from "./dots/drills";
import { hint } from "./dots/notation";
import { cue, decorate, drawLines, feedback, summary } from "./dots/board";
import { moveLabel, sideLabels } from "./labels";
import type { GameContext, Game } from "../kit/core";
import {
  decisionSeed,
  settings,
  sideIndex,
  read,
  store,
  saveKey,
  legacyKey,
  boardPrefs,
  esc,
  profiles,
  catalog,
} from "./config";
import { load, initialData, Match, matches, record, type Entry } from "./match";
import { games, winner, newBoard } from "./registry";
import { Brain, type Choice } from "./brain";
import { Uci } from "./uci";
import { parsePgn, fen, fromFen } from "./chess/notation";
import { canMate, claimable, type S } from "../classics/rules/chess";
import { adaptLegacyPause } from "../kit/pause";
import { clubPanel, confirmChange } from "./chess/club";
import { openings } from "./chess/openings";
import { setup } from "./setup";
import { controls } from "./controls";
import { player, paint, layout, sound, timeLabel, animate } from "./display";
import { historyView, hintText, exportText, review } from "./inspector";
import { mountPuzzles } from "./puzzles";
import { mountRoom } from "./online";
declare const __ROOMS__: boolean;
const nonce = () => crypto.getRandomValues(new Uint32Array(1))[0];

export async function create(ctx: GameContext): Promise<Game> {
  const { t, hud } = ctx,
    { id, title } = ctx.listing!,
    board = catalog[id],
    chess = id === "chess",
    dots = id === "dots",
    three = id === "three-in-row",
    tactics = three || dots,
    club = chess || tactics;
  hud.innerHTML = `<div class="tabletop board-room ${id}"><div class="table-title">${esc(title)}</div><div class="board-stage"></div></div>`;
  const root = hud.querySelector<HTMLElement>(".board-stage")!;
  const q = <T extends HTMLElement = HTMLElement>(s: string) =>
    root.querySelector<T>(s)!;
  if (tactics)
    await ensureInteractiveStyle(
      "boards",
      root,
      () =>
        getComputedStyle(root)
          .getPropertyValue(three ? "--tt-ready" : "--db-ready")
          .trim() === "1",
    );
  const isDaily = ctx.dailyDay !== undefined;
  const slot = saveKey(id) + (isDaily ? ".daily" : "");
  const brain = new Brain(ctx.brain!),
    uci = new Uci();
  const options = settings(
    board,
    read(boardPrefs(id), { side: games[id].init(ctx.seed).turn }),
  );
  const make = (d: Entry) =>
    new Match(id, games[id], d, t, newBoard(id, d.classic));
  const btn = (a: string, text: string, cls = "") =>
    `<button data-action="${a}" class="${cls}">${text}</button>`;
  // Park the existing view while configuring another game. Returning must not
  // reconstruct a position, undo stack, promotion dialog or analysis cursor.
  let home: HTMLElement | undefined;
  let orientationTurn = 0;
  let match: Match | undefined,
    dispose: (() => void) | undefined,
    flipped = false,
    threats = false,
    paused = false,
    over = false,
    redo: Entry[] = [],
    result: number | undefined;
  let warned = [false, false],
    lastClock = -1;
  function notes(frequencies: number[]) {
    if ((match?.data.options ?? options).sound)
      frequencies.forEach((hz, i) =>
        ctx.audio.tone(
          hz,
          hz * (chess && frequencies.length > 1 ? 1 : 0.82),
          0.11,
          0.075,
          "triangle",
          chess ? i * 0.072 : 0,
        ),
      );
  }
  let planned: number[] = [];
  let plannedTimer = 0;
  function stop() {
    clearTimeout(plannedTimer);
    planned = [];
    match?.stop();
    brain.cancel();
    uci.cancel();
  }
  function persist() {
    if (match && !over && match.data.options.mode !== "study")
      if (!store(slot, match.data))
        q(".readout small").textContent = t("Not saved", "Sin guardar");
  }
  function hideHome() {
    home?.remove();
    home = undefined;
    root.inert = false;
    root.hidden = false;
  }
  function clear() {
    if (home) hideHome();
    stop();
    persist();
    dispose?.();
    dispose = undefined;
    match = undefined;
    root.onclick = root.oninput = null;
    root.replaceChildren();
    root.scrollTop = 0;
  }
  function openReview(m: Match) {
    clear();
    dispose = review(root, m, t, ctx.brain!, menu, (i) => begin(m.fork(i)));
  }
  function dailyRun() {
    const fresh = initialData(
      settings(board, {
        ...options,
        side: games[id].init(ctx.seed).turn,
        mode: "cpu",
        level: 0,
        hints: false,
        minutes: 0,
      }),
      ctx.seed,
    );
    fresh.dailyDay = ctx.dailyDay;
    return fresh;
  }
  function menu() {
    if (isDaily) return ctx.quit?.();
    clear();
    configure(root);
  }
  function showHome() {
    if (home || q("#launch")) return;
    if (isDaily) return ctx.openGameMenu?.();
    stop();
    persist();
    root.hidden = true;
    root.inert = true;
    home = document.createElement("div");
    home.className = "board-stage club-home";
    root.after(home);
    configure(home);
  }
  function configure(host: HTMLElement) {
    const list = matches(id),
      active =
        home && match && !over && match.data.options.mode !== "study"
          ? match.data
          : undefined,
      saved = active ?? load(id),
      old = legacy();
    const returning = home && !active;
    const returnLabel = match
      ? over
        ? t("Back to result", "Volver al resultado")
        : t("Continue practice", "Continuar práctica")
      : q(".db-lab,.tt-arena")
        ? t("Continue training", "Continuar entrenamiento")
        : q(".lesson")
          ? t("Continue opening", "Continuar apertura")
          : q(".study-lab")
            ? t("Continue puzzle", "Continuar problema")
            : q(".replay")
              ? t("Continue review", "Continuar análisis")
              : t("Back", "Volver");
    const back = () => {
      hideHome();
      run();
    };
    setup(
      host,
      id,
      title,
      options,
      saved,
      old,
      list,
      t,
      (a) => {
        if (a === "return" || (a === "saved" && active)) return back();
        const replace = () =>
          a === "legacy" && old
            ? begin(old)
            : begin(initialData(settings(board, options), nonce()));
        if (
          club &&
          saved &&
          (saved.turns.length ||
            saved.score ||
            (active && match?.pending.length)) &&
          (a === "legacy" || (a === "new" && options.mode !== "study"))
        )
          return confirmChange(host, t, false, replace);
        if (a === "new") return replace();
        if (a === "legacy" && old) return begin(old);
        if (a === "saved" && saved) return begin(saved);
        clear();
        if (a === "arena" && three) {
          dispose = mountArena(root, ctx, options.sound, menu);
          return;
        }
        if (a === "drills" && dots) {
          dispose = mountDrills(root, t, menu, (event) =>
            cue(ctx, options.sound, event),
          );
          return;
        }
        if (a === "lessons" && chess) {
          dispose = openings(root, t, options, menu, notes);
          return;
        }
        if (a === "puzzles") {
          dispose = mountPuzzles(
            root,
            t,
            menu,
            (n) => {
              if (n >= 10) ctx.badge?.("puzzle-ten");
            },
            (e) =>
              notes(
                e === "solved" ? [440, 550, 660] : [e === "error" ? 170 : 460],
              ),
          );
          return;
        }
        if (__ROOMS__ && a === "room") return room();
        const paste = a === "import";
        root.innerHTML = `<div class="board-start"><h2>${paste ? "FEN / PGN" : t("History", "Historial")}</h2>${paste ? `<textarea maxlength="30000" aria-label="FEN / PGN" placeholder="${t("Paste a position or a game", "Pega una posición o una partida")}"></textarea>${btn("read", t("Open in practice", "Abrir en práctica"), "primary")}` : historyView(id, list, t)}<small role="alert"></small>${btn("menu", t("Back", "Volver"))}</div>`;
        root.onclick = (e) => {
          const el = (e.target as Element).closest("button");
          if (!el) return;
          try {
            if (el.dataset.action === "menu") return menu();
            if (el.dataset.history !== undefined)
              return openReview(make(list[+el.dataset.history]));
            if (el.dataset.action !== "read") return;
            const text = q<HTMLTextAreaElement>("textarea").value.trim();
            if (!text) throw Error();
            const d = initialData({ ...options, mode: "study" }, nonce());
            if (/^([rnbqkpRNBQKP1-8]+\/){7}/.test(text))
              d.origin = fen(fromFen(text));
            else {
              const game = parsePgn(text);
              d.origin = fen(game.start);
              d.turns = game.moves;
              d.times = d.turns.map(() => [0, 0]);
            }
            if (d.turns.length) return openReview(make(d));
            begin(d);
          } catch {
            q("[role=alert]").textContent = t(
              "Cannot read this game. Check the moves or position.",
              "No se pudo abrir. Revisa la posición o las jugadas.",
            );
          }
        };
      },
      returning ? returnLabel : undefined,
    );
    if (chess)
      host
        .querySelector<HTMLElement>(".saved-match")
        ?.focus({ preventScroll: true });
  }
  function legacy() {
    try {
      return make(initialData(options, ctx.seed)).legacy();
    } catch {
      return;
    }
  }
  function room() {
    clear();
    dispose = mountRoom(root, id, t, menu);
  }
  function begin(data: Entry, restore = false) {
    let m: Match;
    try {
      m = make(data);
    } catch {
      menu();
      q(".board-start").prepend(
        t("This save cannot be opened.", "No se pudo abrir la partida."),
      );
      return;
    }
    clear();
    match = m;
    over = false;
    result = undefined;
    if (!restore) redo = [];
    delete root.dataset.engine;
    const o = data.options;
    if (o.mode !== "study") {
      Object.assign(options, settings(board, o));
      if (!isDaily) store(boardPrefs(id), options);
      if (store(slot, data) && data.classic) store(legacyKey(id), null);
    }
    warned = [false, false];
    lastClock = -1;
    flipped =
      !!board.rotate &&
      (o.mode === "cpu"
        ? data.side < 0
        : o.mode === "local" && o.rotate && m.position.turn < 0);
    threats = false;
    layout(root, m, flipped);
    const unbind = controls(root, action, move),
      untrace = dots ? drawLines(root, move) : undefined;
    dispose = () => {
      unbind();
      untrace?.();
    };
    render();
    notes([392, 494]);
    if (m.position.end) return finish(winner(id, m.position), m.position.end);
    run();
  }
  function render() {
    const m = match!;
    if (
      m.data.options.rotate &&
      m.data.options.mode === "local" &&
      orientationTurn !== m.position.turn
    ) {
      orientationTurn = m.position.turn;
      flipped = orientationTurn < 0;
    }
    paint(root, m, flipped, threats);
    if (dots) decorate(root, m);
    if (three) marks.decorate(root, m);
    q<HTMLButtonElement>("#redo").disabled = !redo.length;
  }
  function run() {
    if (!match || home || paused || over || !q(".board-pop").hidden) return;
    if (match.running) return;
    match.play();
    if (match.ai) think(match);
  }
  function popup(html: string, close = true) {
    stop();
    const el = q(".board-pop");
    q(".match-area").inert = true;
    el.hidden = false;
    el.innerHTML = `<section role="dialog" aria-modal="true">${html}${close ? btn("close", t("Back", "Volver")) : ""}</section>`;
    el.scrollTop = 0;
    el.querySelector("button")?.focus({ preventScroll: true });
  }
  function close() {
    brain.cancel();
    if (over) return ending();
    q(".board-pop").hidden = true;
    q(".board-pop").replaceChildren();
    q(".match-area").inert = false;
    run();
  }
  function tick() {
    const m = match;
    if (!m?.running) return false;
    if (m.tick()) {
      const opponent = -m.position.turn;
      finish(
        chess && !canMate(m.state as S, opponent) ? 0 : opponent,
        t("Time expired", "Se acabó el tiempo"),
      );
      return false;
    }
    if (m.clocks) {
      const seat = sideIndex(m.position.turn),
        ms = m.data.remaining[seat],
        left = Math.ceil(ms / 1000);
      if (left !== lastClock) {
        lastClock = left;
        const clock = q('[data-clock="' + seat + '"]');
        clock.textContent = timeLabel(ms);
        clock.classList.toggle("urgent", left <= 10);
        if (left <= 10 && !warned[seat]) {
          warned[seat] = true;
          notes([830]);
        }
      }
    }
    return true;
  }
  function finish(victor: number, reason: string) {
    if (over) return;
    const m = match!,
      d = m.data,
      o = d.options,
      study = o.mode === "study",
      win = o.mode === "cpu" && d.side === victor;
    stop();
    over = true;
    result = victor;
    if (!study) {
      if (o.mode === "local" && o.series > 1) {
        d.score ??= [0, 0];
        if (victor) d.score[sideIndex(victor)]++;
      }
      record(id, { ...d, victor, reason, date: Date.now() });
      if (
        tactics &&
        d.score &&
        Math.max(...d.score) < Math.ceil(o.series / 2)
      ) {
        const next = initialData({ ...o }, nonce(), d.side);
        next.score = [...d.score];
        store(slot, next);
      } else store(slot, null);
      if (win) {
        if (chess) {
          ctx.badge?.("chess-win");
          if (d.side < 0) ctx.badge?.("black-win");
          if (m.position.end && victor) ctx.badge?.("mate");
        }
        if (!d.usedHint && !d.undoCount) ctx.badge?.("unaided");
        ctx.badge?.("rival-" + profiles[board.levels[o.level]].name);
      }
      ctx.report?.({
        mode: o.mode,
        level: o.level,
        victor,
        steps: m.lines.length,
        seconds: Math.floor(d.seconds),
        hint: !!d.usedHint,
        undo: d.undoCount || 0,
      });
      ctx.boardResult?.(win, false);
    }
    if (three)
      marks.chime(
        ctx,
        o.sound,
        !victor ? "tie" : win || o.mode !== "cpu" ? "victory" : "loss",
      );
    else
      notes(
        !victor
          ? [330, 392]
          : win || o.mode === "local"
            ? [392, 494, 587]
            : [261, 311, 196],
      );
    ending(reason);
    if (club && m.position.end && !ctx.reducedMotion) {
      // Keep the final move readable. The result is committed synchronously.
      const layer = q(".board-pop");
      const section = layer.querySelector("section")!;
      if (tactics) section.inert = true;
      const reveal = layer.animate(
        [{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }],
        { duration: dots ? 460 : 680 },
      );
      if (tactics) {
        const unlock = () => {
          section.inert = false;
          if (section.isConnected && !home && !paused)
            section.querySelector("button")?.focus({ preventScroll: true });
        };
        reveal.finished.then(unlock, unlock);
      }
    }
  }
  let finalReason = "";
  function ending(reason = finalReason) {
    finalReason = reason;
    const m = match!,
      d = m.data,
      o = d.options;
    const score = d.score ? d.score.join(" – ") : "";
    const more = d.score && Math.max(...d.score) < Math.ceil(o.series / 2);
    popup(
      `<div class="eyebrow">${esc(sideLabels(id, reason, t))}</div><h2>${tactics && o.mode === "cpu" && result === d.side ? t("You win", "Ganaste") : result ? esc(player(m, result)) + t(" wins", " gana") : t("Draw", "Empate")}</h2>${dots ? summary(m) : three ? marks.resultPanel(m) : ""}<p>${tactics && score ? t("Series ", "Serie ") : ""}${score} ${chess && m.lines.length ? esc(m.lines.at(-1)!.text) + " · " : ""}${t("Moves", "Jugadas")} ${m.lines.length} · ${timeLabel(d.seconds * 1000)}</p><button id="restart" class="primary">${more ? t("Next round", "Siguiente ronda") : t("Rematch", "Revancha")}</button>${three && !isDaily && m.position.end && marks.retryPoint(m) !== undefined ? btn("second-chance", t("Replay the turning point", "Repetir jugada decisiva")) : ""}${btn("review", t("Review game", "Revisar partida"))}${chess ? btn("share", "PGN / FEN") : ""}${isDaily ? btn("share-daily", t("Copy result", "Copiar resultado")) : o.mode === "cpu" ? btn("switch", t("Switch sides", "Cambiar de lado")) : ""}${isDaily ? "" : btn("menu", tactics ? t("Main menu", "Menú principal") : t("New game", "Nueva partida"))}${btn("quit", t("Exit", "Salir"))}`,
      false,
    );
  }
  function think(m: Match) {
    const { options: o, remaining, turns, seed } = m.data;
    const ms = m.clocks
      ? Math.max(
          8,
          Math.min(
            remaining[sideIndex(m.position.turn)] * 0.1,
            profiles[board.levels[o.level]].ms,
          ),
        )
      : profiles[board.levels[o.level]].ms;
    const done = (c: Choice | null) => {
      if (match !== m || !tick()) return;
      const count = m.lines.length;
      // Backgammon searches a full turn. Resolve each checker through the
      // ordinary rules separately, retaining the plan until a pause or undo.
      const taps = c?.moves.slice() ?? [];
      if (id === "backgammon") planned = taps.splice(taps[0] === 26 ? 1 : 2);
      if (
        !c ||
        !taps.length ||
        !taps.every((v, i) => m.tap(v) === +(i === taps.length - 1))
      ) {
        ctx.report?.({ phase: "decision_failed", level: o.level });
        m.rewind(count);
        render();
        return popup(
          `<p>${t("The computer could not move.", "La computadora no pudo jugar.")}</p>${btn("close", t("Retry", "Reintentar"))}${btn("menu", t("New game", "Nueva partida"))}`,
          false,
        );
      }
      ctx.report?.({
        phase: "decision",
        level: o.level,
        elapsed: c.elapsed,
        depth: c.depth,
        nodes: c.nodes,
      });
      root.dataset.engine = c.engine || "ATS";
      commit(m);
    };
    if (planned.length) {
      plannedTimer = window.setTimeout(
        () =>
          done({ moves: planned, score: 0, nodes: 0, elapsed: 0, depth: 0 }),
        Math.min(ms, 215),
      );
      return;
    }
    const local = () =>
      brain.request(
        id,
        m.state,
        o.level,
        decisionSeed(id === "backgammon" ? nonce() : seed, turns.length),
        ms,
        done,
      );
    if (chess && o.level >= 5 && ms >= 90)
      uci.search(
        m.state as S,
        o.level,
        ms,
        (c) => {
          if (c) return done(c);
          ctx.report?.({ phase: "engine_fallback", level: o.level });
          local();
        },
        m.clocks ? Math.min(8000, ms * 4) : 8000,
      );
    else local();
  }
  function commit(m: Match) {
    redo = [];
    lastClock = -1;
    if (
      id === "draughts" &&
      m.lines.length > 1 &&
      m.lines.at(-2)?.who === m.lines.at(-1)?.who &&
      m.lines.at(-1)?.who === m.data.side &&
      m.data.options.mode === "cpu"
    )
      ctx.badge?.("jump-chain");
    render();
    if (chess && m.data.options.sound) {
      const capture = m.lines.at(-1)?.text.includes("x");
      ctx.audio.noise(
        capture ? 0.085 : 0.035,
        capture ? 0.14 : 0.09,
        capture ? 1500 : 2450,
      );
    }
    if (three) marks.moveSound(ctx, root, m);
    else if (dots) feedback(root, m, ctx);
    else if (!chess || !m.position.end) sound(m, notes);
    if (!ctx.reducedMotion) animate(root, m);
    if (m.position.end) return finish(winner(id, m.position), m.position.end);
    persist();
    if (m.ai) {
      if (chess && claimable(m.state as S))
        return finish(0, t("Draw claimed", "Tablas reclamadas"));
      think(m);
    }
  }
  function move(i: number, from?: number) {
    const m = match;
    if (!m || m.ai || !tick()) return;
    if (
      from !== undefined &&
      (!board.drag ||
        m.position.take ||
        m.position.remaining ||
        m.position.promote >= 0 ||
        m.position.choice >= 0)
    )
      return;
    brain.cancel();
    if (from !== undefined && m.position.pick !== from) {
      const r = m.tap(from);
      if (r > 0) {
        m.rewind(m.lines.length - 1);
        return;
      }
      if (r < 0) return;
    }
    const r = m.tap(i);
    if (r === 1) return commit(m);
    if (three && r < 0) marks.chime(ctx, m.data.options.sound, "miss");
    else if (r < 0) notes([180]);
    else notes([395]);
    render();
  }
  function action(a: string) {
    const m = match!;
    if (home || paused || !m) return;
    const d = m.data,
      o = d.options,
      s = m.position;
    if (m.running && !tick()) return;
    const resign = btn("resign", t("Resign", "Rendirse"));
    switch (a) {
      case "close":
        return close();
      case "menu":
        if (club && !over) {
          q(".board-pop").hidden = true;
          q(".board-pop").replaceChildren();
          q(".match-area").inert = false;
          return showHome();
        }
        return menu();
      case "quit":
        ctx.quit?.();
        return;
      case "switch":
      case "restart": {
        if (isDaily) return begin(dailyRun());
        const fresh = initialData(
          { ...o },
          nonce(),
          a === "switch" ? -d.side : d.side,
        );
        if (d.score && Math.max(...d.score) < Math.ceil(o.series / 2))
          fresh.score = [...d.score];
        if (o.mode === "study") fresh.origin = d.origin;
        return begin(fresh);
      }
      case "undo": {
        if (o.mode === "cpu" && !o.hints) return;
        if (m.pending.length) {
          m.resetSelection();
          render();
          return;
        }
        let i = m.lines.length - 1;
        while (i >= 0 && o.mode === "cpu" && m.lines[i].who !== d.side) i--;
        if (i < 0) return;
        stop();
        redo.push(structuredClone(d));
        m.rewind(i);
        d.undoCount = (d.undoCount || 0) + 1;
        render();
        persist();
        return run();
      }
      case "redo": {
        const next = redo.pop();
        if (next) {
          next.undoCount = d.undoCount;
          next.usedHint = d.usedHint;
          begin(next, true);
        }
        return;
      }
      case "flip":
        flipped = !flipped;
        return render();
      case "rules":
        return popup(
          `<div class="rule-sheet"><h2>${esc(title)}</h2><p>${t(...m.rules.help)}</p>${dots ? "<p>" + t("Drag between adjacent dots or select a line with the arrow keys and Enter. Practice chains under Training.", "Arrastra entre puntos vecinos o elige un lado con las flechas y Enter. Practica cadenas en Entrenar.") + "</p>" : ""}</div>`,
        );
      case "more":
        return popup(
          `<h2>${esc(title)}</h2>${isDaily ? "" : btn("menu", club ? t("Main menu", "Menú principal") : t("New game / Settings", "Nueva partida / Ajustes")) + btn("review", t("Review game", "Revisar partida"))}${chess ? btn("share", "PGN / FEN") : ""}${chess && o.hints ? btn("threats", t("Toggle threats", "Mostrar u ocultar amenazas")) : ""}${o.mode !== "study" ? resign + btn("draw", chess && claimable(m.state as S) ? t("Claim draw", "Reclamar tablas") : t("Offer draw", "Ofrecer empate")) : ""}${btn("quit", t("Save and exit", "Guardar y salir"))}`,
        );
      case "draw":
        if (chess && claimable(m.state as S))
          return finish(0, t("Draw claimed", "Tablas reclamadas"));
        if (o.mode === "cpu" && chess && !m.ai && m.lines.length >= 20) {
          // Accept a quiet, equal endgame only after a fresh independent search.
          popup(
            `<p>${t("Considering the offer…", "Evaluando la propuesta…")}</p>`,
          );
          brain.request(id, m.state, 4, 31, 340, (c) => {
            if (c && Math.abs(c.score) <= 30 && (m.state as S).quiet >= 8)
              return finish(0, t("Draw by agreement", "Empate acordado"));
            popup(`<p>${t("Opponent declined.", "El rival no acepta.")}</p>`);
          });
          return;
        }
        if (o.mode === "cpu")
          return popup(
            `<p>${t("Opponent declined.", "El rival no acepta.")}</p>`,
          );
        return popup(btn("agree", t("Accept draw", "Aceptar empate")));
      case "agree":
        return finish(0, t("Draw by agreement", "Empate acordado"));
      case "resign":
        return popup(
          `<h2>${t("Resign this game?", "¿Abandonar la partida?")}</h2>${btn("confirm", t("Resign", "Rendirse"))}`,
        );
      case "confirm": {
        const v = o.mode === "cpu" ? -d.side : -s.turn;
        return finish(
          chess && !canMate(m.state as S, v) ? 0 : v,
          t("Resignation", "Abandono"),
        );
      }
      case "second-chance": {
        if (!three || isDaily || !over) return;
        const point = marks.retryPoint(m);
        if (point === undefined) return;
        clear();
        dispose = mountArena(root, ctx, o.sound, menu, point);
        return;
      }
      case "review":
        return openReview(m);
      case "threats":
        if (!chess) return openReview(m);
        threats = !threats;
        render();
        return close();
      case "suggest": {
        if (m.ai || m.pending.length || (!o.hints && o.mode === "cpu")) return;
        d.usedHint = true;
        persist();
        q(".readout strong").textContent = t("Analyzing…", "Analizando…");
        brain.request(id, m.state, board.levels.length - 1, 51, 500, (c) => {
          if (!c) {
            render();
            return;
          }
          const steps = id === "backgammon" ? c.moves.slice(0, 2) : c.moves;
          q(".readout strong").textContent = chess
            ? hintText(m.state as S, c, t)
            : three
              ? marks.hintText(m, steps[0])
              : dots
                ? hint(m.position.b, steps[0], t)
                : t("Try ", "Prueba ") + moveLabel(id, steps, t);
          for (const i of steps)
            root
              .querySelector('[data-move="' + i + '"]')
              ?.classList.add(
                "suggested",
                steps.length > 1 && i === steps[0]
                  ? "suggested-start"
                  : "suggested-end",
              );
          if (chess) {
            const meter = q(".score-meter");
            meter.hidden = false;
            meter.title = t("ATS estimate", "Estimación ATS");
            q(".score-meter span").style.width =
              50 + 47 * Math.tanh((c.score * m.state.turn) / 480) + "%";
          }
        });
        return;
      }
      case "share":
      case "export":
      case "fen": {
        const format = a === "fen" ? "fen" : "pgn";
        popup(
          `<h2>${format.toUpperCase()}</h2><textarea readonly aria-label="${format}">${esc(exportText(m, format, result))}</textarea>${btn("copy", t("Copy", "Copiar"))}${btn(format === "fen" ? "share" : "fen", format === "fen" ? "PGN" : "FEN")}${btn("download", t("Download", "Descargar"))}`,
        );
        return;
      }
      case "share-daily": {
        const text =
          "ATS Daily · " +
          title +
          " · " +
          (result === d.side
            ? t("I beat Pip", "Vencí a Pip")
            : result
              ? t("Pip won", "Ganó Pip")
              : t("Draw", "Empate")) +
          " · " +
          timeLabel(d.seconds * 1000) +
          "\n" +
          location.origin +
          location.pathname +
          "?daily=" +
          ctx.dailyDay;
        popup(
          `<textarea readonly>${esc(text)}</textarea>${btn("copy", t("Copy", "Copiar"))}`,
        );
        return;
      }
      case "copy": {
        const node = q<HTMLTextAreaElement>("textarea");
        node.select();
        navigator.clipboard?.writeText(node.value).catch(() => node.select());
        return;
      }
      case "download": {
        const node = q<HTMLTextAreaElement>("textarea"),
          link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([node.value], { type: "text/plain" }),
        );
        link.download = "ats-" + id + "." + node.ariaLabel;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 5000);
        return;
      }
    }
  }
  function blur() {
    if (match?.running) {
      tick();
      stop();
      persist();
    }
  }
  const panel = club
    ? clubPanel(
        t,
        showHome,
        () => {
          if (!match) return;
          const d = match.data;
          const fresh = isDaily
            ? dailyRun()
            : initialData(settings(board, d.options), nonce(), d.side);
          if (d.origin) fresh.origin = d.origin;
          if (d.score) fresh.score = [...d.score];
          begin(fresh);
        },
        () => !!match && !over && !home,
        three ? "marksHome" : dots ? "dotsHome" : "chessHome",
      )
    : undefined;
  window.addEventListener("blur", blur);
  window.addEventListener("focus", run);
  window.addEventListener("pagehide", blur);
  return {
    start() {
      if (__ROOMS__ && new URLSearchParams(location.search).has("boardRoom"))
        return room();
      if (isDaily) {
        const old = load(id, slot);
        return begin(
          !ctx.restart &&
            old &&
            old.dailyDay === ctx.dailyDay &&
            old.seed === ctx.seed
            ? old
            : dailyRun(),
        );
      }
      if (ctx.restart)
        return begin(initialData(settings(board, options), nonce()));
      const d = load(id) ?? legacy();
      if (d?.turns.length) return begin(d);
      menu();
    },
    update() {
      if (match?.running) tick();
    },
    draw() {},
    resize() {},
    panel,
    pause() {
      paused = true;
      blur();
      if (panel) adaptLegacyPause(hud, panel);
    },
    resume() {
      paused = false;
      run();
    },
    destroy() {
      clear();
      brain.close();
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", run);
      window.removeEventListener("pagehide", blur);
    },
    snapshot: () => match?.position ?? {},
  };
}
