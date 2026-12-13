import { moves } from "../../classics/rules/draughts";
import { targets, lines, paths } from "../../classics/rules/mill";
import { sow } from "../../classics/rules/oware";
import { home, reach as hops } from "../../classics/rules/halma";
import { corners, reach as slide } from "../../classics/rules/tafl";
import { offset } from "../../classics/network";
import { crossing, gameRules, winner, type Position } from "./games";
import { select, type Policy } from "./engine";

const center = (i: number, w: number, h = w) =>
  Math.min(i % w, w - 1 - (i % w)) +
  Math.min(Math.floor(i / w), h - 1 - Math.floor(i / w));
const count = (b: number[], turn: number) =>
  b.reduce((n, v) => n + Number(v === turn), 0);
function destinations<S extends Position>(
  s: S,
  reach: (s: S, a: number) => number[],
) {
  const result: number[][] = [];
  for (let i = 0; i < s.b.length; i++)
    if (s.b[i] * s.turn > 0) {
      for (const j of reach(s, i)) result.push(select(s, i, j));
    }
  return result;
}
type Board<ID extends keyof typeof gameRules> = ReturnType<
  (typeof gameRules)[ID]["init"]
>;
const draughts: Policy<Board<"draughts">> = {
  rules: gameRules.draughts,
  winner: (s) => winner("draughts", s),
  tactical: (s) => moves(s).some((m) => m.j >= 0),
  legal: (s) => moves(s).map((m) => select(s, m.a, m.b)),
  evaluate(s, level) {
    let score = 0;
    for (let i = 0; i < 64; i++)
      if (s.b[i]) {
        const turn = Math.sign(s.b[i]),
          king = Math.abs(s.b[i]) === 2;
        const advance = turn === 1 ? 7 - (i >> 3) : i >> 3;
        const progress = king
          ? 0
          : advance * 3 + (advance === 6 ? 11 : advance === 0 ? 8 : 0);
        score +=
          turn *
          ((king ? 178 : 100) + progress + center(i, 8) * (king ? 3 : 1));
      }
    if (level >= 2 && s.quiet > 0 && Math.abs(score) > 65) {
      // Encourage the materially stronger side to approach a lone king
      // instead of shuffling forever around the four centre squares.
      const better = Math.sign(score);
      let nearest = 8,
        enemies = 0;
      for (let i = 0; i < 64; i++)
        if (s.b[i] * better < 0) {
          enemies++;
          for (let j = 0; j < 64; j++)
            if (s.b[j] * better > 0) {
              nearest = Math.min(
                nearest,
                Math.max(
                  Math.abs((i % 8) - (j % 8)),
                  Math.abs((i >> 3) - (j >> 3)),
                ),
              );
            }
        }
      if (enemies <= 3) score += better * (8 - nearest) * 6;
    }
    if (level >= 1) {
      const options = moves(s);
      if (options[0]?.j >= 0) score += s.turn * (level === 1 ? 63 : 31);
      score += s.turn * options.length * 2;
    }
    return score;
  },
  depth: [1, 2, 3, 5, 8],
  noise: [145, 65, 28, 9, 0],
  key: (s) => [s.turn, s.chain ? s.pick : -1, s.quiet, ...s.b].join(","),
};

