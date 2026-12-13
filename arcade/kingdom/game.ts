declare const __QA__: boolean;
import { type Game, type GameContext } from "../kit/core";
import { mapAt, missions } from "./maps";
import { Realm, cost, sendSize, isFrame } from "./sim";
import { Archipelago } from "./view";
export async function create(ctx: GameContext): Promise<Game> {
  const { hud, canvas, room, t, audio, input } = ctx;
  const player = (room?.seat ?? 0) + 1;
  const max = Math.max(
    0,
    Math.min(missions.length - 1, ctx.saved.mission || 0),
  );
  hud.innerHTML =
    '<div id="realm"><div id="council"></div><div id="orders"><div id="hint"></div><div class="row"><button id="nextMap"></button><button id="improve"></button></div></div></div>';
  const root = hud.querySelector<HTMLElement>("#realm")!;
  const text = root.querySelector("#council")!,
    hint = root.querySelector("#hint")!,
    choose = root.querySelector<HTMLButtonElement>("#nextMap")!,
    up = root.querySelector<HTMLButtonElement>("#improve")!;
  let id = room
      ? missions.length
      : __QA__ && localStorage.getItem("lab.kingdom")
        ? Number(localStorage.getItem("lab.kingdom"))
        : max,
    seed = room?.seed ?? ctx.seed,
    quality = 1,
    selected = -1,
    cursor = 0,
    countdown = 0,
    active = !!room,
    done = false;
  let sim: Realm, view: Archipelago, previous: number[];
  function begin() {
    sim = new Realm(mapAt(id, seed), !room);
    view = new Archipelago(
      canvas,
      sim,
      root,
      pick,
      Math.min(2, Math.floor(id / 5)),
      ctx.reducedMotion,
    );
    previous = sim.bases.map((b) => b.team * 10 + b.level);
    cursor = sim.bases.findIndex((b) => b.team === player);
    selected = -1;
    active = !!room;
    view.resize(quality);
    ui();
  }
  function cycle() {
    if (room || active) return;
    view.destroy(true);
    id = id === missions.length ? 0 : id === max ? missions.length : id + 1;
    if (id === missions.length) seed++;
    begin();
  }
  function ui() {
    const b = sim.bases[selected];
    const lang = +t("0", "1");
    const detail = sim.sites[cursor].kind;
    const tip =
      detail === "H"
        ? t("Hills · +2 defense", "Cerros · +2 defensa")
        : detail === "G"
          ? t("Mine · bonus gold", "Mina · más oro")
          : detail === "F"
            ? t("Woods · faster growth", "Bosque · más tropas")
            : "";
    text.innerHTML =
      (id < missions.length ? id + 1 + " · " : "") +
      sim.map.name[lang] +
      "<br>" +
      [t("Blue", "Azul"), t("Red", "Rojo")][player - 1] +
      " · " +
      Math.floor(sim.gold[player]) +
      " " +
      t("gold", "oro") +
      (tip ? "<br>" + tip : "");
    choose.hidden = active;
    choose.textContent =
      id >= max && id < missions.length
        ? t("Skirmish", "Escaramuza")
        : t("Mission", "Misión") + " " + (id === missions.length ? 1 : id + 2);
    up.hidden = !b;
    up.disabled = !b || b.level === 3 || sim.gold[player] < cost(b.level);
    up.textContent =
      b && b.level === 3
        ? t("Max level", "Nivel máximo")
        : t("Upgrade", "Mejorar") + " · " + (b ? cost(b.level) : 0);
    const linked = b && sim.sites[selected].links.includes(cursor);
    hint.textContent =
      b && sendSize(b.units) < 1
        ? t("Waiting for recruits", "Reclutando tropas")
        : b
          ? t("Send ", "Enviar ") +
            sendSize(b.units) +
            (linked
              ? " → " +
                Math.floor(sim.bases[cursor].units) +
                " " +
                t("troops", "tropas")
              : " · " +
                sim.sites[selected].links.length +
                t(" routes", " rutas"))
          : player === 1
            ? t("Choose a blue castle", "Elige un castillo azul")
            : t("Choose a red castle", "Elige un castillo rojo");
  }
  function order(to: number) {
    const from = selected;
    if (done || from < 0 || (from === to && up.disabled)) return;
    if (player === 2) room!.send({ type: "order", from, to });
    else if (!sim.order(player, from, to)) return;
    selected = -1;
    active = true;
    audio.tone(390, 640, 0.2, 0.14, "triangle");
    audio.noise(0.16, 0.12, 1720);
    if (from !== to)
      for (let i = 1; i < 5; i++)
        audio.tone(117, 74, 0.06, 0.08, "triangle", 0.19 * i);
    ui();
  }
  function pick(i: number) {
    if (done) return;
    cursor = i;
    if (selected === i) selected = -1;
    else if (selected !== -1 && sim.sites[selected].links.includes(i)) {
      if (sendSize(sim.bases[selected].units) > 0) order(i);
      else audio.tone(185, 120, 0.12, 0.08);
      return;
    } else if (sim.bases[i].team === player) {
      selected = i;
      audio.tone(300, 410, 0.09, 0.08);
    }
    ui();
  }
  up.onclick = () => order(selected);
  choose.onclick = cycle;
  begin();
  const scope = new AbortController();
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!input.playing) return;
      const i = view.closest(e.clientX, e.clientY);
      if (i >= 0) pick(i);
    },
    { signal: scope.signal },
  );
  const detach = room?.on((msg) => {
    if (
      msg.type === "order" &&
      msg.seat === 1 &&
      player === 1 &&
      Number.isInteger(msg.from) &&
      Number.isInteger(msg.to)
    )
      sim.order(2, Number(msg.from), Number(msg.to));
    if (msg.type === "state" && msg.seat === 0 && player === 2) {
      const s = msg.state;
      if (!isFrame(s, sim)) return;
      sim.bases = s.bases;
      sim.waves = s.waves;
      sim.gold = s.gold;
      sim.elapsed = s.elapsed;
      sim.winner = s.winner;
    }
  });
  return {
    start() {},
    update(dt) {
      if (done) return;
      if (input.tap("left")) cursor = view.move(cursor, -1, 0);
      if (input.tap("right")) cursor = view.move(cursor, 1, 0);
      if (input.tap("gas") || input.tap("up"))
        cursor = view.move(cursor, 0, -1);
      if (input.tap("brake") || input.tap("down"))
        cursor = view.move(cursor, 0, 1);
      if (input.tap("boost") || input.tap("ok")) pick(cursor);
      if (input.tap("secondary")) {
        if (selected >= 0) order(selected);
        else cycle();
      }
      if (active && player === 1) sim.step(dt);
      sim.bases.forEach((b, i) => {
        const v = b.team * 10 + b.level;
        if (previous[i] !== v) {
          previous[i] = v;
          view.celebrate(i);
          const up = b.team === player;
          audio.noise(0.28, 0.18, 1260);
          for (let k = 0; k < 3; k++) {
            const note =
              (up ? 330 : 280) * Math.pow(2, ((up ? 1 : -1) * k) / 3);
            audio.tone(note, note, 0.26, 0.15, "triangle", k * 0.087);
          }
        }
      });
      if (selected >= 0 && sim.bases[selected].team !== player) selected = -1;
      countdown -= dt;
      if (countdown <= 0 || sim.winner) {
        countdown = 0.14;
        if (room?.seat === 0) room.send({ type: "state", state: sim.state() });
        ui();
      }
      if (sim.winner) {
        done = true;
        const won = sim.winner === player;
        if (won && id < missions.length)
          ctx.save({
            mission: Math.max(max, Math.min(missions.length - 1, id + 1)),
          });
        ctx.finish(
          (won ? Math.max(100, 2000 - Math.floor(sim.elapsed) * 5) : 0) +
            sim.bases.filter((b) => b.team === player).length * 100,
          sim.map.name[+t("0", "1")],
          won,
        );
      }
    },
    draw() {
      view.draw(selected, cursor);
    },
    resize(dpr) {
      quality = dpr;
      view.resize(dpr);
    },
    pause() {},
    resume() {},
    destroy() {
      scope.abort();
      detach?.();
      view.destroy();
    },
    snapshot: () => ({ ...sim.state(), id, selected, cursor, active }),
  };
}
