import {
  tabletop,
  range,
  initial,
  grid,
  button,
  checker,
  mark,
  square,
  side,
  wins,
  type Rules,
} from "../table";
// Signed pieces, a8 at zero. Castling rights are kept by rook corner.
const row = [4, 2, 3, 5, 6, 3, 2, 4],
  starting = [
    ...row.map((n) => -n),
    ...range(8).fill(-1),
    ...range(32).fill(0),
    ...range(8).fill(1),
    ...row,
  ];
export function init() {
  const s = {
    ...initial(),
    b: starting.slice(),
    rights: [0, 7, 56, 63],
    ep: -1,
    quiet: 0,
    fullmove: 1,
    history: [] as string[],
    promote: -1,
    last: [] as number[],
  };
  s.history.push(position(s));
  return s;
}
export type S = ReturnType<typeof init>;
export type Move = { a: number; b: number; take?: number; rook?: number };
export function position(s: S) {
  return [
    s.b.join(","),
    s.turn,
    s.rights.join(","),
    s.ep >= 0 && legal(s).some((m) => m.take !== undefined) ? s.ep : -1,
  ].join("/");
}
const steps = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const jumps = steps.slice(4).flatMap(([x, y]) => [
  [x * 2, y],
  [x, y * 2],
]);
function offset(i: number, dx: number, dy: number) {
  const x = (i % 8) + dx,
    y = (i >> 3) + dy;
  return x < 0 || x > 7 || y < 0 || y > 7 ? -1 : y * 8 + x;
}
// Precompute empty-board geometry once. Both legality tests and tactical overlays
// use the same attack map, including attacks by pinned pieces.
const rays = range(64).map((a) =>
  steps.map(([dx, dy]) => {
    const ray: number[] = [];
    for (let n = 1; n < 8; n++) {
      const p = offset(a, dx * n, dy * n);
      if (p < 0) break;
      ray.push(p);
    }
    return ray;
  }),
);
const knight = range(64).map((a) =>
  jumps.map(([x, y]) => offset(a, x, y)).filter((i) => i >= 0),
);
function threatened(board: number[], target: number, side: number) {
  if (target < 0) return true;
  const riders = knight[target];
  for (let k = 0; k < riders.length; k++)
    if (board[riders[k]] === side * 2) return true;
  const dirs = rays[target];
  for (let k = 0; k < 8; k++) {
    const ray = dirs[k];
    for (let n = 0; n < ray.length; n++) {
      const v = board[ray[n]] * side;
      if (!v) continue;
      if (
        v === 5 ||
        v === (k >= 4 ? 3 : 4) ||
        (!n && (v === 6 || (v === 1 && k >= 4 && steps[k][1] === side)))
      )
        return true;
      break;
    }
  }
  return false;
}
export function check(s: S, turn = s.turn, king = s.b.indexOf(turn * 6)) {
  return threatened(s.b, king, -turn);
}
export function apply(s: S, m: Move, promotion = 5) {
  const { a, b, take, rook } = m,
    man = s.b[a],
    pawn = Math.abs(man) === 1;
  const next = {
    ...s,
    b: s.b.slice(),
    turn: -s.turn,
    fullmove: s.fullmove + +(s.turn < 0),
    ep: pawn && Math.abs(a - b) === 16 ? (a + b) / 2 : -1,
    quiet: pawn || s.b[b] ? 0 : s.quiet + 1,
    rights: s.rights.filter(
      (i) => i !== a && i !== b && !(Math.abs(man) === 6 && i >> 3 === a >> 3),
    ),
  };
  next.b[a] = 0;
  next.b[b] = pawn && (b < 8 || b >= 56) ? promotion * s.turn : man;
  if (take !== undefined) next.b[take] = 0;
  if (rook !== undefined) {
    next.b[rook] = 0;
    next.b[(a + b) / 2] = s.turn * 4;
  }
  return next;
}
export function legal(s: S) {
  const moves: Move[] = [],
    { b: board, turn } = s;
  board.forEach((man, a) => {
    const type = man * turn;
    if (type <= 0) return;
    if (type === 1) {
      const f = offset(a, 0, -turn);
      if (board[f] === 0) {
        moves.push({ a, b: f });
        if (a >> 3 === (turn > 0 ? 6 : 1) && board[f - turn * 8] === 0)
          moves.push({ a, b: f - turn * 8 });
      }
      for (const d of [-1, 1]) {
        const b = offset(a, d, -turn);
        if (b < 0) continue;
        if (board[b] * turn < 0) moves.push({ a, b });
        else if (b === s.ep && board[b + 8 * turn] === -turn)
          moves.push({ a, b, take: b + 8 * turn });
      }
      return;
    }
    if (type === 2) {
      for (const b of knight[a]) if (board[b] * turn <= 0) moves.push({ a, b });
      return;
    }
    for (let k = type === 3 ? 4 : 0; k < (type === 4 ? 4 : 8); k++) {
      for (const b of rays[a][k]) {
        if (board[b] * turn > 0) break;
        moves.push({ a, b });
        if (board[b] || type === 6) break;
      }
    }
    if (type === 6 && a === (turn > 0 ? 60 : 4) && !check(s))
      for (const d of [-1, 1]) {
        const rook = a + (d < 0 ? -4 : 3);
        if (
          s.rights.includes(rook) &&
          board[rook] === turn * 4 &&
          !board[a + d] &&
          !board[a + 2 * d] &&
          (d > 0 || !board[a - 3]) &&
          !check(apply(s, { a, b: a + d }), turn)
        )
          moves.push({ a, b: a + 2 * d, rook });
      }
  });
  // Test pins and discovered attacks on one scratch board. The caller's
  // position is never mutated, including castling and en passant.
  const scratch = board.slice(),
    king = board.indexOf(turn * 6);
  let count = 0;
  for (const m of moves) {
    const { a, b, take, rook } = m;
    scratch[a] = 0;
    scratch[b] = board[a];
    if (take !== undefined) scratch[take] = 0;
    if (rook !== undefined) {
      scratch[rook] = 0;
      scratch[(a + b) / 2] = turn * 4;
    }
    if (!threatened(scratch, a === king ? b : king, -turn)) moves[count++] = m;
    scratch[a] = board[a];
    scratch[b] = board[b];
    if (take !== undefined) scratch[take] = board[take];
    if (rook !== undefined) {
      scratch[rook] = board[rook];
      scratch[(a + b) / 2] = 0;
    }
  }
  moves.length = count;
  return moves;
}
export function perft(s: S, depth: number): number {
  if (!depth) return 1;
  return legal(s).reduce(
    (sum, m) =>
      sum +
      (Math.abs(s.b[m.a]) === 1 && (m.b < 8 || m.b >= 56)
        ? [2, 3, 4, 5]
        : [5]
      ).reduce((n, p) => n + perft(apply(s, m, p), depth - 1), 0),
    0,
  );
}
// A draw by material means mate is impossible even with cooperation.
// Two knights can mate with help. A lone knight can mate if the defender
// has a non-queen blocker. General locked-pawn fortresses are not inferred.
export function canMate(s: S, turn: number) {
  let ownKnights = 0,
    ownBishops = 0,
    blocker = false,
    bishopColors = 0;
  for (let i = 0; i < 64; i++) {
    const v = s.b[i] * turn;
    if (!v || Math.abs(v) === 6) continue;
    if (v > 0 && v !== 2 && v !== 3) return true;
    if (v === 2) ownKnights++;
    if (v === 3) ownBishops++;
    if (v < 0 && v !== -5) blocker = true;
    if (Math.abs(v) === 3) bishopColors |= 1 << (((i >> 3) + i) & 1);
    else if (Math.abs(v) <= 2) bishopColors = 3;
  }
  if (ownKnights) return ownKnights + ownBishops > 1 || blocker;
  return !!ownBishops && bishopColors === 3;
}
export function dead(s: S) {
  return !canMate(s, 1) && !canMate(s, -1);
}
function repetitions(s: S) {
  const key = s.history.at(-1);
  let n = 0;
  for (let i = s.history.length - 1; i >= 0; i -= 2)
    if (key === s.history[i]) n++;
  return n;
}
export function claimable(s: S) {
  return !s.end && (s.quiet >= 100 || repetitions(s) >= 3);
}
export function result(s: S, t: Parameters<typeof side>[1]) {
  const hasMoves = legal(s).length > 0;
  if (!hasMoves && check(s)) {
    s.end = t("Checkmate · ", "Jaque mate · ") + wins(-s.turn, t);
    return;
  }
  const draw = !hasMoves
    ? t("Stalemate", "Rey ahogado")
    : dead(s)
      ? t("Draw · Insufficient material", "Tablas · Material insuficiente")
      : s.quiet >= 150
        ? t("Draw · 75 moves", "Tablas · 75 jugadas")
        : repetitions(s) >= 5
          ? t("Draw · Fivefold repetition", "Tablas · Quinta repetición")
          : "";
  if (draw) {
    s.tie = true;
    s.end = draw;
  }
}
// Original outlines in a square coordinate system.
const bodies = [
  "",
  "M19 46Q25 41 25 29A10 10 0 1 1 39 29Q39 41 45 46Z",
  "M15 46Q20 39 32 27L20 32L11 26L23 13L35 10L41 4L43 14Q56 21 49 46ZM27 18L29 18",
  "M19 46Q27 37 24 32Q12 23 32 6L38 13L31 23L41 17Q48 26 39 33Q37 38 45 46Z",
  "M18 46L21 25L15 22V9H23V16H28V9H36V16H41V9H49V22L43 25L46 46ZM21 25H43",
  "M20 46L12 15L23 25L32 7L41 25L52 15L44 46ZM19 36H45",
  "M19 46Q26 35 17 29Q8 13 32 20Q56 13 47 29Q38 35 45 46ZM32 5V21M25 11H39M21 35H43",
];
export const piece = (v: number) =>
  v
    ? `<svg aria-hidden="true" data-kind="${Math.abs(v)}" class="man ${v < 0 ? "ebony" : ""}" viewBox="0 0 64 64"><path d="${bodies[Math.abs(v)]}"/><path d="M17 45H47L52 55H12Z"/></svg>`
    : "";
