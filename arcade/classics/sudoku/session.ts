import type { Copy } from "../../kit/core";
import { HINT, LEVEL, NOTES } from "../latin";
import { SETUP } from "../table";
import type { Puzzle, SudokuRules } from "./logic";

// A history entry is one edit, including its selection and pencil mode.
// Restoring a snapshot also restores candidates cleared from neighboring cells.
export function session(
  rules: SudokuRules,
  t: Copy,
  key: string,
  seed: number,
  level?: number,
  locked = false,
  reset = false,
) {
  let s: Puzzle,
    restored = false,
    usedHelp = false;
  type Step = { before: Puzzle; after: Puzzle; commands: number[] };
  const undo: Step[] = [],
    redo: Step[] = [];
  let log: number[] = [],
    committedPencil = false;
  function execute(move: number, legacy = false) {
    if ((move >= 0 && move < s.b.length) || move === NOTES)
      return rules.play(s, move, t);
    const before = structuredClone(s);
    const result = rules.play(s, move, t);
    if (result === SETUP) {
      committedPencil = false;
      log = [move];
      undo.length = redo.length = 0;
    } else if (result === 1) {
      // Old compact logs can rely on Latin's auto-advance. New edits always
      // record the cell explicitly so a digit never moves the cursor.
      if (!legacy && move !== HINT) s.pick = before.pick;
      s.steps++;
      const commands = [before.pick, move];
      if (before.pencil !== committedPencil) commands.unshift(NOTES);
      committedPencil = s.pencil;
      if (move === HINT) usedHelp = true;
      log.push(...commands);
      undo.push({ before, after: structuredClone(s), commands });
      if (undo.length > 100) undo.shift();
      redo.length = 0;
    }
    return result;
  }
  function start() {
    s = rules.init(seed);
    committedPencil = false;
    log = [];
    undo.length = redo.length = 0;
    usedHelp = false;
    if (level !== undefined) execute(LEVEL + level);
  }
  start();
  try {
    const data = reset ? null : JSON.parse(localStorage.getItem(key) || "null");
    if (
      data &&
      Number.isSafeInteger(data.seed) &&
      (!locked || data.seed === seed) &&
      Array.isArray(data.log) &&
      data.log.length <= 8000
    ) {
      s = rules.init(data.seed);
      log = [];
      for (const i of data.log) {
        if (
          !Number.isInteger(i) ||
          i < 0 ||
          i > LEVEL + 2 ||
          (i >= LEVEL && log.length > 0) ||
          execute(i, data.pick === undefined) < 0 ||
          s.end
        )
          throw Error("Invalid grid");
      }
      if (locked && level !== undefined && level !== s.level) start();
      else {
        restored = true;
        usedHelp ||= data.help === true;
        if (Number.isInteger(data.pick) && s.given[data.pick] === 0)
          s.pick = data.pick;
        if (typeof data.pencil === "boolean") s.pencil = data.pencil;
      }
    }
  } catch {
    start();
  }
  function save() {
    try {
      if (s.end) localStorage.removeItem(key);
      else
        localStorage.setItem(
          key,
          JSON.stringify({
            seed: s.seed,
            log,
            committedMoves: s.steps,
            pick: s.pick,
            pencil: s.pencil,
            help: usedHelp,
          }),
        );
      return true;
    } catch {
      return false;
    }
  }
  return {
    restored,
    get state() {
      return s;
    },
    get assisted() {
      return usedHelp;
    },
    assist() {
      usedHelp = true;
    },
    save,
    execute,
    get undoable() {
      return !!undo.length;
    },
    get redoable() {
      return !!redo.length;
    },
    history(forward: boolean) {
      const step = (forward ? redo : undo).pop();
      if (!step) return;
      if (step.commands.includes(NOTES)) committedPencil = !committedPencil;
      if (forward) log.push(...step.commands);
      else log.length -= step.commands.length;
      s = structuredClone(forward ? step.after : step.before);
      (forward ? undo : redo).push(step);
    },
  };
}
export type Run = ReturnType<typeof session>;
