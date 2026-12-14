import { Stage, entry } from "../quick/series";
import { clamp, type Touch } from "../quick/model";
import { box, dot, label, line, halo, type Pen } from "../quick/art";
import { field } from "../quick/series";
import { poly } from "../studio/paint";
const rivals = [
  { speed: 1.35, reach: 0.32, delay: 0.31 },
  { speed: 1.7, reach: 0.32, delay: 0.27 },
  { speed: 1.94, reach: 0.35, delay: 0.23 },
];
const project = (x: number, y: number) => [
  180 + x * (152 - 65 * y),
  344 - y * 242,
];
const points = 5;
export class Play extends Stage {
  player = 0;
  ai = 0;
  touchX = 0;
  spin = 0;
  me = 0;
  cpu = 0;
  progress = 0;
  shot = false;
  outbound = true;
  from = 0;
  to = 0;
  bend = 0;
  returns = 0;
  pauseTime = 0;
  status = "0 : 0";
  opponent() {
    return rivals[this.round - 1];
  }
  serve() {
    if (this.shot || this.pauseTime > 0 || this.over) return;
    this.play();
    this.returns = 0;
    this.launch(
      this.player,
      clamp(-this.player + 0.3, -0.85, 0.85),
      this.spin,
      true,
    );
  }
  launch(from: number, to: number, spin: number, out: boolean) {
    this.shot = true;
    this.progress = 0;
    this.outbound = out;
    this.from = from;
    this.to = to;
    this.bend = spin;
    this.sound(out ? 570 : 410);
  }
  pointer(type: Touch, x: number, y: number) {
    if (type === "start" || type === "move") {
      this.touchX = clamp((x - 180) / 152, -1, 1);
      if (type === "start") this.serve();
    }
  }
  key(a: string) {
    if (a === "boost" || a === "ok") this.serve();
    if (a === "left" || a === "right")
      this.touchX = clamp(this.player + (a === "left" ? -0.13 : 0.13), -1, 1);
  }
  point(player: boolean) {
    this.shot = false;
    this.pauseTime = 0.75;
    if (player) {
      this.me++;
      this.hit(100, 180, 100);
    } else {
      this.cpu++;
      this.sound(120);
    }
    this.status = this.me + " : " + this.cpu;
    if (this.cpu === points) {
      this.end();
      return;
    }
    if (this.me === points) {
      if (!this.next(rivals.length)) return;
      this.me = this.cpu = 0;
      this.status = "0 : 0";
    }
  }
  step(dt: number, h = 0) {
    this.pauseTime = Math.max(0, this.pauseTime - dt);
    if (h) this.touchX = clamp(this.touchX + h * dt * 2.95, -1, 1);
    const v = clamp(this.touchX - this.player, -dt * 6, dt * 6);
    this.player += v;
    this.spin = clamp(this.spin * Math.exp(-8 * dt) + v * 2.2, -1, 1);
    if (!this.shot) {
      this.ai *= Math.exp(-4 * dt);
      return;
    }
    const ai = this.opponent(),
      prev = this.progress;
    const duration = Math.max(
      0.59,
      1.06 - this.round * 0.055 - this.returns * 0.023,
    );
    this.progress += dt / duration;
    if (prev < 0.73 && this.progress >= 0.73) this.sound(295);
    const target = this.outbound
      ? this.progress > ai.delay
        ? this.to + this.bend * 0.13
        : this.ai
      : 0;
    const reach = ai.speed * dt * (this.outbound ? 1 : 0.27);
    this.ai = clamp(this.ai + clamp(target - this.ai, -reach, reach), -1, 1);
    if (this.progress < 1) return;
    if (this.outbound) {
      if (Math.abs(this.ai - this.to) > ai.reach) {
        this.point(true);
        return;
      }
      const aim = clamp(
        -this.player * 0.58 + (this.random() - 0.5) * 1.54,
        -0.98,
        0.98,
      );
      this.launch(this.to, aim, this.random() - 0.5, false);
    } else {
      const gap = this.to - this.player;
      if (Math.abs(gap) > 0.29) {
        this.point(false);
        return;
      }
      this.returns++;
      this.hit(10, 180 + this.player * 152, 312);
      this.launch(
        this.to,
        clamp(gap * 3 + this.spin - 0.45 * this.player, -0.99, 0.99),
        this.spin,
        true,
      );
    }
  }
  paint(c: Pen) {
    field(c, "#251839", "#0b1829");
    halo(c, 184, 86, 240, "#a0479455");
    label(
      c,
      180,
      22,
      this.t("Match ", "Partido ") +
        this.round +
        "/3     •     " +
        this.me +
        " : " +
        this.cpu,
      18,
    );
    for (const x of [28, 332])
      for (let i = 0; i < 4; i++)
        box(c, x - 5, 65 + i * 16, 10, 8, 2, i % 2 ? "#ff728a" : "#3dbcdc");
    poly(c, "#165071", 20, 354, 93, 111, 267, 111, 340, 354);
    poly(c, "#218998", 28, 344, 93, 102, 267, 102, 332, 344);
    const corners = [
      project(-1, 0),
      project(-1, 1),
      project(1, 1),
      project(1, 0),
    ];
    corners.forEach(([x, y], i) => {
      const [u, v] = corners[(i + 1) % corners.length];
      line(c, x, y, u, v, "#fff", 3);
    });
    line(c, 180, 102, 180, 344, "#f6f9f8", 2);
    const paddle = (x: number, y: number, k: number, col: string) => {
      c.save();
      c.translate(x, y);
      c.rotate(x < 180 ? -0.35 : 0.35);
      c.scale(k, k);
      box(c, -7, 4, 14, 45, 5, "#efb77d");
      dot(c, 0, 0, 30, "#f8d69e");
      dot(c, 0, -2, 28, col);
      dot(c, -10, -13, 7, "#ffffff28");
      c.restore();
    };
    paddle(180 + this.ai * 87, 80, -0.82, "#ff5864");
    box(c, 53, 199, 254, 24, 1, "#10172dad");
    for (let x = 56; x < 306; x += 7) line(c, x, 199, x, 223, "#afdeff88", 1);
    for (let y = 201; y < 224; y += 6) line(c, 53, y, 307, y, "#afdeff88", 1);
    line(c, 50, 198, 310, 198, "#fefde5", 3);
    const u = this.shot ? this.progress : 0,
      t = this.outbound ? u : 1 - u;
    const [x, y] = project(
      this.shot
        ? this.from +
            (this.to - this.from) * u +
            Math.sin(u * Math.PI) * this.bend * 0.18
        : this.player,
      this.shot ? t : 0,
    );
    const height =
      u < 0.73 ? (1 - u / 0.73) * (32 + u * 200) : 210 * (u - 0.73) * (1.5 - u);
    dot(c, x, y, 6, "#072a4799");
    paddle(180 + this.player * 152, 342, 1.11, this.accent);
    halo(c, x, y - height, 23, "#fff28188");
    dot(c, x, y - height, 9 - t * 3, "#ffdb50");
    dot(c, x - 2, y - height - 3, 3, "white");
    box(c, 93, 375, 174, 28, 12, "#0b1829ec");
    label(
      c,
      180,
      389,
      this.shot
        ? this.t("Rally  ", "Intercambio  ") + this.returns
        : this.t("Tap to serve", "Toca para sacar"),
      15,
    );
  }
}
export const create = entry(Play, 4, [
  "First to five. Tap to serve, drag or use arrows to move. Sweep on contact for spin.",
  "Gana con cinco. Toca para sacar y arrastra o usa las flechas. Desliza al golpear para dar efecto.",
]);
