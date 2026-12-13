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
    history: [] as string[],
    promote: -1,
    last: [] as number[],
  };
  s.history.push(position(s));
  return s;
}
type S = ReturnType<typeof init>;
type Move = { a: number; b: number; take?: number; rook?: number };
function position(s: S) {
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
export function check(s: S, turn = s.turn, king = s.b.indexOf(turn * 6)) {
  if (king < 0) return true;
  if (jumps.some(([x, y]) => s.b[offset(king, x, y)] === -turn * 2))
    return true;
  return steps.some(([x, y], k) => {
    for (let n = 1; n < 8; n++) {
      const p = offset(king, x * n, y * n);
      if (p < 0) break;
      const v = s.b[p] * -turn;
      if (v)
        return (
          v === 5 ||
          v === (k >= 4 ? 3 : 4) ||
          (n === 1 && (v === 6 || (v === 1 && k >= 4 && y === -turn)))
        );
    }
    return false;
  });
}
function apply(s: S, m: Move, promotion = 5) {
  const { a, b, take, rook } = m,
    man = s.b[a],
    pawn = Math.abs(man) === 1;
  const next = {
    ...s,
    b: s.b.slice(),
    turn: -s.turn,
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
    const dirs =
      type === 2
        ? jumps
        : type === 3
          ? steps.slice(4)
          : type === 4
            ? steps.slice(0, 4)
            : steps;
    for (const [x, y] of dirs)
      for (let j = 1; j <= (type === 6 || type === 2 ? 1 : 7); j++) {
        const b = offset(a, x * j, y * j);
        if (b < 0 || board[b] * turn > 0) break;
        moves.push({ a, b });
        if (board[b]) break;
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
  return moves.filter((m) => !check(apply(s, m), turn));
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
export function result(s: S, t: Parameters<typeof side>[1]) {
  const hasMoves = legal(s).length > 0;
  if (!hasMoves && check(s)) {
    s.end = t("Checkmate · ", "Jaque mate · ") + wins(-s.turn, t);
    return;
  }
  const pieces = s.b
    .map((v, i) => ({ v: Math.abs(v), i }))
    .filter((p) => p.v > 0 && p.v !== 6);
  const dead =
    pieces.length === 0 ||
    (pieces.length === 1 && [2, 3].includes(pieces[0].v)) ||
    pieces.every(
      (p) => p.v === 3 && checker(p.i, 8) === checker(pieces[0].i, 8),
    );
  if (
    !hasMoves ||
    dead ||
    s.quiet >= 100 ||
    s.history.filter((h) => h === s.history.at(-1)).length >= 3
  ) {
    s.tie = true;
    s.end = !hasMoves ? t("Stalemate", "Rey ahogado") : t("Draw", "Tablas");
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
const piece = (v: number) =>
  v
    ? `<svg aria-hidden="true" class="man ${v < 0 ? "ebony" : ""}" viewBox="0 0 64 64"><path d="${bodies[Math.abs(v)]}"/><path d="M17 45H47L52 55H12Z"/></svg>`
    : "";
export const rules: Rules<S> = {
  init,
  play(s, i, t) {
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
    "Ivory plays first. Choose a piece to see legal squares. Protect your king and leave the other king in check with no escape. Castle by moving the king two squares. En passant lasts one reply. Choose a promotion. Three repetitions, 50 moves each without a capture or pawn move, stalemate and standard material draws end the game automatically.",
    "Marfil empieza. Toca una pieza para ver sus destinos legales. Protege tu rey y deja al otro en jaque sin salida. Para enrocar mueve el rey dos casillas. La captura al paso dura una respuesta. Elige al coronar. Hay tablas automáticas por triple repetición, 50 jugadas por lado sin captura ni peón, ahogado o falta habitual de material.",
  ],
};
export const create = tabletop(rules);
