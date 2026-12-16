import {
  range,
  shuffle,
  random,
  initial,
  button,
  grid,
  type Rules,
  SETUP,
} from "./table";
import type { Copy } from "../kit/core";

type Pair = [number, number]; // Smaller cell first.
export type Layout = {
  size: number;
  boxRows?: number;
  holes: [number, number, number];
  signs?: number;
  // Optional free entry changes player input only. Generation still enforces uniqueness.
  freeEntry?: boolean;
  help: [string, string];
};
const levels: [string, string][] = [
  ["Easy", "Fácil"],
  ["Medium", "Medio"],
  ["Hard", "Difícil"],
];
export const NOTES = 101,
  HINT = 102,
  LEVEL = 110;
export function latin({
  size: n,
  boxRows,
  holes,
  signs,
  help,
  freeEntry = false,
}: Layout) {
  const cells = range(n * n),
    numbers = range(n).map((i) => i + 1),
    base = cells.length;
  const row = (i: number) => Math.floor(i / n),
    col = (i: number) => i % n;
  const boxCols = boxRows ? n / boxRows : undefined;
  const group = (i: number) =>
    boxRows && boxCols
      ? Math.floor(row(i) / boxRows) * n + Math.floor(col(i) / boxCols)
      : i;
  const peers = cells.map((i) =>
    cells.filter(
      (j) =>
        i !== j &&
        (row(i) === row(j) || col(i) === col(j) || group(i) === group(j)),
    ),
  );
  const mask = (b: number[], i: number, pairs: Pair[]) => {
    let bits = (1 << n) - 1;
    for (const j of peers[i]) if (b[j]) bits &= ~(1 << (b[j] - 1));
    for (const [a, z] of pairs) {
      if (i === a) bits &= (1 << ((b[z] || n) - 1)) - 1;
      if (i === z) bits &= ~((1 << (b[a] || 1)) - 1);
    }
    return bits;
  };
  function solutions(b: number[], pairs: Pair[] = [], limit = 2): number {
    if (
      b.length !== base ||
      b.some(
        (v, i) =>
          v !== 0 &&
          (!numbers.includes(v) || !(mask(b, i, pairs) & (1 << (v - 1)))),
      )
    )
      return 0;
    function walk(cap: number): number {
      let at = -1,
        choices = 0,
        min = n + 1;
      for (const i of cells)
        if (!b[i]) {
          const bits = mask(b, i, pairs);
          if (!bits) return 0;
          let count = 0;
          for (let m = bits; m; m &= m - 1) count++;
          if (count < min) {
            min = count;
            choices = bits;
            at = i;
            if (min === 1) break;
          }
        }
      if (at < 0) return 1;
      let total = 0;
      for (let m = choices; m && total < cap; m &= m - 1) {
        b[at] = 32 - Math.clz32(m & -m);
        total += walk(cap - total);
        b[at] = 0;
      }
      return total;
    }
    return walk(limit);
  }
  function build(seed: number, level = 1) {
    const rand = random(seed);
    const perm = (width: number) =>
      shuffle(range(n / width), rand).flatMap((a) =>
        shuffle(range(width), rand).map((x) => width * a + x),
      );
    // Keep the exact permutation and removal order used by existing 9×9 saves.
    const rows = perm(boxRows ?? n),
      cols = perm(boxCols ?? n),
      values = shuffle(numbers.slice(), rand);
    const solution = cells.map((i) => {
      const y = rows[row(i)];
      return values[
        ((boxCols ?? 1) * y +
          (boxRows ? Math.floor(y / boxRows) : 0) +
          cols[col(i)]) %
          n
      ];
    });
    const pairs: Pair[] = [];
    if (signs) {
      const edges: Pair[] = [];
      for (const i of cells)
        for (const j of [i + 1, i + n])
          if (j < base && (j === i + n || row(i) === row(j)))
            edges.push(solution[i] < solution[j] ? [i, j] : [j, i]);
      pairs.push(...shuffle(edges, rand).slice(0, signs));
    }
    const board = solution.slice();
    let remove = holes[level];
    for (const i of shuffle(cells.slice(), rand)) {
      board[i] = 0;
      if (solutions(board, pairs) !== 1) board[i] = solution[i];
      else if (!--remove) break;
    }
    return { board, solution, pairs };
  }
  function init(seed: number, level = 1) {
    const { board, solution, pairs } = build(seed, level);
    return {
      ...initial(),
      given: board,
      b: board.slice(),
      pick: board.indexOf(0),
      seed,
      level,
      solution,
      pairs,
      pencil: false,
      marks: cells.map(() => 0),
      hints: 0,
    };
  }
  type Puzzle = ReturnType<typeof init>;
  const label = (i: number, t: Copy) =>
    t("Row ", "Fila ") +
    (row(i) + 1) +
    t(" column ", " columna ") +
    (col(i) + 1);
  function cell(s: Puzzle, i: number, t: Copy) {
    const v = s.b[i],
      active = i === s.pick,
      marked = numbers.filter((d) => s.marks[i] & (1 << (d - 1)));
    let description =
      label(i, t) +
      " " +
      (v ||
        (marked.length
          ? t("notes ", "notas ") + marked.join(", ")
          : t("empty", "vacía")));
    let icons = "";
    for (const [a, z] of s.pairs) {
      if (i !== a && i !== z) continue;
      const other = i === a ? z : a;
      description +=
        (i === a
          ? t(", less than ", ", menor que ")
          : t(", greater than ", ", mayor que ")) + label(other, t);
      if (i < other)
        icons += `<i aria-hidden="true" class="compare ${other === i + n ? "down" : ""}">${i === a ? "&lt;" : "&gt;"}</i>`;
    }
    const cls = [
      s.given[i] ? "given" : "edit",
      active ? "chosen" : peers[s.pick].includes(i) ? "peer" : "",
      boxCols && (col(i) + 1) % boxCols === 0 && col(i) !== n - 1
        ? "right-line"
        : "",
      boxRows && (row(i) + 1) % boxRows === 0 && row(i) !== n - 1
        ? "lower-line"
        : "",
    ].join(" ");
    const content = v
      ? String(v)
      : marked.length
        ? `<span class="candidates">${numbers.map((d) => "<span>" + (marked.includes(d) ? d : "") + "</span>").join("")}</span>`
        : "";
    return button(
      i,
      content + icons,
      cls,
      description,
      `data-value="${v}" aria-pressed="${active}"`,
    );
  }
  const rules: Rules<Puzzle> = {
    init,
    help,
    setLevel: (level) => LEVEL + level,
    key(key) {
      if (key === "Delete" || key === "Backspace") return base;
      if (key.toLowerCase() === "n") return NOTES;
      if (/^[1-9]$/.test(key) && +key <= n) return base + Number(key);
    },
    play(s, i, t) {
      if (i >= LEVEL && i < LEVEL + levels.length && !s.steps) {
        Object.assign(s, init(s.seed, i - LEVEL));
        return SETUP;
      }
      if (i === NOTES) {
        s.pencil = !s.pencil;
        return 0;
      }
      if (i >= 0 && i < base) {
        if (s.given[i]) return -1;
        s.pick = i;
        return 0;
      }
      const hint = i === HINT;
      if (hint) {
        const wrong = s.b.findIndex((v, j) => v && v !== s.solution[j]);
        if (wrong >= 0) s.pick = wrong;
        else if (s.b[s.pick]) s.pick = s.b.indexOf(0);
        if (s.pick < 0) return -1;
      }
      const k = s.pick,
        d = hint ? s.solution[k] : i - base;
      if (d < 0 || d > n || s.given[k]) return -1;
      const bit = 1 << (d - 1);
      if (!freeEntry && d && !(mask(s.b, k, s.pairs) & bit)) {
        // A misplaced value can block a hint. Remove it before revealing another.
        if (hint) {
          s.b[k] = 0;
          s.hints++;
          return 1;
        }
        return -1;
      }
      if (s.pencil && d && !hint) {
        if (s.b[k]) return -1;
        s.marks[k] ^= bit;
        return 1;
      }
      if (s.b[k] === d && !s.marks[k]) return -1;
      if (hint) s.hints++;
      s.marks[k] = 0;
      s.b[k] = d;
      // Only cross out the digit just written. Other pencil marks are private guesses.
      if (d)
        for (const j of peers[k])
          s.marks[j] &= freeEntry ? ~bit : mask(s.b, j, s.pairs);
      if (!s.b.includes(0)) {
        if (s.b.every((value, index) => value === s.solution[index]))
          s.end = t("Grid solved", "Cuadrícula resuelta");
      } else if (d)
        for (let step = 1; step < base; step++) {
          const j = (k + step) % base;
          if (!s.b[j]) {
            s.pick = j;
            break;
          }
        }
      return 1;
    },
    hint: (s, t) =>
      s.b.filter((v) => !v).length +
      t(" left", " pendientes") +
      (s.hints ? " · " + t("Hints ", "Pistas ") + s.hints : ""),
    view(s, t) {
      const levelBar = !s.steps
        ? `<div class="levels">${levels.map((name, j) => button(LEVEL + j, t(...name), "", "", `aria-pressed="${s.level === j}"`)).join("")}</div>`
        : `<div class="level-meter">${t(...levels[s.level])}<progress aria-label="${t("Filled", "Rellenas")}" max="${base}" value="${s.b.filter(Boolean).length}"></progress></div>`;
      return (
        levelBar +
        grid(
          n,
          cells.map((i) => cell(s, i, t)).join(""),
          "digits" + (signs ? " comparisons" : ""),
        ) +
        `<div class="digit-keys">${numbers.map((d) => button(base + d, String(d), s.marks[s.pick] & (1 << (d - 1)) ? "marked" : "")).join("")}</div>` +
        `<div class="helpers">${button(NOTES, t("Notes", "Notas"), "", "", `aria-pressed="${s.pencil}"`)}${button(base, t("Erase", "Borrar"))}${button(HINT, t("Hint", "Pista"))}</div>`
      );
    },
  };
  return { rules, build, solutions };
}
