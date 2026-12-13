import type { Copy } from "../../kit/core";
import { square } from "../../classics/table";
import { claimable, type S } from "../../classics/rules/chess";
import { esc, catalog, colorName, sideIndex, read, store } from "../config";
import type { Position } from "../match";
import { games } from "../registry";
import { qr } from "./qr";
import { controls, codePattern, maxTaps } from "./protocol";
import { newKey, send, shelf, link, RoomError, type Room } from "./client";

const btn = (id: string, text: string, primary = false) =>
  `<button type="button" data-room="${id}" class="room-btn ${primary ? "emphasis" : ""}">${text}</button>`;
const nickname = "ats.board.room.name";
const two = (n: number) => String(n).padStart(2, "0");
function time(ms: number) {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const hours = Math.floor(total / 3600);
  return (
    (hours ? hours + ":" : "") +
    two(Math.floor(total / 60) % 60) +
    ":" +
    two(total % 60)
  );
}
export function mountRoom(
  root: HTMLElement,
  id: string,
  t: Copy,
  exit: () => void,
): () => void {
  const rules = games[id],
    board = catalog[id],
    tickets = shelf(id);
  const given =
    new URL(location.href).searchParams.get("boardRoom")?.toUpperCase() ?? "";
  const color = (side: number) => colorName(board, side, t);
  const turn = (mine: boolean) =>
    mine ? t("Your turn", "Tu turno") : t("Opponent’s turn", "Turno del rival");
  const result = (winner: number | null, names: string[]) =>
    winner
      ? esc(names[sideIndex(winner)]) + t(" wins", " gana")
      : t("Draw", "Empate");
  const reason = (value: string) =>
    ({
      board: t("Game over", "Fin de partida"),
      time: t("Time expired", "Tiempo agotado"),
      limit: t("Move limit", "Límite de jugadas"),
      claim: t("Draw claimed", "Tablas reclamadas"),
      agreement: t("By agreement", "Por acuerdo"),
      resign: t("Resignation", "Abandono"),
    })[value] ?? "";
  const q = <T extends HTMLElement = HTMLElement>(s: string) =>
    wrapper.querySelector<T>(s)!;
  let tick = 0,
    room: Room | undefined,
    selection: Position | undefined,
    taps: number[] = [],
    key = "",
    poll = 0,
    offset = 0;
  let active: AbortController | undefined,
    posting = false,
    offline = false,
    closed = false,
    storing = true;
  const refreshes = new Set<AbortController>();
  const wrapper = document.createElement("section");
  wrapper.className = root.closest(".board-room") ? "private-table" : "tabletop board-room " + id;
  wrapper.innerHTML = `<div class="room-panel"><div class="room-head">${btn("exit", t("Back", "Volver"))}<strong>${t("Private room", "Sala privada")}</strong>${btn("home", t("My games", "Partidas"))}</div><div role="status" class="room-notice"></div><div class="room-body"></div></div>`;
  root.replaceChildren(wrapper);
  const body = q(".room-body");
  function notice(text = "") {
    q(".room-notice").textContent =
      text ||
      (!storing
        ? t(
            "Unable to save this seat. Keep this tab open.",
            "No se pudo guardar tu lugar. Deja abierta esta pestaña.",
          )
        : "");
  }
  function stop() {
    active?.abort();
    active = undefined;
    clearTimeout(poll);
    clearInterval(tick);
    for (const ref of refreshes) ref.abort();
    refreshes.clear();
  }
  function clear() {
    selection = undefined;
    taps = [];
  }
  function myGames() {
    const list = tickets.list();
    const group = (finished: boolean) =>
      list
        .filter((v) => (v.phase === "finished") === finished)
        .map((v) => {
          const label = finished
            ? result(v.winner, v.names)
            : v.phase === "lobby"
              ? t("Lobby", "Sala")
              : turn(v.me === v.turn);
          return btn(
            v.code,
            `<span>${esc(v.names[sideIndex(-v.me)] || v.code)}</span> <b>${label}</b>`,
          );
        })
        .join("");
    const ongoing = group(false),
      finished = group(true);
    q(".room-shelf").innerHTML = list.length
      ? `${ongoing ? `<h3>${t("Active matches", "Partidas activas")}</h3>${ongoing}` : ""}${finished ? `<h3>${t("Completed", "Terminadas")}</h3>${finished}` : ""}`
      : "";
  }
  async function refresh() {
    const queue = tickets.list();
    async function next() {
      while (queue.length && !closed && !room) {
        const v = queue.shift()!,
          ref = new AbortController();
        refreshes.add(ref);
        try {
          const r = await send(id, v.code, v.key, "status", {}, ref);
          if (!ref.signal.aborted) tickets.update(v.code, v.key, r);
        } catch (e) {
          if (e instanceof RoomError && e.status === 410)
            tickets.update(v.code);
        } finally {
          refreshes.delete(ref);
        }
      }
    }
    await Promise.all([next(), next()]);
    if (!closed && !room && q(".room-shelf")) myGames();
  }
  function home(code = "") {
    stop();
    clear();
    room = undefined;
    posting = offline = false;
    key = "";
    wrapper.removeAttribute("aria-busy");
    notice();
    history.replaceState(history.state, "", link(code || "new"));
    const name = String(read(nickname, "")).slice(0, 16);
    body.innerHTML = `<div class="room-card">
    <small>ATS · ${t("Local preview", "Vista previa local")}</small>
    <h2>${t("Play with a friend", "Juega con un amigo")}</h2>
    <label>${t("Nickname", "Apodo")}<input name="name" maxlength="16" autocomplete="off" placeholder="${t("Player", "Jugador")}" value="${esc(name)}"></label>
    <details ${code ? "" : "open"}><summary>${t("New match", "Nueva partida")}</summary>
    <label>${t("Your side", "Tu lado")}<select name="side">${[1, -1, 0].map((s) => `<option value="${s}">${s ? color(s) : t("Random", "Al azar")}</option>`).join("")}</select></label>
    <label>${t("Time limit", "Tiempo")}<select name="control">${controls.map((c) => `<option value="${c.id}" ${c.id === "move-24" ? "selected" : ""}>${t(c.en, c.es)}</option>`).join("")}</select></label>
    ${btn("create", t("Create room", "Crear sala"), true)}</details>
    <label>${t("Room code", "Código de sala")}<input name="code" autocomplete="off" autocapitalize="characters" maxlength="20" placeholder="ABCD…" value="${esc(code)}"></label>
    ${btn("join", t("Join", "Unirme"), !!code)}
    <small>${t("Use this browser to resume. Clearing site data loses your seat.", "Vuelve con este navegador. Si borras los datos del sitio, perderás tu lugar.")}</small>
    <div class="room-shelf"></div></div>`;
    myGames();
    if (code && tickets.find(code)) enter(code);
    else void refresh();
  }
  function enter(code: string) {
    if (code !== "new" && !codePattern.test(code))
      return notice(
        t("Enter a 16-character code.", "Escribe un código de 16 caracteres."),
      );
    const value = (field: string) =>
      q<HTMLInputElement>("[name=" + field + "]").value;
    const name = value("name").trim();
    store(nickname, name);
    const previous = tickets.find(code);
    key = previous?.key ?? (code === "new" ? newKey() : tickets.pending(code));
    void request(
      code === "new" ? "create" : previous ? "status" : "join",
      { name, side: +value("side"), control: value("control") },
      code,
    );
  }
  function clock() {
    if (!room || room.phase !== "playing" || !room.deadline) return;
    const remaining = room.deadline - (performance.now() + offset);
    const current = q("time[data-remaining]");
    if (current) current.textContent = time(remaining);
    if (remaining <= 0 && !active && !offline && !document.hidden)
      void request("status");
  }
  function sheet(r: Room) {
    clearInterval(tick);
    if (r.phase === "playing" && r.deadline)
      tick = window.setInterval(clock, 500);
    const bank = controls.find((c) => c.id === r.control)!;
    const mine = sideIndex(r.me),
      lobby = r.phase === "lobby",
      done = r.phase === "finished",
      myTurn = r.position?.turn === r.me;
    const player = (i: number) => {
      const moving = r.phase === "playing" && i === sideIndex(r.position!.turn);
      const suffix = i === mine ? t(" · You", " · Tú") : "";
      const status =
        lobby || done
          ? r.ready[i]
            ? "✓"
            : ""
          : moving && r.deadline
            ? "<time data-remaining></time>"
            : bank.bank
              ? `<time>${time(r.banks[i])}</time>`
              : "";
      return `<div class="room-seat ${moving ? "moving" : ""}"><span><b>${esc(r.names[i] || t("Waiting…", "En espera…"))}</b>${suffix}<small>${color(i ? -1 : 1)}</small></span>${status}</div>`;
    };
    const ready = r.ready[mine]
      ? `<p>${t("Ready · waiting for your opponent", "Listo · esperando al rival")}</p>`
      : btn(
          "ready",
          lobby
            ? t("Ready", "Listo")
            : t("Rematch · swap sides", "Revancha · cambiar de lado"),
          true,
        );
    const label = t(bank.en, bank.es);
    const flip = id === "chess" && r.me < 0;
    if (lobby) {
      const url = link(r.code);
      body.innerHTML = `<div class="room-card"><small>${label}</small><h2>${t("Invite a friend", "Invita a un amigo")}</h2>
     <div class="room-invite">${qr(url)}<div><code>${r.code}</code>${btn("copy", t("Copy link", "Copiar enlace"))}</div></div>
     <small>${t("The first guest to join takes the other seat. Lobby closes at ", "El primer invitado en entrar toma el otro lugar. La sala cierra a las ")}${new Date(r.expires).toLocaleTimeString()}</small>
     ${player(0)}${player(1)}${ready}</div>`;
    } else {
      const actions = done
        ? ready
        : `<div class="room-actions">
       ${r.offer === r.me ? t("Draw offered", "Empate ofrecido") : r.offer === -r.me ? `${btn("accept", t("Accept draw", "Aceptar empate"), true)}${btn("decline", t("Decline", "Rechazar"))}` : btn("draw", t("Offer draw", "Ofrecer empate"))}
       ${id === "chess" && myTurn && claimable(r.position as S) ? btn("claim", t("Claim draw", "Reclamar tablas")) : ""}
       ${btn("resign", t("Resign", "Rendirme"))}</div>`;
      const title = done
        ? result(r.winner, r.names) + " · " + reason(r.reason)
        : turn(myTurn);
      body.innerHTML = `<div class="room-game">
       <div class="room-field">${player(flip ? 0 : 1)}<div class="surface" ${done || !myTurn ? "inert" : ""}></div>${player(flip ? 1 : 0)}</div>
       <div class="room-card"><small>${label} · #${r.round}</small>
       <strong role="status" data-turn="${done ? "done" : myTurn ? "me" : "them"}">${title}</strong>
       <div class="room-hint"></div>${actions}
       <details open><summary>${t("Moves", "Jugadas")} · ${r.log.length}</summary>
       <div class="room-moves">${r.log.map((l, i) => `<span>${i + 1}. ${esc(l.text)}</span>`).join("")}</div></details>
       ${r.results.length ? `<details><summary>${t("Match history", "Historial")}</summary>${r.results.map((v) => `<p>#${v.round} · ${result(v.winner, v.players)} · ${reason(v.reason)} · ${v.count}</p>`).join("")}</details>` : ""}
       <small>${done ? "" : r.deadline ? t("Clocks keep running when you leave.", "El reloj sigue al salir.") : t("Closes after 30 days of inactivity.", "Se cierra tras 30 días sin jugadas.")} ${r.code}</small></div></div>`;
      q(".room-moves").scrollTop = q(".room-moves").scrollHeight;
      paint();
      clock();
    }
  }
  function paint() {
    const pos = selection ?? room!.position!;
    const field = q(".surface");
    field.innerHTML = rules.view(pos, t);
    if (id === "chess" && room!.me < 0 && pos.promote < 0) {
      const cells = field.querySelector(".cells")!;
      for (const el of [
        ...cells.querySelectorAll<HTMLElement>("[data-move]"),
      ].reverse()) {
        const i = Number(el.dataset.move),
          n = 63 - i;
        el.removeAttribute("data-coord");
        if (n % 8 === 0 || n >= 56)
          el.dataset.coord = square(i, 8)[n % 8 === 0 ? 1 : 0];
        cells.append(el);
      }
    }
    q(".room-hint").textContent =
      room!.phase === "playing" && room!.me === pos.turn
        ? rules.hint(pos, t)
        : "";
  }
  function move(n: number) {
    if (
      !room?.position ||
      room.phase !== "playing" ||
      room.me !== room.position.turn ||
      offline
    )
      return;
    const pos = structuredClone(selection ?? room.position);
    const outcome = rules.play(pos, n, t);
    if (outcome === 0) {
      if (id === "chess" && pos.promote < 0) taps = pos.pick < 0 ? [] : [n];
      else taps.push(n);
      selection = pos;
      if (taps.length >= maxTaps) clear();
      paint();
      q('[data-move="' + n + '"]')?.focus({ preventScroll: true });
    } else if (outcome === 1) {
      const list = [...taps, n];
      clear();
      void request("play", { taps: list });
    }
  }
  function schedule(delay = 0) {
    clearTimeout(poll);
    if (!room || document.hidden || closed) return;
    const idle = room.phase === "finished" && !room.ready.some(Boolean);
    const slow = room.control.startsWith("move-") && room.phase === "playing";
    poll = window.setTimeout(
      () => request("status"),
      delay || (offline ? 4500 : idle ? 12000 : slow ? 3200 : 1150),
    );
  }
  async function request(op: string, fields: object = {}, code = room?.code) {
    if (!code || posting || closed) return;
    if (active && op === "status") return;
    active?.abort();
    const ref = (active = new AbortController());
    const start = performance.now();
    posting = op !== "status" || !room;
    if (posting) wrapper.setAttribute("aria-busy", "true");
    clearTimeout(poll);
    let retry = false;
    try {
      const r = await send(
        id,
        code,
        key,
        op,
        { version: room?.version, round: room?.round, ...fields },
        ref,
        op === "status" ? room : undefined,
      );
      if (active !== ref || closed) return;
      const changed = !room || room.version !== r.version;
      const recovered = offline;
      offset = r.now - (start + performance.now()) / 2;
      room = r;
      offline = false;
      if (changed) {
        clear();
        history.replaceState(history.state, "", link(r.code));
        storing = tickets.update(r.code, key, r);
        if (storing && op === "join") tickets.clearPending(code);
        notice();
        sheet(r);
      } else if (recovered) {
        notice();
        clear();
        sheet(r);
      }
    } catch (err) {
      if (active !== ref || closed) return;
      clear();
      if (err instanceof RoomError && [410, 403].includes(err.status)) {
        if (err.status === 410) tickets.update(code);
        tickets.clearPending(code);
        home();
        notice(
          err.status === 410
            ? t("Room expired or missing.", "La sala caducó o no existe.")
            : t(
                "Private room or no seats left.",
                "Sala privada o sin lugares.",
              ),
        );
      } else if (err instanceof RoomError && err.status < 500) {
        if (room) {
          sheet(room);
          retry = true;
        }
        notice(
          t(
            "The server rejected this action. Check the board and try again.",
            "Acción rechazada. Revisa el tablero e inténtalo de nuevo.",
          ),
        );
      } else {
        offline = true;
        notice(
          room
            ? t("Connection lost. Reconnecting…", "Sin conexión. Reconectando…")
            : t(
                "Can’t reach the server. Try again.",
                "Sin respuesta del servidor. Vuelve a intentar.",
              ),
        );
      }
    } finally {
      if (active === ref) {
        posting = false;
        active = undefined;
        wrapper.removeAttribute("aria-busy");
        schedule(retry ? 40 : 0);
      }
    }
  }
  function click(e: Event) {
    const el = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!el) return;
    const action = el.dataset.room;
    if (action === "exit") {
      dispose();
      exit();
      return;
    }
    if (posting) return;
    if (action === "home") {
      home();
      return;
    }
    if (!room) {
      if (action === "join")
        enter(
          q<HTMLInputElement>("[name=code]")
            .value.trim()
            .replaceAll(" ", "")
            .toUpperCase(),
        );
      else if (action === "create") enter("new");
      else if (action && codePattern.test(action)) enter(action);
      return;
    }
    if (el.dataset.move !== undefined) move(Number(el.dataset.move));
    else if (action === "copy") {
      const url = link(room.code);
      if (navigator.clipboard?.writeText)
        void navigator.clipboard.writeText(url).then(
          () => notice(t("Link copied", "Enlace copiado")),
          () => notice(url),
        );
      else notice(url);
    } else if (action) {
      if (
        action === "resign" &&
        !confirm(t("Resign this game?", "¿Abandonar esta partida?"))
      )
        return;
      void request(action);
    }
  }
  function resume() {
    if (document.hidden) clearTimeout(poll);
    else if (room) void request("status");
    else void refresh();
  }

  function dispose() {
    closed = true;
    stop();
    wrapper.removeEventListener("click", click);
    window.removeEventListener("online", resume);
    document.removeEventListener("visibilitychange", resume);
    wrapper.remove();
  }
  wrapper.addEventListener("click", click);
  window.addEventListener("online", resume);
  document.addEventListener("visibilitychange", resume);
  home(codePattern.test(given) ? given : "");
  return dispose;
}
