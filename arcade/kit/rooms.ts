import { q, type Copy, type GameRoom } from "./core";
type Signal = Record<string, unknown>;
type Peer = { name: string; ready: boolean; online: boolean; score?: number };
type Hooks = {
  t: Copy;
  dialog: HTMLDialogElement;
  show: (html: string) => void;
  nickname: string;
  game: string;
  play: () => void;
  pause: () => void;
  resume: () => void;
  back: () => void;
  leave: () => void;
  share: () => void;
};
export class Party implements GameRoom {
  seat: 0 | 1 = 0;
  seed = 0;
  private socket?: WebSocket;
  private code = "new";
  private key = "";
  private round = 0;
  private shots = 0;
  private connecting = false;
  private closed = false;
  private timer = 0;
  private attempts = 0;
  private listeners = new Set<(data: Signal) => void>();
  private queue: Signal[] = [];
  private name = "";

  private match = false;
  private reconnect = false;
  private hooks: Hooks;
  constructor(h: Hooks) {
    this.hooks = h;
    const { show, t, dialog } = h;
    const invite = new URL(location.href).searchParams.get("room") || "";
    show(
      `<h2>${t("Private match", "Partida privada")}</h2><label>${t("Nickname", "Apodo")} <input id="alias" maxlength="18"></label><button id="host">${t("Create room", "Crear sala")}</button><label>${t("Room code", "Código de sala")} <input id="roomcode" maxlength="8" autocapitalize="characters" autocomplete="off"></label><button id="join">${t("Join room", "Unirme")}</button><p role="status" id="network"></p>`,
    );
    const nick = q<HTMLInputElement>("#alias"),
      code = q<HTMLInputElement>("#roomcode");
    nick.value = h.nickname || t("Guest", "Invitado");
    if (/^[A-Z2-9]{8}$/.test(invite)) code.value = invite;
    const connect = (id: string) => {
      if (this.connecting) return;
      if (id !== "new" && !/^[A-HJ-NP-Z2-9]{8}$/.test(id)) {
        q("#network").textContent = t("Check the code", "Revisa el código");
        return;
      }
      this.name = nick.value;
      this.code = id;
      this.connecting = true;
      q("#network").textContent = t("Connecting…", "Conectando…");
      this.open();
    };
    q("#host").onclick = () => connect("new");
    q("#join").onclick = () => connect(code.value.trim().toUpperCase());
    dialog.onclose = () => {
      if (!this.match && !this.closed) {
        this.dispose();
        h.leave();
      }
    };
  }
  private open() {
    const u = new URL(
      "/games/rooms/" + this.hooks.game + "/" + this.code,
      location.href,
    );
    u.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const s = (this.socket = new WebSocket(u));
    s.onopen = () =>
      this.write({
        op: "join",
        name: this.name,
        key: this.key,
        received: this.shots,
      });
    s.onmessage = (e) => this.receive(JSON.parse(e.data));
    s.onclose = (e) => {
      if (this.closed) return;
      if (e.code >= 4000 || !this.key || this.attempts++ >= 8) {
        this.dispose();
        this.hooks.leave();
        this.hooks.show(
          "<p>" +
            this.hooks.t(
              "Room closed or unavailable.",
              "Sala cerrada o no disponible.",
            ) +
            "</p>",
        );
        return;
      }
      this.reconnect = true;
      if (this.match) this.hooks.pause();
      this.timer = window.setTimeout(
        () => this.open(),
        Math.min(4500, 500 * this.attempts),
      );
    };
  }
  private write(d: Signal) {
    if (this.socket?.readyState === 1)
      this.socket.send(JSON.stringify({ ...d, round: this.round }));
  }
  send(data: Signal) {
    this.write({ op: "game", data });
  }
  on(handle: (d: Signal) => void) {
    this.listeners.add(handle);
    for (const d of this.queue) handle(d);
    this.queue = [];
    return () => this.listeners.delete(handle);
  }
  private dispatch(data: Signal) {
    if (data.type === "shot") this.shots++;
    if (!this.listeners.size) {
      if (this.queue.length < 360) this.queue.push(data);
      return;
    }
    this.listeners.forEach((f) => f(data));
  }
  private receive(d: {
    op: string;
    seat: 0 | 1;
    key: string;
    code: string;
    seed: number;
    players: (Peer | null)[];
    round: number;
    data: Signal;
    shots: Signal[];
  }) {
    const { t, show, dialog } = this.hooks;
    switch (d.op) {
      case "seat":
        this.seat = d.seat;
        this.key = d.key;
        this.code = d.code;
        this.attempts = 0;
        break;
      case "lobby": {
        clearInterval(this.timer);
        if (this.match) {
          this.hooks.back();
          this.match = false;
        }
        const ready = d.players[this.seat]?.ready;
        show(
          `<h2>${t("Room", "Sala")} <span id="pin"></span></h2><ol id="roster"></ol><button id="copy">${t("Copy invitation", "Copiar invitación")}</button><button id="ready" class="primary">${ready ? t("Cancel", "Cancelar") : d.round ? t("Rematch", "Revancha") : t("Ready", "Listo")}</button><p id="network" role="status"></p>`,
        );
        q("#pin").textContent = this.code;
        for (const p of d.players) {
          const row = document.createElement("li");
          row.textContent = p
            ? p.name +
              " · " +
              (!p.online
                ? t("Reconnecting", "Reconectando")
                : p.ready
                  ? t("Ready", "Listo")
                  : p.score != null
                    ? String(p.score)
                    : t("Waiting", "En espera"))
            : t("Open seat", "Lugar libre");
          q("#roster").append(row);
        }
        q("#ready").onclick = () => this.write({ op: "ready" });
        q("#copy").onclick = async () => {
          const url =
            location.origin +
            "/games/" +
            this.hooks.game +
            "/?room=" +
            this.code;
          this.hooks.share();
          try {
            await navigator.clipboard.writeText(url);
            q("#network").textContent = t("Link copied", "Enlace copiado");
          } catch {
            q("#network").textContent = url;
          }
        };
        break;
      }
      case "countdown": {
        let n = 3;
        show('<h2 id="countdown">3</h2>');
        this.timer = window.setInterval(() => {
          if (n > 1 && q("#countdown"))
            q("#countdown").textContent = String(--n);
        }, 1000);
        break;
      }
      case "start":
        clearInterval(this.timer);
        this.match = true;
        this.round = d.round;
        this.seed = d.seed;
        this.shots = 0;
        this.queue = [];
        this.reconnect = false;
        dialog.close();
        this.hooks.play();
        break;
      case "sync":
        for (const a of d.shots) this.dispatch(a);
        break;
      case "game":
        this.dispatch(d.data);
        break;
      case "disconnected":
        this.reconnect = true;
        this.hooks.pause();
        break;
      case "connected":
        if (this.reconnect && !document.hidden) this.hooks.resume();
        this.reconnect = false;
        break;
      case "rejected":
        this.dispatch({ type: "reject" });
        break;
    }
  }
  finish(score: number) {
    this.write({ op: "finish", score });
  }
  lobby() {
    this.write({ op: "lobby" });
  }
  dispose() {
    this.closed = true;
    clearTimeout(this.timer);
    this.hooks.dialog.onclose = null;
    this.write({ op: "leave" });
    this.socket?.close();
    this.listeners.clear();
  }
}