export const rules: Rules<S> = {
  init,
  play(s, i, t) {
    if (s.end || !Number.isInteger(i) || i < 0 || (s.promote < 0 && i > 63))
      return -1;
    let promo = 5;
    if (s.promote >= 0) {
      if (i < 66 || i > 69) return -1;
      promo = i - 64;
      i = s.promote;
    } else if (s.b[i] * s.turn > 0) {
      s.pick = i === s.pick ? -1 : i;
      return 0;
    }
    const m = legal(s).find((m) => m.a === s.pick && m.b === i);
    if (!m) return -1;
    if (Math.abs(s.b[m.a]) === 1 && (i < 8 || i >= 56) && s.promote < 0) {
      s.promote = i;
      return 0;
    }
    Object.assign(s, apply(s, m, promo), {
      pick: -1,
      promote: -1,
      last: [m.a, m.b],
    });
    s.history.push(position(s));
    result(s, t);
    return 1;
  },
  hint: (s, t) =>
    side(s.turn, t) +
    " · " +
    (s.promote >= 0
      ? t("Promote", "Coronar")
      : check(s)
        ? t("Check", "Jaque")
        : s.pick < 0
          ? t("Choose a piece", "Elige pieza")
          : t("Destination", "Destino")),
  view(s, t) {
    const targets = legal(s)
      .filter((m) => m.a === s.pick)
      .map((m) => m.b);
    const names = t(
      "_,pawn,knight,bishop,rook,queen,king",
      "_,peón,caballo,alfil,torre,dama,rey",
    ).split(",");
    if (s.promote >= 0)
      return grid(
        4,
        [5, 4, 3, 2]
          .map((n) => button(64 + n, piece(n * s.turn), "dark", names[n]))
          .join(""),
        "promotion",
      );
    return grid(
      8,
      s.b
        .map((v, i) =>
          button(
            i,
            piece(v),
            checker(i, 8) +
              mark(i, s.pick, targets) +
              (s.last.includes(i) ? " last" : "") +
              (v === s.turn * 6 && check(s) ? " alarm" : ""),
            square(i, 8) +
              (v
                ? " " + names[Math.abs(v)] + " " + side(Math.sign(v), t)
                : "") +
              (targets.includes(i) ? t(", legal move", ", jugada válida") : ""),
            `aria-pressed="${i === s.pick}"` +
              (i % 8 === 0 || i >= 56
                ? ` data-coord="${i % 8 === 0 ? square(i, 8)[1] : square(i, 8)[0]}"`
                : ""),
          ),
        )
        .join(""),
    );
  },
  help: [
    "Ivory plays first. Choose a piece to see legal squares. Protect your king and leave the other king in check with no escape. Castle by moving the king two squares. En passant lasts one reply. Choose a promotion. Claim a draw on the third repetition or after 50 moves each without a capture or pawn move. Five repetitions or 75 moves each automatically draw, unless the final move checkmates.",
    "Marfil empieza. Toca una pieza para ver sus destinos legales. Protege tu rey y deja al otro en jaque sin salida. Para enrocar mueve el rey dos casillas. La captura al paso dura una respuesta. Elige al coronar. Reclama tablas por triple repetición o 50 jugadas por lado sin captura ni peón. Con cinco repeticiones o 75 jugadas por lado son automáticas, salvo jaque mate.",
  ],
};
export const create = tabletop(rules);
