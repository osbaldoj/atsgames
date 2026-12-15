import { Round, type Touch, clamp } from "../quick/model";
import type { Copy } from "../kit/core";
import {
  build,
  carries,
  endless,
  routes,
  tuning as cfg,
  xAt,
  yAt,
  distance,
  warning,
  type Lane,
  type Route,
} from "./city";
type Failure = "car" | "truck" | "train" | "raft" | "drift";
type Jump = { x: number; row: number; ticks: number };
const causes: Record<Failure, [string, string]> = {
  car: ["Hit by a car", "Te alcanzó un coche"],
  truck: ["Hit by a truck", "Te alcanzó un camión"],
  train: ["Train crossing", "Te alcanzó el tren"],
  raft: ["Missed the raft", "Caíste al agua"],
  drift: ["Swept off the map", "Te llevó la corriente"],
};
export abstract class Courier extends Round {
  suit = 0;
  legacy = false;
  route!: Route;
  lanes: Lane[] = [];
  delivery = 1;
  section = 0;
  clock = 0;
  row = 0;
  x = xAt(cfg.start);
  highest = 0;
  express = 0;
  lastAdvance = -1;
  checkpoint = 0;
  lives = cfg.lives;
  collected = 0;
  hop?: Jump;
  queued = "";
  delay = 0;
  flash = 0;
  note = "";
  lastFailure?: Failure;
  private origin?: [number, number];
  changed = 0;
  constructor(seed: number, t: Copy, accent: string) {
    super(seed, t, accent);
    this.controls = [
      ["left", "←"],
      ["down", "↓"],
      ["boost", "↑ " + t("Hop", "Saltar")],
      ["right", "→"],
    ];
    this.select(routes[0]);
  }
  get goal() {
    return this.lanes.length - 1;
  }
  get count() {
    return this.route.stamps.reduce(
      (s, _, i) => s + ((this.collected >> i) & 1),
      0,
    );
  }
  get rating() {
    return this.won
      ? 1 +
          Number(this.lives === cfg.lives) +
          Number(this.count === this.route.stamps.length)
      : 0;
  }
  get lane() {
    return this.lanes[this.row];
  }
  get column() {
    return clamp(Math.floor(this.x / cfg.cell), 0, cfg.columns - 1);
  }
  get meters() {
    return this.section * this.goal + this.highest;
  }
  get complete() {
    return (
      this.row === this.goal &&
      (!this.delivery || this.column === this.route.goal)
    );
  }
  select(r?: Route) {
    this.delivery = r?.id ?? 0;
    this.score =
      this.section =
      this.time =
      this.delay =
      this.flash =
      this.changed =
        0;
    this.lives = r ? cfg.lives : 1;
    this.lastFailure = undefined;
    this.note = "";
    this.bursts.length = 0;
    this.active = this.over = this.won = false;
    this.startBlock();
  }
  startBlock() {
    this.route =
      routes.find((r) => r.id === this.delivery) ??
      endless(this.seed, this.section, this.legacy);
    this.lanes = build(
      this.route,
      this.delivery ? this.delivery * 1729 : this.seed ^ this.section,
      this.section,
    );
    this.clock = this.row = this.checkpoint = this.highest = this.collected = 0;
    this.x = xAt(cfg.start);
    this.express = 0;
    this.lastAdvance = -1;
    this.cancel();
    this.refresh();
  }
  cancel() {
    this.origin = undefined;
    this.queued = "";
    this.hop = undefined;
  }
  pointer(type: Touch, x: number, y: number) {
    if (type === "start") this.origin = [x, y];
    if (type === "cancel") this.origin = undefined;
    if (!this.origin || type !== "end") return;
    const dx = x - this.origin[0],
      dy = y - this.origin[1];
    this.origin = undefined;
    this.key(
      Math.max(Math.abs(dx), Math.abs(dy)) < 16
        ? "boost"
        : Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? "right"
            : "left"
          : dy > 0
            ? "down"
            : "up",
    );
  }
  key(a: string) {
    if (
      this.over ||
      this.delay ||
      !["up", "boost", "ok", "down", "left", "right"].includes(a)
    )
      return;
    if (this.hop) {
      this.queued = a;
      return;
    }
    let row = this.row,
      x = this.x;
    if (a === "right" || a === "left")
      x += a === "right" ? cfg.cell : -cfg.cell;
    else if (a === "down") row--;
    else if (row === this.goal)
      x += Math.sign(this.route.goal - this.column) * cfg.cell;
    else row++;
    if (row < 0 || x < cfg.body || x > 360 - cfg.body) return;
    const col = clamp(Math.floor(x / cfg.cell), 0, cfg.columns - 1);
    if (this.lanes[row].kind === "park") x = xAt(col);
    if (this.route.blocks.some(([r, c]) => row === r && col === c)) {
      this.message(
        this.t("Planter · move sideways", "Jardinera · rodea por un lado"),
      );
      return;
    }
    this.active = true;
    this.updateMove(x, row);
  }
  private updateMove(x: number, row: number) {
    this.hop = { x, row, ticks: 0 };
    this.sound(row > this.row ? 480 : 355);
  }
  hazard(row: number, x: number, time: number): Failure | undefined {
    const l = this.lanes[row];
    if (l.kind === "park") return;
    if (x < cfg.body || x > 360 - cfg.body) return "drift";
    if (l.kind === "belt") return;
    const d = distance(l, time, x);
    if (l.kind === "raft") return d > l.length / 2 - 4 ? "raft" : undefined;
    if (d < l.length / 2 + cfg.body) return l.kind;
  }
  unsafeAhead() {
    const row = this.row + 1,
      l = this.lanes[row];
    if (!l) return false;
    if (l.kind === "park")
      return this.route.blocks.some(([r, k]) => r === row && k === this.column);
    if (warning(l, this.clock)) return true;
    const when = this.clock + cfg.hop / 60;
    const drift = carries(l) ? l.speed * cfg.landingMargin : 0;
    return !!(
      this.hazard(row, this.x, when) ||
      this.hazard(row, this.x + drift, when + cfg.landingMargin)
    );
  }
  message(text: string, seconds = 1.1) {
    this.note = text;
    this.flash = seconds;
    this.hint = text;
  }
  recallFailure() {
    if (this.lastFailure)
      this.message(this.t(...causes[this.lastFailure]), 1.55);
  }
  private crash(reason: Failure) {
    this.cancel();
    this.lastFailure = reason;
    this.lastAdvance = -1;
    this.lives--;
    this.changed++;
    this.sound(112);
    const text = this.t(...causes[reason]);
    this.message(text, 1.55);
    if (!this.lives) {
      this.status = this.meters + " m · " + text;
      this.end();
      return;
    }
    this.delay = cfg.respawn;
  }
  private landed() {
    const reason = this.hazard(this.row, this.x, this.clock);
    if (reason) {
      this.crash(reason);
      return;
    }
    const old = this.highest;
    this.highest = Math.max(old, this.row);
    if (this.row > old) {
      this.score += cfg.rowPoints;
      if (this.delivery && this.clock - this.lastAdvance <= cfg.expressWindow) {
        this.express += cfg.expressPoints;
        this.hit(cfg.expressPoints, this.x, yAt(this.row), "#afffe6");
      }
      this.lastAdvance = this.clock;
      this.changed++;
    }
    if (
      this.lane.kind === "park" &&
      this.row > this.checkpoint &&
      this.row < this.goal
    ) {
      this.checkpoint = this.row;
      this.changed++;
      if (this.delivery)
        this.message(this.t("Safe stop saved", "Refugio guardado"), 0.75);
    }
    if (this.delivery) {
      this.route.stamps.forEach(([r, c], i) => {
        if (
          r === this.row &&
          c === this.column &&
          !(this.collected & (1 << i))
        ) {
          this.collected |= 1 << i;
          this.changed++;
          this.hit(cfg.stampPoints, this.x, yAt(this.row), "#ffde55");
          this.message(
            this.t("Stamp", "Sello") +
              " " +
              this.count +
              "/" +
              this.route.stamps.length,
            0.75,
          );
        }
      });
    }
    if (!this.complete) return;
    if (this.delivery) {
      this.score += cfg.deliveryPoints;
      this.end(true);
      this.changed++;
      this.status =
        this.t("Delivered", "Entregado") +
        " · " +
        "★".repeat(this.rating) +
        "☆".repeat(3 - this.rating) +
        " · " +
        this.t("Stamps ", "Sellos ") +
        this.count +
        "/" +
        this.route.stamps.length +
        (this.express
          ? " · " + this.t("Express", "Exprés") + " +" + this.express
          : "");
      this.hint = this.t("Parcel delivered!", "¡Paquete entregado!");
      this.sound(1040);
    } else {
      this.section++;
      this.startBlock();
      this.message(
        this.t("Next block", "Siguiente tramo") + " · " + (this.section + 1),
      );
      this.sound(830);
    }
  }
  step(dt: number) {
    if (this.over) return;
    this.clock += dt;
    this.flash -= dt;
    if (this.delay) {
      if (!--this.delay) {
        this.row = this.checkpoint;
        this.x = xAt(cfg.start);
        this.origin = undefined;
      }
    } else if (this.hop) {
      if (++this.hop.ticks >= cfg.hop) {
        this.x = this.hop.x;
        this.row = this.hop.row;
        this.hop = undefined;
        this.landed();
        const next = this.queued;
        this.queued = "";
        if (next) this.key(next);
      }
    } else if (this.row) {
      if (carries(this.lane)) this.x += this.lane.speed * dt;
      const reason = this.hazard(this.row, this.x, this.clock);
      if (reason) this.crash(reason);
    }
    if (!this.over) this.refresh();
  }
  refresh() {
    this.status = this.delivery
      ? "♥".repeat(this.lives) +
        " · " +
        this.t("Stamps ", "Sellos ") +
        this.count +
        "/" +
        this.route.stamps.length
      : this.meters + " m";
    this.hint = this.guide();
  }
  guide() {
    if (this.delay) return this.note;
    if (this.row === this.goal)
      return (
        this.t("Reach the mailbox", "Llega al buzón") +
        " " +
        (this.column < this.route.goal ? "→" : "←")
      );
    const next = this.lanes[this.row + 1];
    if (next.kind === "train" && warning(next, this.clock))
      return this.t(
        "Red light · wait for the train",
        "Luz roja · espera al tren",
      );
    if (this.lane.kind === "belt")
      return this.t(
        "Moving belt · hop before the edge",
        "Cinta en marcha · salta antes del borde",
      );
    if (this.lane.kind === "raft")
      return this.t(
        "Hop off before the edge",
        "Salta antes de llegar al borde",
      );
    if (this.flash > 0) return this.note;
    if (
      this.delivery &&
      this.lane.kind === "park" &&
      this.route.stamps.some(
        ([r], i) =>
          r > this.row &&
          r <= this.row + 2 &&
          this.lanes[r].kind !== "park" &&
          !(this.collected & (1 << i)),
      )
    )
      return this.t(
        "Line up with the stamp before crossing",
        "Alinéate con el sello antes de cruzar",
      );
    if (next.kind === "belt")
      return this.t(
        "The belt carries you sideways",
        "La cinta te lleva de lado",
      );
    if (next.kind === "raft")
      return this.t("Land on a wooden raft", "Salta sobre una balsa");
    if (next.kind === "train")
      return this.t("Cross before the red light", "Cruza antes de la luz roja");
    if (!this.active)
      return this.delivery
        ? this.t(
            "Tap to hop to the mailbox. Swipe to turn.",
            "Toca para avanzar al buzón. Desliza para girar.",
          )
        : this.t(
            "One life. Cross as far as you can.",
            "Una vida. Cruza todo lo que puedas.",
          );
    if (
      this.delivery &&
      this.route.stamps.some(
        ([r], i) => this.row === r && !(this.collected & (1 << i)),
      )
    )
      return this.t(
        "Move sideways for the stamp",
        "Ve de lado para recoger el sello",
      );
    if (this.lane.kind === "park" && !this.delivery)
      return this.t(
        "One life. Each new row scores points.",
        "Una vida. Cada fila nueva suma puntos.",
      );
    if (this.lane.kind === "park")
      return this.t(
        "Wait for a gap. Quick hops score more.",
        "Espera un hueco. Encadena saltos para sumar más.",
      );
    return this.t(
      "You can hop back or sideways",
      "También puedes retroceder o ir de lado",
    );
  }
  snapshot() {
    return {
      suit: this.suit,
      hop: this.hop,
      route: this.delivery,
      section: this.section,
      row: this.row,
      x: this.x,
      hearts: this.lives,
      checkpoint: this.checkpoint,
      stamps: this.count,
      clock: this.clock,
    };
  }
}
