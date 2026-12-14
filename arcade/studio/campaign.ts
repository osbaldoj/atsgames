import { Stage, action } from "../quick/series";
import { dirs, dx, dy, random, type Touch } from "../quick/model";
import { box, label, type Pen } from "../quick/art";
import { mount } from "../quick/runtime";
import type { GameContext } from "../kit/core";
export type Ledger = Record<string, number>;
type Target = { x: number; y: number; w: number; h: number; id: number };
// Persist only completed decisions. Transient selections and animations never enter the profile.
export abstract class Campaign extends Stage {
  abstract initial(): Ledger;
  abstract refresh(): void;
  abstract act(id: number): void;
  s: Ledger = {};
  save = (v: Ledger) => {};
  targets: Target[] = [];
  focusId = -1;
  message = "";
  notice = 0;
  clock = 0;
  init(saved: Ledger = {}, save = (data: Ledger) => {}) {
    this.save = save;
    const defaults = { ...this.initial(), turn: 0, points: 0, seed: this.seed };
    this.s = { ...defaults };
    if (
      saved.campaign === 1 &&
      Object.keys(defaults).every((k) => Number.isSafeInteger(saved[k]))
    ) {
      for (const k of Object.keys(defaults)) this.s[k] = saved[k];
    }
    this.score = this.s.points;
    this.active = true;
    this.refresh();
  }
  roll(salt = 0) {
    return random(
      this.s.seed + Math.imul(this.s.turn, 2654435761) + salt * 1327217,
    )();
  }
  pay(cost: number) {
    if (this.s.cash < cost) {
      this.say(this.t("Need ", "Faltan ") + (cost - this.s.cash));
      return false;
    }
    this.s.cash -= cost;
    return true;
  }
  say(text: string) {
    this.message = text;
    this.notice = 2.4;
  }
  commit(points = 0, x = 180, y = 145) {
    this.play();
    this.s.turn++;
    if (points) this.hit(points, x, y);
    else this.sound(440);
    this.s.points = this.score;
    this.refresh();
    this.save({
      ...this.s,
      campaign: this.over ? 0 : 1,
      decisions: this.over ? 0 : this.s.turn,
    });
  }
  step(dt: number, h = 0, v = 0) {
    this.clock += dt;
    this.notice -= dt;
  }
  begin() {
    this.targets.length = 0;
  }
  target(c: Pen, id: number, x: number, y: number, w: number, h: number) {
    this.targets.push({ id, x, y, w, h });
    if (id === this.focusId) outline(c, x + 1, y + 1, w - 2, h - 2, "#fff");
  }
  button(
    c: Pen,
    id: number,
    x: number,
    y: number,
    w: number,
    h: number,
    title: string,
    sub = "",
    active = false,
    tint = this.accent,
  ) {
    box(c, x, y, w, h, 9, active ? tint : "#16263a");
    if (!active) outline(c, x, y, w, h, tint + "60", 1);
    const ink = active ? "#09131f" : "#ffffff";
    label(
      c,
      x + w / 2,
      y + h / 2 - (sub ? 8 : 0),
      title,
      Math.min(14, (w * 1.48) / title.length),
      ink,
    );
    if (sub)
      label(
        c,
        x + w / 2,
        y + h / 2 + 10,
        sub,
        Math.min(12, (w * 1.55) / sub.length),
        active ? "#182738" : tint,
      );
    this.target(c, id, x, y, w, h);
  }
  ribbon(c: Pen, text: string, y = 0) {
    box(c, 0, y, 360, 32, 0, "#071424ec");
    const value = this.notice > 0 ? this.message : text;
    label(
      c,
      180,
      y + 16,
      value,
      Math.min(14, 560 / value.length),
      this.notice > 0 ? "#ffdb81" : "#ebf5ff",
    );
  }
  pointer(type: Touch, x: number, y: number) {
    if (type !== "start") return;
    this.focusId = -1;
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const a = this.targets[i];
      if (x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h) {
        this.act(a.id);
        return;
      }
    }
  }
  key(key: string) {
    const current = this.targets.find((o) => o.id === this.focusId);
    if (action(key)) {
      const item = current ?? this.targets[0];
      if (item) this.act(item.id);
      return;
    }
    const d = dirs.indexOf(key);
    if (d < 0 || !this.targets.length) return;
    let target = this.targets[0],
      min = Infinity;
    if (current)
      for (const o of this.targets) {
        const x = o.x - current.x + (o.w - current.w) / 2,
          y = o.y - current.y + (o.h - current.h) / 2;
        const forward = x * dx[d] + y * dy[d],
          side = Math.abs(x * dy[d] - y * dx[d]);
        const distance = forward + side * 2;
        if (forward > 0 && distance < min) {
          target = o;
          min = distance;
        }
      }
    this.focusId = target.id;
  }
  snapshot() {
    return { ...super.snapshot(), ...this.s };
  }
}
export function launch(
  Model: new (seed: number, t: GameContext["t"], color: string) => Campaign,
  accent: string,
) {
  return async (ctx: GameContext) => {
    const game = new Model(ctx.seed, ctx.t, accent);
    if (ctx.restart) ctx.save({ campaign: 0, decisions: 0 });
    game.init(ctx.restart ? {} : ctx.saved, ctx.save);
    return mount(ctx, game);
  };
}
export function outline(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  width = 2,
  r = 8,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
export function slots(prefix: string, values: number[]): Ledger {
  return Object.fromEntries(values.map((v, i) => [prefix + i, v]));
}
export function cycle(n: number) {
  return Array.from({ length: n }, (_, i) => i);
}
