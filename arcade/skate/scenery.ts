import { Pen, ink, cream } from "./pen";
import { Ride } from "./sim";
export const themes = [
  ["#9359b9", "#ff8762", "#ffd470", "#cd5882", "#823a76", "#43275e", "#755682"],
  ["#2465a6", "#69c3de", "#ffe2a2", "#8292b7", "#54527e", "#2f3658", "#777695"],
  ["#348ce2", "#5cdde6", "#fff59e", "#479ac2", "#0d728a", "#09445a", "#a06d76"],
  ["#14133d", "#4c3d96", "#fc608e", "#6a498f", "#402e76", "#282054", "#583c85"],
];
export function scenery(
  p: Pen,
  g: Ride,
  w: number,
  h: number,
  s: number,
  base: number,
) {
  const c = p.c,
    k = g.route,
    color = themes[k],
    t = g.time;
  const sky = c.createLinearGradient(0, 0, 0, base);
  sky.addColorStop(0, color[0]);
  sky.addColorStop(0.66, color[1]);
  sky.addColorStop(1, color[2]);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  const sunX = w * 0.67,
    sunY = base - Math.min(base * 0.54, 3.24 * s);
  p.dot(k === 3 ? "#91f9ed" : cream, sunX, sunY, s * 1.2);
  if (k !== 3)
    for (let i = 0; i < 5; i++)
      p.rect(
        color[1],
        sunX - 1.22 * s,
        sunY + i * s * 0.25,
        s * 2.44,
        s * (0.026 + i * 0.018),
      );
  if (k !== 3)
    for (let i = 0; i < 7; i++) {
      const x = (((i * 0.084 + t * 0.026 + 0.46) % 1.2) - 0.1) * w,
        y = (0.33 + 0.083 * Math.sin(i * 2.5)) * base;
      const wing = s * (0.035 + 0.04 * Math.cos(t * 6 + i));
      p.stroke(
        "#522c595e",
        0.024 * s,
        x - 0.127 * s,
        y - wing,
        x,
        y,
        x + 0.127 * s,
        y - wing,
      );
    }
  if (k === 3)
    for (let i = 0; i < 55; i++)
      p.dot(
        cream,
        w * (0.5 + 0.49 * Math.sin(i * 93)),
        base * (0.4 + 0.35 * Math.cos(i * 43)),
        Math.abs(Math.sin(i + t * 0.8)) * 1.38,
      );
  for (let j = 0; j < 9; j++) {
    const x = (((j * 5.32 - g.x * 0.065 - t * 0.14 + 99) % 38) - 3) * s,
      y = base - (2 + Math.abs(Math.cos(j * 9.12)) * 6) * s;
    p.poly(
      "#ffffff48",
      x,
      y,
      x + s * 0.52,
      y - 3,
      x + 1.27 * s,
      y - 0.14 * s,
      x + s * 2.3,
      y - 0.11 * s,
      x + 3 * s,
      y,
    );
  }
  function tile(
    step: number,
    f: number,
    draw: (x: number, index: number) => void,
  ) {
    const offset = g.x * f,
      n = Math.floor(offset / step);
    for (let i = n - 1; i < n + 2 + w / (step * s); i++)
      draw((i * step - offset) * s, i);
  }
  tile(2, 0.14, (x, i) => {
    const b = base - (2.3 + 1.58 * Math.sin(i * 47)) * s;
    if (k === 2 || k === 0)
      p.poly(color[3], x, base, x + s, b * 0.73 + base * 0.27, x + s * 4, base);
    else {
      p.rect(color[3], x, b, 2.21 * s, base - b);
      p.rect(color[3], x + s * 0.36, b - s * 0.27, s, 0.27 * s);
      p.rect(color[3], x + s * 0.58, b - s, 0.04 * s, s);
      for (let j = 0; j < 4; j++)
        p.rect("#ffffff2b", x + s * 0.29, b + j * 0.34 * s, s * 1.41, 0.11 * s);
    }
  });
  if (k === 2) {
    p.rect("#168ea6", 0, base - s * 1.61, w, s * 1.61);
    tile(2, 0.21, (x, i) => {
      const y = base - s * 1.52 + Math.cos(i + t) * s * 0.14;
      p.poly("#fff7e3", x, y, x + s * 0.73, y, x + s * 0.71, y - s * 0.92);
      p.poly(
        "#ff5272",
        x + s * 0.78,
        y,
        x + s * 1.21,
        y,
        x + s * 0.78,
        y - s * 0.74,
      );
      p.stroke(cream, s * 0.045, x, y + 0.09 * s, x + s * 1.14, y + 0.09 * s);
    });
  }
  tile(4.5, 0.38, (x, i) => {
    if (k === 0 || k === 2) {
      const y = base - (2.89 + 0.86 * Math.cos(i * 618)) * s;
      p.stroke(
        color[5],
        s * 0.124,
        x,
        base,
        x + s * 0.13,
        y + s,
        x + s * 0.44,
        y,
      );
      for (let j = 0; j < 8; j++) {
        const v = (j % 2 ? 1 : -1) * s,
          a = x + 0.44 * s;
        c.beginPath();
        c.moveTo(a, y);
        c.quadraticCurveTo(
          a + v * 0.57,
          y - s * 0.98 + j * s * 0.173,
          a + v * (1.3 - (j % 3) * 0.29),
          y + s * (j * 0.17 - 0.45),
        );
        c.quadraticCurveTo(a + v * 0.6, y - s * 0.48 + j * s * 0.18, a, y);
        c.fillStyle = color[5];
        c.fill();
      }
      if (k === 0) {
        p.dot(color[4], x, base - 0.58 * s, 1.3 * s, 0.58 * s);
        p.dot(color[5], x + s, base - 0.46 * s, 1.04 * s, 0.64 * s);
      }
    } else {
      const top = base - (1.9 + 0.88 * Math.sin(i * 791)) * s;
      p.rect(color[4], x, top, 3.85 * s, base - top);
      p.rect(color[5], x, top, s * 1.13, base - top);
      for (let j = 0; j < 8; j++)
        for (let l = 0; l < 3; l++)
          p.rect(
            (j + l + i) % 3 === 0 ? "#ffdd80" : color[5],
            x + (1.26 + j * 0.31) * s,
            top + (0.16 + l * 0.38) * s,
            0.19 * s,
            0.23 * s,
          );
      if (i % 3 === 0) {
        p.rect(color[5], x + s, top - s * 1.34, s * 1.2, s * 1.34);
        p.poly(
          color[5],
          x + s * 0.84,
          top - s * 1.3,
          x + s * 1.61,
          top - s * 1.7,
          x + s * 2.34,
          top - s * 1.3,
        );
      }
    }
  });
  const rim = base - 0.39 * s;
  if (k === 1)
    tile(5, 0.65, (x) => {
      p.rect("#ffe6ae", x, rim - s, 4.97 * s, s);
      p.rect("#f15951", x, rim - 0.29 * s, 4.97 * s, 0.14 * s);
      for (let j = 0; j < 7; j++)
        p.rect(
          ink,
          x + (0.12 + j * 0.68) * s,
          rim - 0.86 * s,
          0.52 * s,
          0.4 * s,
        );
    });
  if (k === 0)
    tile(8, 0.68, (x) => {
      c.beginPath();
      c.moveTo(x, rim - s);
      c.bezierCurveTo(
        x + s * 1.28,
        rim - s,
        x + s * 0.4,
        rim + 2 * s,
        x + s * 4,
        rim,
      );
      c.lineTo(x, rim + 0.12 * s);
      c.fillStyle = "#ffae81";
      c.fill();
      c.strokeStyle = color[5];
      c.lineWidth = 0.081 * s;
      c.stroke();
    });
  p.rect(color[5], 0, rim, w, 0.05 * s);
  tile(1.22, 0.77, (x) => p.rect(color[5], x, rim, 0.072 * s, s));
  tile(13, 0.82, (x, i) => {
    const y = rim - s * 0.87;
    p.rect(color[5], x, y, 0.081 * s, s);
    p.rect(ink, x - 0.62 * s, y - 0.53 * s, s * 1.37, 0.63 * s);
    for (let j = -1; j <= 1; j++) {
      const a = x + j * 0.36 * s;
      p.stroke(
        i % 2 ? "#77f6ed" : "#ff984b",
        0.09 * s,
        a - 0.11 * s,
        y - 0.41 * s,
        a + 0.06 * s,
        y - 0.24 * s,
        a - 0.11 * s,
        y - 0.09 * s,
      );
    }
  });
  p.rect(k === 2 ? "#f1ae6c" : color[6], 0, base - 0.12 * s, w, h);
  p.rect(cream, 0, base - 0.095 * s, w, 0.075 * s);
  p.rect(color[5], 0, base + 0.062 * s, w, 0.13 * s);
  tile(k === 2 ? 0.86 : 2, 1, (x) =>
    p.stroke(
      "#23133852",
      0.03 * s,
      x,
      base + 0.2 * s,
      x - s * 0.56,
      base + s * 0.69,
    ),
  );
  p.rect(ink, 0, base + 0.68 * s, w, h);
  p.rect(color[4], 0, base + 0.81 * s, w, h);
  tile(3, 1, (x, i) => {
    p.rect(color[5], x, base + 0.86 * s, 2.92 * s, h);
    p.poly(
      "#ffffff12",
      x,
      base + 0.86 * s,
      x + s,
      base + 0.86 * s,
      x - 2 * s,
      h,
      x - 3 * s,
      h,
    );
    p.rect(
      i % 2 === 0 ? color[2] : color[1],
      x,
      base + 0.87 * s,
      0.91 * s,
      s * 0.066,
    );
  });
}
