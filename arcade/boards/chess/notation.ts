import {
  apply,
  check,
  init,
  legal,
  position,
  result,
  type S,
  type Move,
} from "../../classics/rules/chess";
import { square } from "../../classics/table";

const letters = " PNBRQK";
const corners = [63, 56, 7, 0];
const castles = "KQkq";
const english = (a: string) => a;
const coord = (i: number) => square(i, 8);
const file = (i: number) => coord(i)[0];
function invalid(): never {
  throw Error("Invalid chess position or movetext");
}
export function fen(s: S) {
  const rows = [];
  for (let offset = 0; offset < 64; offset += 8) {
    let line = "",
      empty = 0;
    for (const piece of s.b.slice(offset, offset + 8)) {
      if (!piece) {
        empty++;
        continue;
      }
      if (empty) line += empty;
      empty = 0;
      line += piece > 0 ? letters[piece] : letters[-piece].toLowerCase();
    }
    rows.push(line + (empty || ""));
  }
  const rights = corners
    .map((square, i) => (s.rights.includes(square) ? castles[i] : ""))
    .join("");
  return [
    rows.join("/"),
    s.turn > 0 ? "w" : "b",
    rights || "-",
    s.ep < 0 ? "-" : coord(s.ep),
    s.quiet,
    s.fullmove,
  ].join(" ");
}
export function fromFen(text: string): S {
  if (typeof text !== "string" || text.length > 128) invalid();
  const parts = text.trim().split(/\s+/);
  const [board, side, rights, ep, half, move] = parts;
  const rows = board.split("/");
  if (
    parts.length !== 6 ||
    rows.length !== 8 ||
    !/^([wb])$/.test(side) ||
    !/^(-|K?Q?k?q?)$/.test(rights) ||
    !/^(-|[a-h][36])$/.test(ep) ||
    !/^\d{1,5}$/.test(half) ||
    !/^[1-9]\d{0,5}$/.test(move)
  )
    invalid();
  const s = init();
  s.b = [];
  for (const row of rows) {
    if (!/^[PNBRQKpnbrqk1-8]+$/.test(row) || /\d\d/.test(row)) invalid();
    const start = s.b.length;
    for (const ch of row) {
      if (Number(ch)) {
        s.b.push(...Array(Number(ch)).fill(0));
        continue;
      }
      s.b.push(
        letters.indexOf(ch.toUpperCase()) * (ch === ch.toUpperCase() ? 1 : -1),
      );
    }
    if (s.b.length !== start + 8) invalid();
  }
  s.turn = side === "w" ? 1 : -1;
  s.fullmove = Number(move);
  s.quiet = Number(half);
  s.rights = s.rights.filter((i) =>
    rights.includes(castles[corners.indexOf(i)]),
  );
  for (const c of s.rights) {
    const sign = c >= 56 ? 1 : -1;
    if (s.b[c] !== sign * 4 || s.b[(c & 56) + 4] !== sign * 6) invalid();
  }
  for (const sign of [1, -1]) {
    const mine = s.b.filter((v) => v * sign > 0);
    if (
      mine.length > 16 ||
      mine.filter((v) => v === sign * 6).length !== 1 ||
      mine.filter((v) => v === sign).length > 8
    )
      invalid();
  }
  if (
    s.b.some((v, i) => (i < 8 || i >= 56) && Math.abs(v) === 1) ||
    check(s, -s.turn)
  )
    invalid();
  if (ep !== "-") {
    s.ep = ep.charCodeAt(0) - 97 + 8 * (8 - Number(ep[1]));
    if (
      ep[1] !== (s.turn > 0 ? "6" : "3") ||
      s.b[s.ep] ||
      s.b[s.ep + 8 * s.turn] !== -s.turn ||
      s.b[s.ep - 8 * s.turn] ||
      s.quiet
    )
      invalid();
  }
  s.history = [position(s)];
  result(s, english);
  return s;
}
const promotion = (s: S, m: Move) =>
  Math.abs(s.b[m.a]) === 1 && (m.b < 8 || m.b >= 56);
