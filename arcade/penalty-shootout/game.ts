import { type Touch, clamp, dirs } from "../quick/model";
import {
  colors,
  box,
  dot,
  ring,
  line,
  label,
  jewel,
  type Pen,
} from "../quick/art";
import { pos, action, control, field, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  zone = 0;
  goals = 0;
  rival = 0;
  flight = 0;
  shot = 0;
  keeper = 0;
  turn = 0;
  note = "";
  status = this.t("Shoot", "Tira") + " 1 / 5";
  controls = control(
    ["left", "←"],
    ["boost", this.t("Select", "Elegir")],
    ["right", "→"],
  );
  key(a: string) {
    if (this.flight) return;
    if (dirs.includes(a))
      this.zone = (this.zone + (a === "left" ? 5 : a === "right" ? 1 : 3)) % 6;
    if (!action(a)) return;
    this.play();
    this.shot = this.turn % 2 ? this.pick(6) : this.zone;
    this.keeper = this.turn % 2 ? this.zone : this.pick(6);
    this.flight = 0.72;
    this.sound(230);
  }
  pointer(k: Touch, x: number, y: number) {
    if (k === "start" && !this.flight) {
      this.zone = clamp(Math.floor((x - 24) / 104), 0, 2) + (y > 157 ? 3 : 0);
      this.key("boost");
    }
  }
  step(dt: number) {
    if (!this.flight) return;
    this.flight = Math.max(0, this.flight - dt);
    if (!this.flight) {
      const goal = this.shot !== this.keeper;
      if (goal) {
        if (this.turn % 2) this.rival++;
        else this.goals++;
      }
      const success = goal !== !!(this.turn % 2);
      this.note = goal ? this.t("Goal", "Gol") : this.t("Saved", "Atajada");
      this.hit(success ? 100 : 0, 180, 235, success ? colors[0] : colors[5]);
      this.turn++;
      this.status =
        this.goals +
        " – " +
        this.rival +
        " · " +
        (this.turn % 2 ? this.t("Save", "Ataja") : this.t("Shoot", "Tira")) +
        " " +
        Math.min(5, Math.floor(this.turn / 2) + 1) +
        "/5";
      if (this.turn === 10) {
        this.status = this.goals + " – " + this.rival;
        this.end(this.goals > this.rival);
      }
    }
  }
  paint(c: Pen) {
    field(c, "#082b50", "#36776a");
    for (let i = 0; i < 92; i++)
      dot(
        c,
        (i % 23) * 16,
        13 + Math.floor(i / 23) * 15,
        4,
        colors[i % 6] + "88",
      );
    for (let i = 0; i < 6; i++)
      box(c, 0, 224 + i * 32, 360, 32, 0, i % 2 ? "#23644f" : "#266f5a");
    box(c, 20, 75, 320, 154, 4, "#fff");
    box(c, 26, 81, 308, 148, 0, "#152946");
    for (let i = 0; i < 21; i++)
      line(c, 27 + i * 15, 81, 27 + i * 15, 229, "#89abc444");
    for (let i = 0; i < 10; i++)
      line(c, 27, 81 + i * 15, 334, 81 + i * 15, "#89abc444");
    const pt = (z: number) =>
      pos(76 + 104 * (z % 3), 116 + Math.floor(z / 3) * 70);
    for (let i = 0; i < 6; i++) {
      const p = pt(i);
      ring(c, p.x, p.y, 23, i === this.zone ? colors[3] : "#ffffff50", 3);
    }
    const u = this.flight ? 1 - this.flight / 0.72 : 0,
      interp = (z: number, y: number) =>
        pos(180 + (pt(z).x - 180) * u, y + (pt(z).y - y) * u);
    const a = interp(this.keeper, 171),
      b = interp(this.shot, 353);
    line(c, a.x - 26, a.y - 10, a.x + 26, a.y - 10, colors[1], 11);
    box(c, a.x - 11, a.y - 12, 22, 42, 7, colors[1]);
    dot(c, a.x, a.y - 22, 13, "#fac18a");
    jewel(c, b.x, b.y, 18 - u * 7, "#fff");
    dot(c, b.x, b.y, 5, "#213862");
    if (!this.flight) label(c, 180, 279, this.note, 21);
  }
}

export const create = entry(Play, 0, listing.controls);
