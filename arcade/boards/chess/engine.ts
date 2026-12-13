import {
  apply,
  check,
  dead,
  init,
  legal,
  position,
  type Move,
  type S,
} from "../../classics/rules/chess";
import { random } from "../../classics/table";

// The seven profiles have independent depth, quiescence, candidate and loss
// ceilings. They describe this engine's play, not calibrated chess ratings.
export const levels = [
  {
    name: "Pip",
    depth: 1,
    quiet: 0,
    nodes: 160,
    chance: 0.75,
    loss: 330,
    pool: 8,
  },
  {
    name: "Luna",
    depth: 1,
    quiet: 2,
    nodes: 520,
    chance: 0.53,
    loss: 180,
    pool: 6,
  },
  {
    name: "Bolt",
    depth: 2,
    quiet: 2,
    nodes: 2200,
    chance: 0.33,
    loss: 130,
    pool: 5,
  },
  {
    name: "Sage",
    depth: 3,
    quiet: 3,
    nodes: 6200,
    chance: 0.19,
    loss: 78,
    pool: 4,
  },
  {
    name: "Nova",
    depth: 4,
    quiet: 4,
    nodes: 16000,
    chance: 0.11,
    loss: 48,
    pool: 3,
  },
  {
    name: "Orion",
    depth: 5,
    quiet: 5,
    nodes: 36000,
    chance: 0.05,
    loss: 24,
    pool: 2,
  },
  {
    name: "Singularity",
    depth: 7,
    quiet: 6,
    nodes: 95000,
    chance: 0,
    loss: 0,
    pool: 1,
  },
];
export const pieceValue = [0, 100, 320, 334, 510, 940, 20000];
export const MATE = 30000;
const INF = MATE + 1;
const center = (sq: number) =>
  Math.abs(2 * (sq & 7) - 7) + Math.abs(2 * (sq >> 3) - 7);
const promotion = (s: S, m: Move) =>
  Math.abs(s.b[m.a]) === 1 && (m.b < 8 || m.b >= 56);
type Candidate = { move: Move; promo: number; rank: number };
function taps({ move: m, promo }: Candidate) {
  return promo ? [m.a, m.b, 64 + promo] : [m.a, m.b];
}
function priority(s: S, m: Move) {
  const value = pieceValue[Math.abs(s.b[m.b])];
  return m.take !== undefined
    ? 1500
    : value
      ? 2000 + value * 10 - pieceValue[Math.abs(s.b[m.a])]
      : m.rook !== undefined
        ? 300
        : center(m.a) - center(m.b);
}
function ordered(s: S, moves: Move[], forcing: boolean, prefer?: Candidate) {
  const list: Candidate[] = [];
  for (const move of moves) {
    if (promotion(s, move)) {
      for (const promo of [5, 2, 4, 3])
        list.push({ move, promo, rank: 10000 + pieceValue[promo] });
    } else if (!forcing || s.b[move.b] || move.take !== undefined) {
      const best = prefer?.move.a === move.a && prefer.move.b === move.b;
      list.push({ move, promo: 0, rank: best ? 25000 : priority(s, move) });
    }
  }
  return list.sort((a, b) => b.rank - a.rank);
}
const child = (s: S, c: Candidate) => apply(s, c.move, c.promo || 5);

