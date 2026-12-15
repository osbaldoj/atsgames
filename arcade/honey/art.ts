import { Flight, center, opening, dropY } from "./sim";
import { outfits, lanterns } from "./routes";
const scenes = [
  ["#9f3828", "#ffae32", "#ffe990", "#8c2f31", "#572235"],
  ["#277fbf", "#6edae0", "#ffe9a1", "#287a63", "#164852"],
  ["#265379", "#98c8ad", "#ffeab4", "#744150", "#472d50"],
  ["#ac3926", "#ff7b21", "#ffe578", "#93332a", "#4a2247"],
  ["#121447", "#604aaf", "#f3d6fd", "#20265c", "#171e40"],
  ["#101743", "#293d88", "#9bffd6", "#203667", "#131a46"],
];
const tau = Math.PI * 2;
export class Apiary {
  motes = Array.from({ length: 44 }, () => ({
    x: 0,
    y: 0,
    life: 0,
    vx: 0,
    vy: 0,
    color: "",
  }));
  trail = new Float32Array(20);
  index = 0;
  reset() {
    this.trail.fill(0);
    for (const m of this.motes) m.life = 0;
  }
  firefly(x: number, y: number, size: number, time: number) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    const wave = Math.sin(time * 7);
    const halo = c.createRadialGradient(0, 0, 2, 0, 0, 42);
    halo.addColorStop(0, "#daffba");
    halo.addColorStop(0.32, "#72ffeeb8");
    halo.addColorStop(1, "#53ffd500");
    this.oval(0, 0, 42, 42, halo);
    c.strokeStyle = "#a1ffec";
    c.lineWidth = 2.4;
    c.setLineDash([5, 6]);
    c.lineDashOffset = -time * 14;
    c.beginPath();
    c.arc(0, 0, 26 + wave * 1.5, 0, tau);
    c.stroke();
    for (const sign of [-1, 1]) {
      this.oval(sign * 11, -7, 6, 12, "#e4ffff", sign * (0.64 + 0.21 * wave));
      this.oval(sign * 11, -6, 3, 9, "#88d8ec", sign * (0.64 + 0.21 * wave));
    }
    this.oval(0, 4, 9, 12, "#072740");
    this.oval(0, 7, 7, 8, "#b5ff6c");
    this.oval(0, 8, 4, 5, "#ffffdb");
    this.oval(0, -5, 9, 7, "#092748");
    for (const sign of [-1, 1]) this.oval(sign * 3, -5, 1.3, 2, "#fff");
    c.restore();
  }
  aurora(w: number, h: number, time: number, x: number) {
    const c = this.c;
    const radius = Math.min(w, h) * 0.105;
    this.oval(w * 0.47, h * 0.28, radius * 1.18, radius * 1.18, "#85fff51f");
    this.oval(w * 0.47, h * 0.28, radius, radius, "#e1fff2");
    this.oval(
      w * 0.47 + radius * 0.28,
      h * 0.28 - radius * 0.21,
      radius * 0.84,
      radius * 0.84,
      "#234679",
    );
    const veil = c.createLinearGradient(0, 0, 0, h * 0.48);
    veil.addColorStop(0, "#a587fe00");
    veil.addColorStop(0.58, "#6effce52");
    veil.addColorStop(1, "#91ffe000");
    for (let layer = 0; layer < 2; layer++) {
      c.beginPath();
      c.moveTo(0, 0);
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * 6 + time * 0.42 + layer * 2 + x * 0.0006;
        c.lineTo(
          (w * i) / 48,
          h *
            (0.28 +
              layer * 0.09 +
              Math.sin(a) * 0.09 +
              Math.sin(2.2 * a) * 0.03),
        );
      }
      c.lineTo(w, 0);
      c.fillStyle = veil;
      c.fill();
    }
    for (let i = 0; i < 28; i++) {
      const k = 1.4 + 0.8 * Math.sin(time * 2 + i * 7);
      const dx = (((i * 137 - x * 0.04) % w) + w) % w,
        dy = h * (0.09 + (0.38 * ((i * 17) % 29)) / 29);
      this.oval(dx, dy, k, k * 2.6, "#ceffffb8");
      this.oval(dx, dy, k * 2.6, k, "#ceffffb8");
    }
  }
  burst(y: number, color: string) {
    for (let k = 0; k < 12; k++) {
      const a = this.motes[this.index++ % this.motes.length],
        r = (k * tau) / 12;
      a.x = 0;
      a.y = y;
      a.life = 0.65;
      a.vx = 165 * Math.cos(r);
      a.vy = 165 * Math.sin(r) - 60;
      a.color = color;
    }
  }
  animate(dt: number, y: number) {
    this.trail.copyWithin(1, 0);
    this.trail[0] = y;
    for (const a of this.motes)
      if (a.life > 0) {
        a.life -= dt;
        a.vy += 380 * dt;
        a.x += (a.vx - 75) * dt;
        a.y += a.vy * dt;
      }
  }
  constructor(public c: CanvasRenderingContext2D) {}
  oval(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string | CanvasGradient,
    angle = 0,
  ) {
    const c = this.c;
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  curve(
    x: number,
    y: number,
    xx: number,
    yy: number,
    u: number,
    v: number,
    color: string,
    width: number,
  ) {
    const c = this.c;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(xx, yy, u, v);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  comb(x: number, y: number, r: number, color: string) {
    const c = this.c;
    c.beginPath();
    for (let j = 0; j < 6; j++)
      c.lineTo(
        x + r * Math.cos((j * tau) / 6),
        y + r * Math.sin((j * tau) / 6),
      );
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  flower(x: number, y: number, r: number, color: string, angle: number) {
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + angle;
      this.oval(
        x + Math.cos(a) * r * 0.56,
        y + Math.sin(a) * r * 0.56,
        r * 0.53,
        r * 0.27,
        color,
        a,
      );
    }
    this.oval(x, y, r * 0.39, r * 0.39, "#e77624");
    this.oval(x, y - r * 0.06, r * 0.32, r * 0.32, "#ffdb46");
  }
  backdrop(run: Flight, w: number, h: number, time: number) {
    const m = run.zone,
      c = this.c,
      p = scenes[m];
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, p[0]);
    bg.addColorStop(0.55, p[1]);
    bg.addColorStop(1, p[2]);
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    const sky = c.createRadialGradient(
      w * 0.72,
      h * 0.39,
      1,
      w * 0.72,
      h * 0.39,
      h * 0.42,
    );
    sky.addColorStop(0, m === lanterns.zone ? "#5beec061" : p[2]);
    sky.addColorStop(1, p[2] + "00");
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    if (m === 0) {
      const d = Math.max(34, Math.min(h, w) * 0.12);
      for (let i = -1; i < w / (d * 1.5) + 2; i++)
        for (let j = -1; j < h / (d * 1.732) + 1; j++) {
          const x = d * i * 1.5 - ((run.x * 0.035) % (d * 1.5)),
            y = (j + (i % 2) * 0.5) * d * 1.732;
          this.comb(x, y, d * 0.92, "#98252426");
          this.comb(x, y + d * 0.05, d * 0.79, "#ffcd5527");
        }
    }
    if (m === 0 || m === 3) {
      const drip = c.createLinearGradient(0, 0, 0, h * 0.18);
      drip.addColorStop(0, "#bb4222");
      drip.addColorStop(1, "#ffba17");
      for (let k = 0; k <= w / 65 + 2; k++) {
        const j = k + Math.floor((run.x * 0.14) / 65),
          x = (k - 1) * 65 - ((run.x * 0.14) % 65);
        const len = h * (0.1 + 0.06 * Math.sin(j * 54 + time * 0.43));
        this.oval(x, 0, 45, len * 0.68, drip);
        this.oval(x, 0, 14, len, drip);
        this.oval(x - 4, len * 0.78, 3, 7, "#ffe69e");
      }
    }
    if (m === lanterns.zone) this.aurora(w, h, time, run.x);
    if (m === 4) this.oval(w * 0.66, h * 0.32, h * 0.092, h * 0.092, "#ffffd6");
    if (m === 3)
      for (let i = 0; i < 7; i++) {
        const x = ((((i * 0.183 - run.x * 0.0001) % 1) + 1) % 1) * w;
        this.oval(
          x,
          h * 0.39 + Math.sin(time + i) * h * 0.15,
          w * 0.027,
          h * 0.63,
          "#fff6a73c",
        );
      }
    const stride = Math.max(58, Math.min(h, w) * 0.18);
    for (let tier = 0; tier < 2; tier++) {
      const offset = run.x * (0.12 + tier * 0.18);
      for (let j = 0; j <= w / stride + 2; j++) {
        const i = j + Math.floor(offset / stride),
          x = (j - 1) * stride - (offset % stride);
        const y = h * (0.83 + tier * 0.09 + Math.sin(i * 14 + tier) * 0.045);
        c.globalAlpha = tier ? 0.63 : 0.23;
        if (m === 2 && tier === 0) {
          this.oval(x, y, stride * 0.15, h * 0.2, "#fff3c0");
          this.oval(x, y - h * 0.15, stride * 0.72, stride * 0.53, "#bc444a");
          for (let k = -1; k <= 1; k++)
            this.oval(
              x + k * stride * 0.36,
              y - h * 0.15 - stride * 0.19,
              6,
              4,
              "#fff2dc",
            );
        }
        this.oval(x, y + h * 0.17, stride * 1.8, h * 0.23, p[3]);
        this.oval(
          x,
          y,
          stride * 0.23,
          h * 0.095,
          p[4],
          Math.sin(i + time * 0.36),
        );
        c.globalAlpha = 1;
        if (tier && i % 2 === 0)
          this.flower(
            x,
            y,
            stride * 0.36,
            m === 4 ? "#eb92ff" : "#fff2bb",
            time * 0.2,
          );
      }
    }
    for (let i = 0; i < 30; i++)
      this.oval(
        (((i * 67 - run.x * 0.26) % w) + w) % w,
        h * (0.18 + 0.68 * (Math.sin(i * 8) + 1) * 0.5) +
          Math.sin(time * 1.8 + i) * 9,
        1 + (i % 3),
        1 + (i % 3),
        "#ffffcc94",
      );
  }
  thorn(x: number, y: number, d: number, size: number, t: number) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.scale(size, size * d);
    const grad = c.createLinearGradient(-26, 0, 26, 0);
    grad.addColorStop(0, "#462047");
    grad.addColorStop(0.55, "#843056");
    grad.addColorStop(1, "#43183e");
    c.fillStyle = grad;
    c.fillRect(-20, 16, 40, 1500);
    for (let i = 0; i < 10; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      this.oval(
        16 * dir,
        53 + i * 43,
        10,
        26,
        i % 2 ? "#6a254c" : "#802a51",
        dir * 0.78,
      );
      this.oval(0, 63 + i * 43, 21, 6, "#af3b58");
    }
    c.translate(0, 27);
    c.rotate(Math.sin(t) * 0.19);
    for (let i = 0; i < 10; i++) {
      c.rotate(tau / 10);
      c.beginPath();
      c.moveTo(-9, -17);
      c.lineTo(1, -34);
      c.lineTo(8, -19);
      c.closePath();
      c.fillStyle = "#4a183f";
      c.fill();
    }
    this.oval(0, 0, 24, 24, "#491839");
    this.oval(-1, -3, 20, 19, "#ad3154");
    this.oval(-7, -8, 8, 5, "#ff7481", -0.41);
    this.oval(5, 6, 4, 3, "#7d2246");
    c.restore();
  }
  bee(
    x: number,
    y: number,
    anim: number,
    size: number,
    run: Flight,
    skin: number,
  ) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.rotate(run.speed * 0.0011);
    c.scale(size, size);
    if (run.power) {
      this.oval(0, 0, 48, 48, "#fff7844d");
      this.oval(0, 0, 39, 39, "#ffff9839");
    }
    const dark = "#412038";
    for (let i = 0; i < 2; i++) {
      c.save();
      c.translate(-5, -13);
      c.rotate(-0.85 + 0.55 * Math.sin(anim * 35 + i * 0.8) + i * 0.6);
      this.oval(0, -15, 12, 23, "#39659797");
      this.oval(0, -16, 10, 21, "#e5ffffea");
      this.oval(-4, -23, 3, 8, "white");
      c.restore();
    }
    this.oval(-27, 2, 12, 4, dark);
    const yellow = outfits[skin].color;
    this.oval(-5, 0, 27, 21, dark);
    this.oval(-5, -1, 25, 18, yellow);
    this.oval(-16, -1, 6, 17, dark);
    this.oval(-4, -1, 6, 19, dark);
    for (const i of [-1, 1]) {
      this.oval(i * 10, 19, 4, 6, dark, i * 0.6);
      this.curve(15, -16, 16, -28, 18 + i * 10, -30, dark, 2.6);
      this.oval(18 + i * 10, -30, 3.5, 3.5, dark);
    }
    this.oval(13, -2, 21, 21, dark);
    this.oval(13, -2, 19, 18, yellow);
    this.oval(13, 2, 17, 14, "#ffde7f");
    for (const s of [-1, 1]) {
      const ex = 16 + s * 9;
      this.oval(ex, 0, 3.9, Math.sin(anim * 3) > 0.99 ? 1 : 5.6, dark);
      this.oval(ex + 1, -2, 1.45, 1.45, "white");
      this.oval(ex - 1, 7, 4, 2, "#ff9872");
    }
    this.curve(13, 5, 16, 10, 20, 5, dark, 2);
    if (skin === 6) {
      this.oval(-5, 15, 16, 5, "#2f448e", 0.18);
      this.oval(-24, 14, 13, 4, "#72ffee", -0.15 + Math.sin(anim * 6) * 0.22);
      for (const side of [-1, 1]) {
        this.curve(6, -16, 6 + side * 5, -34, 6 + side * 16, -30, "#172050", 2);
        this.oval(6 + side * 16, -30, 7, 7, "#baffe977");
        this.oval(6 + side * 16, -30, 4, 4, "#ecff89");
      }
      this.comb(6, -18, 7, "#3964b0");
      this.comb(6, -18, 4, "#fdffc3");
    }
    if (skin === 4) {
      this.oval(-7, 13, 14, 6, "#2965a3", 0.2);
      this.oval(-21, 16, 11, 4, "#b6fbff", -0.3);
      this.flower(7, -20, 10, "#ecffff", 0);
    }
    if (skin === 5) {
      c.fillStyle = "#823546";
      c.beginPath();
      c.moveTo(-1, -14);
      c.lineTo(-4, -33);
      c.lineTo(6, -25);
      c.lineTo(11, -38);
      c.lineTo(16, -25);
      c.lineTo(26, -33);
      c.lineTo(23, -14);
      c.fill();
      this.oval(11, -19, 12, 5, "#ffd25a");
      this.comb(11, -21, 4, "#fa4779");
      for (const i of [-1, 0, 1])
        this.oval(11 + i * 14, i ? -32 : -37, 3, 3, "#ffdd64");
    }
    if (skin === 1) this.flower(5, -19, 8, "#ff7187", 0.2);
    if (skin === 3) {
      for (let i = -1; i <= 1; i++) {
        this.oval(6 + i * 8, -20, 4, 7, "#5a308c", i * 0.48);
        this.oval(6 + i * 8, -21, 2.8, 4.7, "#dbb4ff", i * 0.48);
      }
      this.oval(6, -16, 6, 3.8, "#fffada");
    }
    if (skin === 2) {
      this.oval(10, -18, 11, 5, "#297862", 0.35);
      this.oval(16, -20, 7, 5, "#8cff70", -0.55);
    }
    c.restore();
  }
  badge(x: number, y: number, size: number) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    this.oval(0, 0, 29, 29, "#e1ffffa0");
    c.beginPath();
    c.moveTo(0, -26);
    c.lineTo(22, -16);
    c.quadraticCurveTo(22, 16, 0, 26);
    c.quadraticCurveTo(-22, 16, -22, -16);
    c.closePath();
    c.fillStyle = "#27cfef";
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#123d76";
    c.stroke();
    this.curve(-12, -9, -4, -11, 0, -15, "#feffed", 4);
    this.comb(0, 3, 9, "white");
    c.restore();
  }
  hive(x: number, y: number, size: number, t: number) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12 + t * 0.36;
      this.comb(132 * Math.cos(a), 132 * Math.sin(a), i % 2 ? 4 : 7, "#fffbb8");
    }
    for (let i = 0; i < 5; i++) {
      const w = 90 - 5 * (i - 3) ** 2;
      this.oval(0, -74 + i * 34, w, 33, "#793044");
      this.oval(0, -74 + i * 34, w - 5, 27, "#f18a1e");
      this.oval(0, -80 + i * 34, w - 7, 19, "#ffd34b");
      this.oval(-w * 0.53, -87 + i * 34, w * 0.18, 4, "#fff2a6");
    }
    this.oval(0, 26, 40, 48, "#ffec77");
    this.oval(0, 29, 34, 44, "#572239");
    this.flower(-69, 59, 30, "#fffde1", 0.12);
    this.flower(71, 60, 23, "#ffa4c5", 0.24);
    c.restore();
  }
  draw(run: Flight, w: number, h: number, time: number, skin: number) {
    const c = this.c,
      top = Math.max(0, 73 - h * 0.086),
      bottom = Math.max(0, (h > 510 ? 114 : 60) - h * 0.06),
      sy = (h - top - bottom) / 720,
      sx = w / 800,
      px = w * 0.26;
    const size = Math.min(1.42, sy, Math.max(0.82, w / 710));
    this.backdrop(run, w, h, time);
    c.save();
    c.translate(0, top);
    const home = px + (run.finishX - run.x) * sx;
    if (home < w + 140 * size) this.hive(home, 360 * sy, size, time);
    for (const g of run.gates) {
      const gx = px + (g.x - run.x) * sx,
        y = center(g, run.time);
      if (gx < -80 || gx > w + 150) continue;
      for (const sign of [-1, 1]) {
        const half = opening(g, run.time);
        const edge = (y + sign * half) * sy;
        if (g.secret && Math.sign(g.secret - y) === sign) {
          const radius = g.shield ? half : 55;
          this.thorn(gx, (g.secret + sign * radius) * sy, sign, size, time);
          const a = (g.secret - sign * radius) * sy;
          c.fillStyle = "#542540";
          c.fillRect(
            gx - 16 * size,
            Math.min(a, edge),
            32 * size,
            Math.abs(a - edge),
          );
          this.oval(gx, a, 18 * size, 7 * size, "#8d3f67");
          this.oval(gx, edge, 18 * size, 7 * size, "#8d3f67");
          if (!g.passed) {
            const fy = g.secret * sy;
            this.oval(gx, fy, 32 * size, 32 * size, "#fffcea99");
            this.flower(gx, fy, 26 * size, "#9f2459", time);
            this.flower(gx, fy, 21 * size, "#ff85bb", time);
            if (g.shield) this.badge(gx, g.shield * sy, size);
          }
        } else this.thorn(gx, edge, sign, size, time);
      }
      if (g.pulse || g.sway) {
        for (const sign of [-1, 1]) {
          const edge = (y + sign * opening(g, run.time)) * sy;
          const dir = g.pulse ? -sign : sign;
          c.strokeStyle = "#ffe68e";
          c.lineWidth = 4 * size;
          for (const k of [0, 1]) {
            const v = edge + sign * (29 + k * 11) * size;
            c.beginPath();
            c.moveTo(gx - 9 * size, v);
            c.lineTo(gx, v + dir * 6 * size);
            c.lineTo(gx + 9 * size, v);
            c.stroke();
          }
        }
      }
      if (g.petal && !g.passed) {
        const py = (y + g.petal) * sy;
        const s = Math.min(size, sy);
        for (let i = 3; i > 0; i--) {
          this.oval(
            gx - i * 29 * sx,
            py - g.petal * sy * i * 0.16,
            (6 - i) * s,
            (6 - i) * s,
            "#fff5ff",
          );
        }
        this.oval(
          gx,
          py,
          (24 + 2 * Math.sin(time * 4)) * s,
          23 * s,
          "#fff1ff91",
        );
        this.flower(gx, py, 19 * s, "#4d257d", time * 0.6);
        this.flower(gx, py, 15 * s, "#be8fff", time * 0.6);
      }
      if (!g.passed && run.route) {
        c.lineWidth = 2.4 * size;
        c.strokeStyle = "#fff1a3b0";
        c.beginPath();
        for (const dot of g.trail)
          c.lineTo(px + (dot.x - run.x) * sx, dropY(g, dot, run.time) * sy);
        c.stroke();
      }
      for (const d of g.trail)
        if (!d.taken && !(g.passed && run.route)) {
          const x = px + (d.x - run.x) * sx,
            y = dropY(g, d, run.time) * sy + Math.sin(time * 3 + d.x) * 3;
          this.oval(x, y, 13 * size, 13 * size, "#fff49955");
          this.comb(x, y, 11 * size, "#ae4819");
          this.comb(x, y - 1, 9.3 * size, "#ffcf28");
          this.comb(x, y - 1, 6.8 * size, "#fb920d");
          this.oval(x - 2, y - 3, 3, 2, "#fffdd0", -0.57);
        }
    }
    for (const g of run.gates) {
      if (!g.light || g.passed) continue;
      const gx = px + (g.x - run.x) * sx;
      if (gx < w + 60)
        this.firefly(
          gx,
          (center(g, run.time) + g.light) * sy,
          size,
          time + g.index,
        );
    }
    const py = run.y * sy + (!run.active ? Math.sin(time * 3) * 7 : 0);
    for (let j = this.trail.length - 1; j > 0; j--) {
      if (this.trail[j])
        this.oval(
          px - 22 * size - j * 4 * size,
          this.trail[j] * sy,
          Math.max(0.6, (19 - j) * (run.power ? 0.83 : 0.32)) * size,
          Math.max(0.6, (19 - j) * (run.power ? 0.83 : 0.32)) * size,
          run.power ? "#fff799cc" : "#fff4aa83",
        );
    }
    for (const a of this.motes)
      if (a.life > 0)
        this.oval(
          px + a.x * size,
          a.y * sy,
          8 * a.life,
          12 * a.life,
          a.color,
          a.x * 0.02,
        );
    c.globalAlpha = run.cool && time % 0.18 > 0.12 ? 0.63 : 1;
    if (run.shield || run.power) {
      const color = run.power ? "#fff798" : "#90faff";
      c.beginPath();
      c.arc(px, py - 5 * size, 46 * size, 0, tau);
      c.fillStyle = run.power ? "#ffba2240" : "#2bdcff45";
      c.fill();
      c.strokeStyle = run.power ? "#cc6e1e" : "#2172b7";
      c.lineWidth = 6 * size;
      c.stroke();
      c.strokeStyle = color;
      c.lineWidth = 3 * size;
      c.stroke();
      for (let k = 0; k < 5; k++) {
        const a = time * 2 + (k * tau) / 5;
        this.comb(
          px + size * 46 * Math.cos(a),
          py + size * (46 * Math.sin(a) - 5),
          6 * size,
          color,
        );
      }
    }
    for (let i = 0; i < run.lights % lanterns.chain; i++) {
      const x = px - (52 + 24 * i) * size,
        y =
          (this.trail[10 + i * 8] || run.y) * sy +
          Math.sin(time * 5 + i * 3) * 12 * size;
      this.oval(x, y, 11 * size, 11 * size, "#70ffcf59");
      this.oval(x, y, 5 * size, 5 * size, "#adffe2");
      this.oval(x, y, 3 * size, 3 * size, "#fffeda");
    }
    this.bee(px, py, time, size, run, skin);
    c.restore();
  }
}