const mill: Policy<Board<"mill">> = {
  rules: gameRules.mill,
  winner: (s) => winner("mill", s),
  legal: (s) =>
    s.remaining || s.take
      ? targets(s, -1).map((i) => [i])
      : destinations(s, targets),
  evaluate(s, level) {
    let score = 0;
    const mobility = [0, 0];
    for (let i = 0; i < 49; i++) {
      const sign = s.b[i];
      if (!sign) continue;
      score += sign * (130 + paths[i].length * 3);
      for (const j of paths[i]) if (!s.b[j]) mobility[+(sign < 0)]++;
    }
    const threats = new Set<number>();
    for (const line of lines) {
      const sum = line.reduce((v, j) => v + s.b[j], 0);
      if (Math.abs(sum) === 3) score += Math.sign(sum) * 16;
      if (Math.abs(sum) !== 2) continue;
      const sign = Math.sign(sum);
      const gap = line.find((i) => s.b[i] === 0)!;
      const reachable =
        s.remaining ||
        count(s.b, sign) === 3 ||
        paths[gap].some((i) => s.b[i] === sign && !line.includes(i));
      score += sign * (reachable ? (sign === s.turn ? 49 : 26) : 7);
      if (reachable) {
        const key = (gap + 1) * sign;
        if (threats.has(key)) score += sign * 14;
        threats.add(key);
      }
    }
    if (!s.remaining && level > 0) score += (mobility[0] - mobility[1]) * 3;
    if (level >= 2) {
      // An occupied junction can shuttle between two ready mills.
      for (const [pos, dests] of paths.entries()) {
        const sign = s.b[pos];
        if (!sign) continue;
        const forks = dests.filter((j) => threats.has((j + 1) * sign)).length;
        if (forks > 1) score += sign * 18;
      }
    }
    if (s.take) score += s.turn * 115;
    return score;
  },
  depth: [1, 2, 3, 4, 6],
  noise: [160, 96, 58, 24, 0],
  key: (s) => [s.turn, s.remaining, +s.take, s.quiet, ...s.b].join(","),
};

const oware: Policy<Board<"oware">> = {
  rules: gameRules.oware,
  winner: (s) => winner("oware", s),
  legal: (s) => s.b.flatMap((v, i) => (v && sow(s.b, i, s.turn) ? [[i]] : [])),
  evaluate(s, level) {
    let score = (s.score[0] - s.score[1]) * 100;
    let best = 0;
    for (let i = 0; i < 12; i++) {
      const team = i < 6 ? 1 : -1;
      const n = s.b[i];
      if (!n) continue;
      score +=
        team *
        (8 +
          Math.min(6, n) * 2 +
          (n >= 12 ? 16 : 0) -
          (n === 1 || n === 2 ? 6 : 0));
      if (level > 0 && team === s.turn)
        best = Math.max(best, sow(s.b, i, s.turn)?.points || 0);
    }
    return score + s.turn * best * (level === 1 ? 60 : 32);
  },
  depth: [1, 2, 4, 6, 9],
  noise: [265, 142, 55, 16, 0],
};

const halma: Policy<Board<"halma">> = {
  rules: gameRules.halma,
  winner: (s) => winner("halma", s),
  legal(s) {
    const moves = destinations(s, hops);
    // Forward and multi-hop arrivals first for better pruning.
    const gain = (m: number[]) =>
      distance(m[1] === undefined ? s.pick : m[0], s.turn) -
      distance(m.at(-1)!, s.turn);
    return moves.sort((a, b) => gain(b) - gain(a));
  },
  evaluate(s, level) {
    let score = 0;
    for (let i = 0; i < 64; i++) {
      const sign = s.b[i];
      if (!sign) continue;
      const dist = distance(i, sign);
      score +=
        sign *
        (home(i) === -sign
          ? // Fill the deepest holes before occupying the entrances.
            level < 2
            ? 38
            : 29 - dist * (level === 4 ? 12 : 7)
          : -dist * 9 - (dist * dist) / 2 - Math.abs((i % 8) - (i >> 3)) * 2);
      if (level >= 2 && dist > 2) {
        let best = 0,
          arrivals = 0;
        for (const j of hops({ ...s, turn: sign }, i)) {
          best = Math.max(best, dist - distance(j, sign));
          if (home(j) === -sign) arrivals++;
        }
        score +=
          sign *
          (best * (level === 4 ? 5 : 3) +
            (level >= 3 ? Math.min(2, arrivals) * 4 : 0));
      }
    }
    return score;
  },
  depth: [1, 2, 2, 3, 4],
  noise: [54, 29, 18, 9, 0],
};
function distance(i: number, turn: number) {
  const d = (i % 8) + (i >> 3);
  return turn > 0 ? d : 14 - d;
}