// Centipawns for the side to move. Piece activity gives way to king
// centralization, passed pawns and opposition in low-material endings.
export function evaluate(s: S) {
  const board = s.b;
  let phase = 0,
    white = 0,
    black = 0,
    whiteB = 0,
    blackB = 0,
    wk = 0,
    bk = 0;
  let whiteFiles = 0,
    blackFiles = 0;
  for (let i = 0; i < 64; i++) {
    const v = board[i];
    if (!v) continue;
    const kind = Math.abs(v);
    if (kind === 6) {
      if (v > 0) wk = i;
      else bk = i;
      continue;
    }
    if (v > 0) white += pieceValue[kind];
    else black += pieceValue[kind];
    if (kind === 3) {
      if (v > 0) whiteB++;
      else blackB++;
    }
    if (kind === 1) {
      if (v > 0) whiteFiles |= 1 << (i & 7);
      else blackFiles |= 1 << (i & 7);
    } else phase += pieceValue[kind];
  }
  const ending = Math.max(0, 1 - phase / 3000);
  let score = white - black + 31 * (+(whiteB >= 2) - +(blackB >= 2));
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p) continue;
    const sign = p > 0 ? 1 : -1;
    const x = i & 7,
      y = i >> 3;
    const advancement = sign > 0 ? 7 - y : y;
    const files = sign > 0 ? whiteFiles : blackFiles;
    const c = 14 - center(i);
    switch (Math.abs(p)) {
      case 1: {
        let passed = true,
          doubled = false;
        for (let j = i - sign * 8; j >= 0 && j < 64; j -= sign * 8) {
          if (board[j] === sign) doubled = true;
          if (
            board[j] === -sign ||
            (x > 0 && board[j - 1] === -sign) ||
            (x < 7 && board[j + 1] === -sign)
          )
            passed = false;
        }
        const isolated = !(files & (((1 << x) >> 1) | ((1 << x) << 1)));
        const central = x >= 2 && x <= 5;
        const bonus = passed ? (2 + ending * 4) * advancement * advancement : 0;
        score +=
          sign *
          (c * 1.5 +
            advancement * 3 +
            bonus +
            (central && advancement > 1 ? 9 : 0) -
            (doubled ? 20 : 0) -
            (isolated ? 13 : 0));
        break;
      }
      case 2:
        score += sign * (c * 5 - (advancement === 0 ? 15 : 0));
        break;
      case 3:
        score += sign * (c * 2.5 - (advancement === 0 ? 12 : 0));
        break;
      case 4:
        score +=
          sign *
          ((advancement === 6 ? 20 : 0) + (!(files & (1 << x)) ? 14 : 0) + c);
        break;
      case 5:
        score +=
          sign *
          (c * (1 + ending) - (phase > 5000 && advancement > 1 ? 17 : 0));
        break;
      case 6: {
        const sheltered = advancement < 2 && (x < 3 || x > 5);
        let shield = 0;
        if (sheltered)
          for (
            let file = Math.max(0, x - 1);
            file <= Math.min(7, x + 1);
            file++
          ) {
            if (board[(y - sign) * 8 + file] === sign) shield++;
          }
        score +=
          sign *
          (ending * c * 4 +
            (1 - ending) *
              ((sheltered ? 30 : 0) + shield * 8 - advancement * 13));
        break;
      }
    }
  }
  if (ending > 0 && Math.abs(white - black) > 160) {
    const better = white > black ? 1 : -1;
    const distance = Math.max(
      Math.abs((wk & 7) - (bk & 7)),
      Math.abs((wk >> 3) - (bk >> 3)),
    );
    score +=
      better * ending * (center(better > 0 ? bk : wk) * 6 - distance * 10);
  }
  return Math.round(score) * s.turn;
}

// Local first-move repertoire. Position keys prevent applying a book
// bonus to an unrelated puzzle, FEN import or endgame. These are preferences,
// not forced moves. The search must still verify every candidate.
const opening = new Map<string, number[]>();
{
  const initial = init();
  const choices = [
    { a: 52, b: 36, replies: [28, 26, 20, 18] }, // e4 e5, Sicilian, French, Caro-Kann
    { a: 51, b: 35, replies: [27, 21] }, // d4 d5, Indian defences
    { a: 50, b: 34, replies: [28, 21] }, // English
    { a: 62, b: 45, replies: [27, 21] }, // Réti
  ];
  opening.set(
    position(initial),
    choices.map((c) => c.b),
  );
  for (const c of choices) opening.set(position(apply(initial, c)), c.replies);
}
function style(s: S, c: Candidate, next: S, level: number) {
  const { a, b } = c.move,
    kind = Math.abs(s.b[a]);
  const capture = s.b[b] !== 0 || c.move.take !== undefined;
  const active = center(a) - center(b);
  switch (level) {
    case 0:
      return capture ? 39 : active * 2;
    case 1:
      return (
        (c.move.rook !== undefined ? 28 : 0) - (check(next, s.turn, b) ? 17 : 0)
      );
    case 2:
      return (check(next) ? 36 : 0) + (capture ? 14 : 0) + active;
    case 3:
      return (
        (c.move.rook !== undefined ? 22 : 0) +
        (kind === 2 || kind === 3 ? 2 * active : 0)
      );
    case 4:
      return (check(next) ? 11 : 0) + (capture ? 4 : 0);
    default:
      return 0;
  }
}

