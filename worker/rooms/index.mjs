import { routeBoardRoom } from "./boards.mjs";
export { BoardRoom } from "./boards.mjs";
import site from "../media.mjs";
import { Referee } from "./golf.mjs";
const enabled = ["voxel-golf", "tiny-kingdom", "kart-racing"];
const minute = 60000;
const socketOpen = (ws) => ws?.readyState === 1;
const deliver = (ws, obj) => {
  if (socketOpen(ws)) ws.send(JSON.stringify(obj));
};
const reject = (ws, reason) => {
  deliver(ws, { op: "fail", reason });
  ws.close(4001, reason);
};
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const roomCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(8)),
    (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
  ).join("");
const invalid = () => new Response("Unavailable", { status: 400 });
export default {
  async fetch(request, env) {
    const u = new URL(request.url);
    if (u.pathname.startsWith("/games/board-rooms/")) return routeBoardRoom(request,env);
    if (!u.pathname.startsWith("/games/rooms/"))
      return site.fetch(request, env);
    const [, , , game, id] = u.pathname.split("/");
    if (
      !enabled.includes(game) ||
      u.origin !== request.headers.get("Origin") ||
      request.headers.get("Upgrade") !== "websocket"
    )
      return invalid();
    const create = id === "new",
      code = create ? roomCode() : id;
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) return invalid();
    const stub = env.ROOMS.get(env.ROOMS.idFromName(game + "-" + code));
    return stub.fetch(
      "https://private/" + game + "/" + code + (create ? "?create=1" : ""),
      { headers: request.headers },
    );
  },
};
// Ephemeral by design. No lobby history or account information written to storage.
export class Match {
  players = [null, null];
  phase = "lobby";
  round = 0;
  elapsed = 0;
  shots = [];
  pending = new Set();
  fetch(request) {
    const u = new URL(request.url);
    const [_, game, code] = u.pathname.split("/");
    if (u.searchParams.has("create")) {
      if (this.code) return invalid();
      this.game = game;
      this.code = code;
      this.expires = setTimeout(() => this.close(), 45 * minute);
    }
    const pair = new WebSocketPair(),
      ws = pair[1];
    ws.accept();
    if (!this.code || this.phase === "closed" || this.pending.size >= 3)
      reject(ws, "expired");
    else {
      this.pending.add(ws);
      const timer = setTimeout(() => {
        if (this.pending.delete(ws)) reject(ws, "timeout");
      }, 7000);
      ws.addEventListener("message", (e) => {
        if (typeof e.data !== "string" || e.data.length > 16384)
          return reject(ws, "invalid");
        let data;
        try {
          data = JSON.parse(e.data);
        } catch {
          return reject(ws, "invalid");
        }
        if (!data || typeof data !== "object") return reject(ws, "invalid");
        if (this.pending.delete(ws)) {
          clearTimeout(timer);
          return this.join(ws, data);
        }
        const seat = this.players.findIndex((p) => p?.ws === ws);
        if (seat >= 0) this.act(seat, data);
      });
      ws.addEventListener("close", () => {
        clearTimeout(timer);
        this.pending.delete(ws);
        this.drop(ws);
      });
      ws.addEventListener("error", () => this.drop(ws));
    }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  broadcast(data) {
    for (const p of this.players) deliver(p?.ws, data);
  }
  get connected() {
    return this.players.every((p) => socketOpen(p?.ws));
  }
  lobby() {
    this.broadcast({
      op: "lobby",
      round: this.round,
      players: this.players.map((p) =>
        p
          ? {
              name: p.name,
              ready: p.ready,
              online: socketOpen(p.ws),
              score: p.score,
            }
          : null,
      ),
    });
  }
  join(ws, d) {
    if (d.op !== "join") return reject(ws, "invalid");
    let seat = this.players.findIndex((p) => p && p.key === d.key);
    if (seat < 0) {
      seat = this.players.indexOf(null);
      if (seat < 0 || this.phase !== "lobby") return reject(ws, "full");
      const name =
        String(d.name || "")
          .replace(/[^\p{L}\p{N} _.-]/gu, "")
          .trim()
          .slice(0, 18) || "P" + (seat + 1);
      this.players[seat] = {
        name,
        key: crypto.randomUUID(),
        ready: false,
        ws,
        window: 0,
        packets: 0,
      };
    }
    const p = this.players[seat];
    if (p.ws !== ws && socketOpen(p.ws)) return reject(ws, "full");
    clearTimeout(p.timer);
    p.ws = ws;
    deliver(ws, { op: "seat", seat, key: p.key, code: this.code });
    if (this.phase === "playing") {
      deliver(ws, {
        op: "sync",
        seed: this.seed,
        round: this.round,
        shots: this.shots.slice(Number(d.received) || 0),
      });
      if (this.connected) this.broadcast({ op: "connected" });
    } else this.lobby();
  }
  drop(ws) {
    const p = this.players.find((p) => p?.ws === ws);
    if (!p) return;
    p.ws = null;
    p.ready = false;
    if (this.phase === "countdown") {
      clearTimeout(this.timer);
      this.phase = "lobby";
    }
    if (this.phase === "playing") this.broadcast({ op: "disconnected" });
    else this.lobby();
    p.timer = setTimeout(() => this.close(), 45000);
  }
  act(seat, d) {
    const p = this.players[seat],
      now = Date.now();
    if (now - p.window >= 1000) {
      p.window = now;
      p.packets = 0;
    }
    if (++p.packets > 45) return reject(p.ws, "rate");
    if (d.op === "leave") return this.close();
    if (d.op === "lobby") {
      clearTimeout(this.timer);
      this.phase = "lobby";
      for (const user of this.players) if (user) user.ready = false;
      return this.lobby();
    }
    if (this.phase === "lobby" && d.op === "ready") {
      p.ready = !p.ready;
      this.lobby();
      if (!this.connected || !this.players.every((p) => p.ready)) return;
      this.phase = "countdown";
      this.broadcast({ op: "countdown" });
      this.timer = setTimeout(() => {
        if (!this.connected || this.phase !== "countdown") return;
        this.seed = seed();
        this.round++;
        this.shots = [];
        this.phase = "playing";
        this.referee = new Referee();
        for (const user of this.players) {
          user.ready = false;
          delete user.score;
        }
        this.broadcast({ op: "start", round: this.round, seed: this.seed });
      }, 3000);
      return;
    }
    if (this.phase !== "playing" || d.round !== this.round) return;
    if (d.op === "finish" && Number.isFinite(d.score)) {
      p.score = Math.max(0, Math.min(1e9, Math.floor(d.score)));
      if (this.players.every((u) => Number.isFinite(u?.score))) {
        this.phase = "lobby";
        this.lobby();
      }
      return;
    }
    if (d.op !== "game" || !d.data || !this.connected) return;
    const a = d.data;
    if (this.game === "voxel-golf") {
      if (a.type !== "shot") return;
      const shot = this.referee.shot(seat, a, now);
      if (!shot) return deliver(p.ws, { op: "rejected" });
      this.shots.push(shot);
      this.broadcast({ op: "game", data: shot });
      return;
    }
    if (
      seat === 0 &&
      a.type === "state" &&
      a.state &&
      typeof a.state === "object"
    )
      return deliver(this.players[1].ws, {
        op: "game",
        data: { type: "state", seat, state: a.state },
      });
    if (seat !== 1) return;
    if (
      this.game === "tiny-kingdom" &&
      a.type === "order" &&
      [a.from, a.to].every((i) => Number.isInteger(i) && i >= 0 && i < 64)
    )
      return deliver(this.players[0].ws, {
        op: "game",
        data: { type: "order", seat, from: a.from, to: a.to },
      });
    if (this.game === "kart-racing" && a.type === "input")
      deliver(this.players[0].ws, { op: "game", data: { ...a, seat } });
  }
  close() {
    this.phase = "closed";
    clearTimeout(this.timer);
    clearTimeout(this.expires);
    for (const p of this.players)
      if (p) {
        clearTimeout(p.timer);
        if (socketOpen(p.ws)) p.ws.close(4000, "ended");
      }
    this.players = [null, null];
  }
}
