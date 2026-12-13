import { games, newBoard, winner } from "../../arcade/boards/registry.ts";
import {
  codePattern,
  keyPattern,
  maxTaps,
  inactivity,
  controls,
  day,
  endpoint,
  inviteCode,
} from "../../arcade/boards/online/protocol.ts";
import { claimable, canMate } from "../../arcade/classics/rules/chess.ts";
import { san } from "../../arcade/boards/chess/notation.ts";

const bodyLimit = 2048;
const en = (a) => a;
const side = (i) => (i ? -1 : 1);
const seat = (sign) => (sign < 0 ? 1 : 0);
const response = (value, status = 200) =>
  Response.json(value, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const fail = (error, status = 400) => response({ error }, status);
const digest = async (key) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
const ruleSet = (id) => (Object.hasOwn(games, id) ? games[id] : null);
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const clock = (m) => controls.find((v) => v.id === m.control);
const lobbyLifetime = 30 * 60000,
  resultLifetime = 7 * day;
const maxActions = 1500;

export async function routeBoardRoom(request, env) {
  const url = new URL(request.url);
  if (
    request.method !== "POST" ||
    url.origin !== request.headers.get("Origin") ||
    !request.headers.get("Content-Type")?.startsWith("application/json")
  )
    return fail("origin", 403);
  const [id, provided, ...more] = url.pathname
    .slice(endpoint.length)
    .split("/");
  if (
    more.length ||
    !ruleSet(id) ||
    !(provided === "new" || codePattern.test(provided))
  )
    return fail("missing", 404);
  if (
    !request.body ||
    Number(request.headers.get("Content-Length") || 0) > bodyLimit
  )
    return fail("size", 413);
  // Bound streams even if the request has no Content-Length.
  const stream = request.body.getReader();
  const bytes = new Uint8Array(bodyLimit);
  let used = 0;
  for (;;) {
    const { value, done } = await stream.read();
    if (done) break;
    if (value.length + used > bodyLimit) {
      await stream.cancel();
      return fail("size", 413);
    }
    bytes.set(value, used);
    used += value.length;
  }
  if (!used) return fail("size", 413);
  const body = new TextDecoder().decode(bytes.subarray(0, used));
  const code = provided === "new" ? inviteCode() : provided;
  const stub = env.BOARD_ROOMS.get(env.BOARD_ROOMS.idFromName(id + "-" + code));
  return stub.fetch(
    "https://private/" + id + "/" + code + (provided === "new" ? "?new=1" : ""),
    { method: "POST", body },
  );
}

function newGame(m, now) {
  m.position = newBoard(m.id)(seed());
  m.phase = "playing";
  m.log = [];
  m.offer = 0;
  m.winner = null;
  m.why = "";
  m.round++;
  m.banks = [clock(m).bank, clock(m).bank];
  startTurn(m, now);
}
function startTurn(m, now) {
  const time = clock(m);
  const remaining = time.perMove || m.banks[seat(m.position.turn)];
  m.expires = now + inactivity;
  m.deadline = remaining > 0 ? now + remaining : 0;
}
function endGame(m, victor, reason, now) {
  m.phase = "finished";
  m.winner = victor;
  m.why = reason;
  m.ready = [false, false];
  m.offer = 0;
  m.deadline = 0;
  m.expires = now + resultLifetime;
  m.results.unshift({
    winner: victor,
    reason,
    when: now,
    round: m.round,
    count: m.log.length,
    players: m.names.slice(),
  });
  m.results.length = Math.min(12, m.results.length);
}
function forfeit(m, loser, reason, now) {
  const victor = -loser;
  endGame(
    m,
    m.id === "chess" && !canMate(m.position, victor) ? 0 : victor,
    reason,
    now,
  );
}
function timeout(m, now) {
  if (m.phase !== "playing" || !m.deadline || m.deadline > now) return false;
  forfeit(m, m.position.turn, "time", now);
  m.version++;
  return true;
}
function render(m, who, now) {
  // Never expose a credential, its hash or the future dice seed.
  const position = m.position ? { ...m.position } : null;
  if (position) delete position.seed;
  if (m.id === "chess" && position)
    position.history = position.history.slice(-150);
  return response({
    id: m.id,
    code: m.code,
    phase: m.phase,
    me: side(who),
    version: m.version,
    names: m.names,
    ready: m.ready,
    position,
    log: m.log,
    results: m.results,
    control: m.control,
    winner: m.winner,
    reason: m.why,
    offer: m.offer,
    now,
    expires: m.expires,
    deadline: m.deadline,
    banks: m.banks,
    round: m.round,
  });
}
function play(m, who, taps, now) {
  if (!Array.isArray(taps) || taps.length < 1 || taps.length > maxTaps)
    return false;
  const next = structuredClone(m.position);
  // New server entropy for each possible roll. Previous throws reveal nothing
  // about the next roll, even after a long correspondence match.
  if (m.id === "backgammon") next.seed = seed();
  const rules = ruleSet(m.id);
  try {
    for (const [i, tap] of taps.entries()) {
      // Reject unrenderable indices and multiple commitments in one request.
      if (
        !Number.isSafeInteger(tap) ||
        tap < 0 ||
        tap > 10000 ||
        !rules.view(next, en).includes('data-move="' + tap + '"') ||
        rules.play(next, tap, en) !== +(i === taps.length - 1)
      )
        return false;
    }
    const text =
      m.id === "chess"
        ? san(m.position, taps)
        : taps.map((i) => i + 1).join(" → ");
    next.steps++;
    m.log.push({ turn: side(who), text, taps });
  } catch {
    return false;
  }
  m.position = next;
  if (m.offer === -side(who)) m.offer = 0;
  if (next.end) endGame(m, winner(m.id, next), "board", now);
  else if (m.log.length >= maxActions) endGame(m, 0, "limit", now);
  else if (next.turn !== side(who)) {
    const time = clock(m);
    if (time.bank) m.banks[who] = m.deadline - now + time.increment;
    startTurn(m, now);
  }
  return true;
}

export class BoardRoom {
  constructor(ctx) {
    this.ctx = ctx;
  }
  async save(m) {
    const alarm = m.deadline || m.expires;
    await this.ctx.storage.put("room", m);
    if ((await this.ctx.storage.getAlarm()) !== alarm)
      await this.ctx.storage.setAlarm(alarm);
  }
  async alarm() {
    const m = await this.ctx.storage.get("room");
    if (!m) return;
    const now = Date.now();
    if (now >= m.expires) return this.ctx.storage.deleteAll();
    timeout(m, now);
    await this.save(m);
  }
  async fetch(request) {
    let data;
    try {
      data = await request.json();
    } catch {
      return fail("format");
    }
    if (
      !data ||
      !keyPattern.test(String(data.key)) ||
      typeof data.key !== "string"
    )
      return fail("key", 403);
    const identity = await digest(data.key);
    const u = new URL(request.url),
      [, id, code] = u.pathname.split("/");
    const name =
      typeof data.name === "string"
        ? Array.from(data.name.replace(/[^\p{L}\p{N} ._-]/gu, "").trim())
            .slice(0, 16)
            .join("")
        : "";
    return this.ctx.blockConcurrencyWhile(async () => {
      const now = Date.now();
      let m = await this.ctx.storage.get("room");
      if (u.searchParams.has("new")) {
        if (
          m ||
          data.op !== "create" ||
          ![1, -1, 0].includes(data.side) ||
          !controls.some((v) => v.id === data.control)
        )
          return fail("setup");
        m = {
          id,
          code,
          version: 0,
          phase: "lobby",
          keys: [null, null],
          names: ["", ""],
          ready: [false, false],
          position: null,
          log: [],
          results: [],
          offer: 0,
          winner: null,
          why: "",
          control: data.control,
          round: 0,
          deadline: 0,
          banks: [0, 0],
          expires: now + lobbyLifetime,
        };
      }
      if (!m || m.expires <= now) return fail("expired", 410);
      let who = m.keys.indexOf(identity);
      if (who < 0) {
        if (
          m.phase !== "lobby" ||
          (u.searchParams.has("new")
            ? data.op !== "create"
            : data.op !== "join")
        )
          return fail("private", 403);
        who =
          data.op === "create"
            ? data.side === 0
              ? seed() % 2
              : seat(data.side)
            : m.keys.indexOf(null);
        if (who < 0) return fail("full", 403);
        m.keys[who] = identity;
        m.names[who] = name || "P" + (who + 1);
      } else {
        if (timeout(m, now)) await this.save(m);
        if (data.op === "status" && data.since === m.version)
          return response({
            id,
            code,
            version: m.version,
            now,
            unchanged: true,
          });
        if (data.op === "status" || data.op === "join")
          return render(m, who, now);
        // Independent ready signals may cross in transit within a single round.
        const sameRound = data.op === "ready" && m.round === data.round;
        if (m.version !== data.version && !sameRound) return fail("stale", 409);
        if (data.op === "ready" && m.phase !== "playing" && !m.ready[who]) {
          m.ready[who] = true;
          if (m.ready.every(Boolean)) {
            if (m.phase === "finished") {
              m.keys.reverse();
              m.names.reverse();
              who = 1 - who;
            }
            newGame(m, now);
          }
        } else if (m.phase !== "playing") return fail("phase", 409);
        else if (data.op === "play") {
          if (m.position.turn !== side(who)) return fail("turn", 409);
          if (!play(m, who, data.taps, now)) return fail("illegal", 422);
        } else if (data.op === "resign") forfeit(m, side(who), "resign", now);
        else if (data.op === "draw" && !m.offer) m.offer = side(who);
        else if (data.op === "accept" && m.offer === -side(who))
          endGame(m, 0, "agreement", now);
        else if (data.op === "decline" && m.offer === -side(who)) m.offer = 0;
        else if (
          data.op === "claim" &&
          id === "chess" &&
          m.position.turn === side(who) &&
          claimable(m.position)
        )
          endGame(m, 0, "claim", now);
        else return fail("illegal", 422);
      }
      m.version++;
      await this.save(m);
      return render(m, who, now);
    });
  }
}