const tafl: Policy<Board<"tafl">> = {
  rules: gameRules.tafl,
  winner: (s) => winner("tafl", s),
  legal: (s) => destinations(s, slide),
  evaluate(s, level) {
    const king = s.b.indexOf(2);
    if (king < 0) return -9999;
    const escape = slide(s, king);
    const routes = escape.filter((i) => corners.includes(i)).length;
    let score = routes * (s.turn === 1 ? 1400 : 240) + escape.length * 9;
    const kx = king % 7,
      ky = Math.floor(king / 7);
    score += 20 * (6 - center(king, 7));
    // A clear lane from the king to an edge prepares the next escape.
    for (const j of escape)
      if (j < 7 || j >= 42 || j % 7 === 0 || j % 7 === 6) score += 24;
    for (let i = 0; i < 49; i++) {
      const v = s.b[i];
      if (!v || v === 2) continue;
      const dx = Math.abs((i % 7) - kx),
        dy = Math.abs(Math.floor(i / 7) - ky);
      if (v === -1) {
        score -= 88 + Math.max(0, 7 - dx - dy) * 4;
        if (dx + dy === 1) score -= 32;
        if (center(i, 7) === 1) score -= 8;
      } else score += 119 + Math.max(0, 5 - dx - dy) * 5;
    }
    if (level > 0) {
      for (const [x, y] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        const a = offset(king, x, y, 7),
          b = offset(king, -x, -y, 7);
        if (a < 0 || b < 0 || s.b[b]) continue;
        if (s.b[a] === -1 || (!s.b[a] && (corners.includes(a) || a === 24))) {
          if (
            s.turn === -1 &&
            s.b.some((v, j) => v === -1 && j !== a && slide(s, j).includes(b))
          )
            score -= 750;
        }
      }
    }
    return score;
  },
  depth: [1, 2, 3, 4, 5],
  noise: [210, 108, 64, 35, 0],
};

function intersections(
  id: "alquerque" | "fanorona",
): Policy<Board<"alquerque">> {
  const fan = id === "fanorona",
    w = fan ? 9 : 5;
  const { choices, rules } = crossing[id];
  return {
    rules,
    winner: (s) => winner(id, s),
    legal(s) {
      const options = choices(s);
      const list: number[][] = [];
      for (const m of options) {
        const branch = m.back ? 102 : 101;
        if (s.choice >= 0) {
          if (m.a === s.pick && m.b === s.choice) list.push([branch]);
          continue;
        }
        const taps = select(s, m.a, m.b);
        if (
          fan &&
          options.some((n) => n.a === m.a && n.b === m.b && m.back !== n.back)
        )
          taps.push(branch);
        list.push(taps);
      }
      if (fan && s.choice < 0 && s.trail.length) list.push([100]);
      return list;
    },
    evaluate(s, level) {
      let score = 0;
      for (let i = 0; i < s.b.length; i++) {
        const v = s.b[i];
        if (!v) continue;
        score += v * (100 + center(i, w, 5) * 3 + (i % 2 === 0 ? 7 : 0));
      }
      if (level >= 1) {
        const options = choices(s);
        const capture = options.reduce((n, m) => Math.max(n, m.take.length), 0);
        score +=
          s.turn *
          (Math.min(14, options.length) * 2 +
            capture * (level === 1 ? 54 : 36));
      }
      return score;
    },
    depth: fan ? [1, 1, 3, 4, 5] : [1, 2, 3, 5, 7],
    noise: [155, 90, 42, 16, 0],
    key: (s) =>
      [s.turn, s.quiet, s.last, s.pick, s.choice, ...s.b, ...s.trail].join(","),
  };
}

export const strategies = {
  draughts,
  mill,
  oware,
  halma,
  tafl,
  alquerque: intersections("alquerque"),
  fanorona: intersections("fanorona"),
};