type Root = Candidate & { score: number };
const expired = Symbol("search budget");
export function decide(
  s: S,
  level: number,
  seed: number,
  ms: number,
  nodes?: number,
  depthLimit?: number,
) {
  const start = performance.now();
  level = Math.max(0, Math.min(level | 0, levels.length - 1));
  const profile = levels[level],
    maxNodes = Math.max(1, nodes ?? profile.nodes);
  const deadline = start + Math.max(0, ms);
  const rng = random(seed);
  let visited = 0,
    depth = 0;
  if (s.end)
    return { moves: [], score: s.tie ? 0 : -MATE, depth, nodes: visited };
  const root = ordered(s, legal(s), false);
  if (!root.length || dead(s))
    return { moves: [], score: check(s) ? -MATE : 0, depth, nodes: visited };
  const repertoire = s.fullmove === 1 ? opening.get(position(s)) : undefined;
  const favorite = repertoire?.[Math.floor(rng() * repertoire.length)];
  const path = s.history.slice();
  const killers: Candidate[] = [];
  function search(
    pos: S,
    left: number,
    alpha: number,
    beta: number,
    ply: number,
    quiet: number,
  ): number {
    if (
      visited >= maxNodes ||
      (!(visited & 15) && performance.now() >= deadline)
    )
      throw expired;
    visited++;
    const moves = legal(pos);
    const alarm = check(pos);
    if (!moves.length) return alarm ? -MATE + ply : 0;
    if (pos.quiet >= 150 || dead(pos)) return 0;
    // Avoid cycling. A player can claim a third repetition or 50 moves.
    let repeat = 0,
      key = "";
    if (pos.quiet >= 4) {
      key = position(pos);
      for (
        let i = path.length - 2;
        i >= 0 && i >= path.length - pos.quiet;
        i -= 2
      )
        if (key === path[i]) repeat++;
      if (repeat >= 4) return 0;
    }
    let best = repeat >= 2 || pos.quiet >= 100 ? 0 : -INF;
    const horizon = left <= 0;
    if (horizon && (!alarm || quiet <= 0)) {
      best = Math.max(best, evaluate(pos));
      if (quiet <= 0 || best >= beta) return best;
      alpha = Math.max(alpha, best);
    }
    const candidates = ordered(pos, moves, horizon && !alarm, killers[ply]);
    if (!candidates.length) return best;
    path.push(key || (pos.quiet > 0 ? position(pos) : ""));
    for (const candidate of candidates) {
      const score = -search(
        child(pos, candidate),
        left - 1,
        -beta,
        -alpha,
        ply + 1,
        quiet - Number(horizon),
      );
      if (score > best) best = score;
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (!pos.b[candidate.move.b]) killers[ply] = candidate;
        break;
      }
    }
    path.pop();
    return best;
  }
  // Always retain the last fully completed depth, or a legal fallback in
  // the event of a severely restricted clock or node limit.
  let ranked: Root[] = root.map((c) => ({
    ...c,
    score: -evaluate(child(s, c)),
  }));
  ranked.sort((a, b) => b.score - a.score);
  for (
    let d = 1;
    d <= Math.min(profile.depth, depthLimit ?? profile.depth);
    d++
  ) {
    const next: Root[] = [];
    let best = -INF;
    try {
      for (const move of ranked) {
        const after = child(s, move);
        const bias =
          style(s, move, after, level) + (favorite === move.move.b ? 22 : 0);
        const window = Math.max(-INF, best - profile.loss - bias - 1);
        const value = -search(after, d - 1, -INF, -window, 1, profile.quiet);
        const score = Math.abs(value) > MATE - 500 ? value : value + bias;
        next.push({ ...move, score });
        if (score > best) best = score;
      }
    } catch (e) {
      if (e !== expired) throw e;
      break;
    }
    depth = d;
    ranked = next.sort((a, b) => b.score - a.score);
    if (Math.abs(best) >= MATE - d) break;
  }
  const good = ranked
    .filter((c) => ranked[0].score - c.score <= profile.loss)
    .slice(0, profile.pool);
  let pick = good[0];
  if (good.length > 1 && rng() < profile.chance) {
    pick = good[1 + Math.floor(rng() * (good.length - 1))];
  }
  return { moves: taps(pick), score: pick.score, depth, nodes: visited };
}