function notation(s: S, m: Move, all: Move[], promote: number) {
  const kind = Math.abs(s.b[m.a]);
  let text = "";
  if (m.rook !== undefined) text = m.b > m.a ? "O-O" : "O-O-O";
  else {
    const capture = s.b[m.b] !== 0 || m.take !== undefined;
    if (kind === 1) text = capture ? file(m.a) : "";
    else {
      text = letters[kind];
      const same = all.filter(
        (n) => n.a !== m.a && n.b === m.b && s.b[n.a] === s.b[m.a],
      );
      if (same.length)
        text += !same.some((n) => (n.a & 7) === (m.a & 7))
          ? file(m.a)
          : !same.some((n) => n.a >> 3 === m.a >> 3)
            ? coord(m.a)[1]
            : coord(m.a);
    }
    text += (capture ? "x" : "") + coord(m.b);
    if (promote) text += "=" + letters[promote];
  }
  const child = apply(s, m, promote || 5);
  if (check(child)) text += legal(child).length ? "+" : "#";
  return text;
}
function resolve(s: S, taps: number[]) {
  const all = legal(s);
  const m = all.find((x) => x.a === taps[0] && x.b === taps[1]);
  if (!m || s.end) invalid();
  const isPromo = promotion(s, m);
  if (
    taps.length !== (isPromo ? 3 : 2) ||
    (isPromo && ![66, 67, 68, 69].includes(taps[2]))
  )
    invalid();
  return { m, all, promote: isPromo ? taps[2] - 64 : 0 };
}
export function san(s: S, taps: number[]) {
  const { m, all, promote } = resolve(s, taps);
  return notation(s, m, all, promote);
}
function advance(s: S, taps: number[]) {
  const { m, promote } = resolve(s, taps);
  const child = apply(s, m, promote || 5);
  child.last = [m.a, m.b];
  child.pick = child.promote = -1;
  child.steps++;
  child.history = [...s.history, position(child)];
  result(child, english);
  return child;
}
export function replay(start: S, moves: number[][]) {
  const states = [start];
  for (const turn of moves)
    states.push(advance(states[states.length - 1], turn));
  return states;
}
const results = ["*", "1-0", "0-1", "1/2-1/2"];
export function pgn(start: S, moves: number[][], result = "*") {
  if (!results.includes(result)) invalid();
  const header = [
    '[Event "ATS Arcade"]',
    '[Site "https://atsgames.com/games/chess/"]',
    '[Date "????.??.??"]',
    '[Round "-"]',
    '[White "?"]',
    '[Black "?"]',
    '[Result "' + result + '"]',
  ];
  if (fen(start) !== fen(init()))
    header.push('[SetUp "1"]', '[FEN "' + fen(start) + '"]');
  const body: string[] = [];
  let s = start;
  for (const turn of moves) {
    if (s.turn > 0) body.push(s.fullmove + ".");
    else if (!body.length) body.push(s.fullmove + "...");
    body.push(san(s, turn));
    s = advance(s, turn);
  }
  body.push(result);
  return header.join("\n") + "\n\n" + body.join(" ");
}
// Strip annotations and recursive variations, retaining only the main line.
// Limit imports and reject ambiguous or illegal tokens instead of guessing.
function movetext(raw: string) {
  let nesting = 0,
    comment = false,
    lineComment = false,
    rest = "";
  for (const ch of raw) {
    if (lineComment) {
      if (ch === "\r" || ch === "\n") lineComment = false;
      continue;
    }
    if (comment) {
      if (ch === "}") comment = false;
      continue;
    }
    if (ch === ";") {
      lineComment = true;
      rest += " ";
      continue;
    }
    if (ch === "{") {
      comment = true;
      rest += " ";
      continue;
    }
    if (ch === "(") {
      nesting++;
      rest += " ";
      continue;
    }
    if (ch === ")") {
      if (--nesting < 0) invalid();
      continue;
    }
    if (!nesting) rest += ch;
  }
  if (comment || nesting) invalid();
  return rest
    .replace(/\$\d+/g, " ")
    .replace(/\b\d{1,6}\.(?:\.\.)?/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}
export function parsePgn(text: string) {
  if (typeof text !== "string" || text.length > 65536) invalid();
  const headers = new Map<string, string>();
  const body = text.replace(
    /\[([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\s*\]/g,
    (_, k: string, v: string) => {
      if (headers.has(k)) invalid();
      headers.set(k, v);
      return "";
    },
  );
  const tokens = movetext(body);
  const start = headers.has("FEN") ? fromFen(headers.get("FEN")!) : init();
  const moves: number[][] = [];
  let s = start;
  const final = tokens.at(-1);
  const notationResult =
    final && results.includes(final) ? tokens.pop() : undefined;
  const result = notationResult || headers.get("Result") || "*";
  if (
    !results.includes(result) ||
    (headers.has("Result") && headers.get("Result") !== result) ||
    tokens.length > 1024 ||
    (!tokens.length && !headers.has("FEN") && !notationResult)
  )
    invalid();
  for (const raw of tokens) {
    const token = raw
      .replace(/[?!]+$/, "")
      .replace(/^0-0-0/, "O-O-O")
      .replace(/^0-0/, "O-O");
    const all = legal(s);
    let hit: number[] | undefined;
    for (const m of all) {
      for (const promo of promotion(s, m) ? [2, 3, 4, 5] : [0]) {
        const actual = notation(s, m, all, promo);
        if (actual === token || actual.replace(/[+#]$/, "") === token) {
          if (hit) invalid();
          hit = promo ? [m.a, m.b, 64 + promo] : [m.a, m.b];
        }
      }
    }
    if (!hit) invalid();
    moves.push(hit);
    s = advance(s, hit);
  }
  if (
    s.end &&
    result !== "*" &&
    result !== (s.tie ? "1/2-1/2" : s.turn === 1 ? "0-1" : "1-0")
  )
    invalid();
  return { start, moves, result };
}
