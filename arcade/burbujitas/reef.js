// Paint a static, layered watercolour reef on resize only.
export function paint(canvas, w, h, simple) {
  const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(4800000 / (w * h)));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const c = canvas.getContext("2d", { alpha: false });
  c.scale(dpr, dpr);
  const u = Math.min(w, h);
  let seed = 781;
  function rnd() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function path(d, colour) {
    c.fillStyle = colour;
    c.fill(new Path2D(d));
  }
  function oval(x, y, rx, ry, col, angle = 0) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    c.fill();
  }
  function grad(g, cols) {
    cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v));
    return g;
  }
  const linear = (a, b, ...cols) =>
    grad(c.createLinearGradient(0, a, 0, b), cols);
  function place(x, y, k, angle, draw, flip = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(k * flip, k);
    draw();
    c.restore();
  }
  c.fillStyle = linear(
    0,
    h,
    "#53dcdd",
    "#2bbad4",
    "#188cc4",
    "#1563a6",
    "#17428d",
  );
  c.fillRect(0, 0, w, h);
  if (simple) return;
  const sx = w * 0.39;
  c.fillStyle = grad(c.createRadialGradient(sx, -0.2 * h, 0, sx, 0, 0.89 * h), [
    "#fffccdba",
    "#93ffff2a",
    "#7fffff00",
  ]);
  c.fillRect(0, 0, w, h);
  // Soft-edged shafts of refracted sunlight.
  for (const [x, spread, skew] of [
    [0.1, 0.07, -0.31],
    [0.29, 0.09, -0.24],
    [0.43, 0.18, -0.15],
    [0.51, 0.04, -0.04],
    [0.57, 0.06, 0.02],
    [0.74, 0.23, 0.21],
    [0.92, 0.1, 0.27],
  ]) {
    c.save();
    c.translate(x * w, 0);
    c.transform(1, 0, skew, 1, 0, 0);
    const a = spread * w;
    c.fillStyle = grad(c.createLinearGradient(-a / 2, 0, a / 2, 0), [
      "#aefffb00",
      "#d4fff726",
      "#d9fff415",
      "#aefffb00",
    ]);
    c.fillRect(-a / 2, 0, a, h);
    c.restore();
  }
  c.fillStyle = linear(
    0.03 * h,
    0.81 * h,
    "#1866ae00",
    "#176fb012",
    "#15469284",
  );
  c.fillRect(0, 0, w, h);
  function wave(y, amp, colour, count, phase) {
    c.beginPath();
    c.moveTo(0, h);
    for (let i = 0; i <= 180; i++) {
      const t = i / 180;
      c.lineTo(
        w * t,
        y +
          amp *
            (Math.sin(count * t + phase) +
              0.45 * Math.sin(count * 2.1 * t - phase)),
      );
    }
    c.lineTo(w, h);
    c.closePath();
    c.fillStyle = colour;
    c.fill();
  }
  c.save();
  c.translate(0, h);
  c.scale(1, -1);
  wave(h * 0.964, h * 0.011, "#ffffff39", 11, 3);
  wave(h * 0.985, h * 0.008, "#fffde06b", 16, 0);
  c.restore();
  for (let j = 0; j < 26; j++)
    oval(
      rnd() * w,
      rnd() * h * 0.047,
      rnd() * u * 0.05 + 2,
      rnd() * u * 0.0035 + 0.6,
      "#ffffff4a",
      rnd() * 0.12 - 0.06,
    );
  for (let j = 0; j < 118; j++) {
    const r = (0.001 + rnd() ** 4 * 0.008) * u,
      x = w * rnd(),
      y = h * rnd();
    oval(x, y, r, r, r > 0.004 * u ? "#bcfffd1a" : "#defff94b");
  }
  function leaf(length, bend, a, b) {
    const l = length;
    c.save();
    c.rotate(bend);
    c.scale(l / 100, l / 100);
    path(
      "M0 0C-5-40 -31-45 -10-92 Q-4-105 2-92 C25-56 2-30 0 0",
      linear(-100, 0, a, b),
    );
    path("M0 0 Q-9-60 -6-86 Q-4-54 0 0", "#edffda45");
    c.restore();
  }
  function plant(x, y, k, shade, base, flip = 1) {
    place(
      x,
      y,
      k,
      0,
      () => {
        for (let i = 0; i < 7; i++)
          leaf(48 + rnd() * 52, (i - 2.6) * 0.31, i % 2 ? shade : base, base);
      },
      flip,
    );
  }
  function coral(x, y, k, flip) {
    place(
      x,
      y,
      k,
      0,
      () => {
        c.lineJoin = c.lineCap = "round";
        for (const [s, col, shift] of [
          [13, "#c1446e", 3],
          [11, linear(-80, 0, "#ffb081", "#fa5c83", "#be3474"), 0],
          [2, "#fff4be68", -2],
        ]) {
          c.save();
          c.translate(shift, shift);
          c.lineWidth = s;
          c.strokeStyle = col;
          c.stroke(
            new Path2D(
              "M0 0Q6-41 -4-57L-4-76 M1-30 Q27-28 27-51L27-64 M26-46Q45-43 43-66 M0-18 Q-31-22-28-51 M-26-35 Q-41-31-43-47 M-2-52 Q13-54 11-70",
            ),
          );
          c.restore();
        }
      },
      flip,
    );
  }
  wave(0.84 * h, 0.046 * h, "#1764a566", 8.2, 4.2);
  for (const flip of [1, -1]) {
    const edge = flip === 1 ? 0 : w;
    plant(
      edge + flip * 0.03 * u,
      h * 0.88,
      u * 0.0042,
      "#1079ab",
      "#155097",
      flip,
    );
    plant(
      edge + flip * 0.16 * u,
      h * 0.94,
      u * 0.0029,
      "#1679a9",
      "#0a5193",
      flip,
    );
  }
  wave(h * 0.9, h * 0.032, "#1343899e", 10, 4);
  for (const flip of [1, -1]) {
    const edge = flip === 1 ? 0 : w;
    const X = (t) => edge + flip * t * u;
    plant(
      X(0.05),
      h * 0.96,
      u * (flip === 1 ? 0.0033 : 0.0028),
      "#35d6b3",
      "#087d96",
      flip,
    );
    plant(X(0.16), h * 0.987, u * 0.0021, "#2cbbac", "#086190", flip);
    coral(
      X(flip === 1 ? 0.145 : 0.101),
      h * 0.974,
      u * (flip === 1 ? 0.00155 : 0.0018),
      flip,
    );
    plant(X(0.009), h * 0.985, u * 0.00183, "#3adfbd", "#075895", flip);
    oval(X(0.23), h * 0.968, 0.09 * u, 0.055 * u, "#233d83");
    oval(X(0.22), h * 0.953, 0.068 * u, 0.041 * u, "#4665ab");
  }
  wave(
    h * 0.958,
    0.014 * h,
    linear(h * 0.93, h, "#ffefaf", "#fad89d", "#eda074"),
    9,
    4,
  );
  wave(h * 0.997, 0.013 * h, "#ffe8a5ba", 12, 3);
  for (let j = 0; j < 65; j++) {
    const r = u * (0.001 + rnd() * 0.003);
    oval(
      rnd() * w,
      h * (0.968 + 0.034 * rnd()),
      r * 1.4,
      r,
      j % 3 ? "#c674584e" : "#fff7d1",
    );
  }
  for (const flip of [1, -1]) {
    const edge = flip === 1 ? 0 : w;
    plant(
      edge + flip * 0.018 * u,
      h * 1.02,
      u * 0.00162,
      "#04858b",
      "#07345e",
      flip,
    );
    plant(
      edge + flip * 0.115 * u,
      h * 1.035,
      u * 0.00124,
      "#85eb97",
      "#088382",
      flip,
    );
  }
  // A starfish and shell nestle in the sand.
  place(0.32 * w, h * 0.949, u * 0.0007, -0.27, () => {
    oval(0, 14, 44, 12, "#a36b5270");
    for (let j = 0; j < 5; j++) {
      c.rotate(Math.PI * 0.4);
      path(
        "M-19 -7Q-6 -51 1-49Q9 -49 19 -7L0 16",
        linear(-50, 0, "#ffb53e", "#ff784a"),
      );
      for (let i = 0; i < 3; i++)
        oval(0, -16 - i * 9, 3 - i * 0.5, 3 - i * 0.5, "#ffe393");
    }
    oval(0, 0, 17, 17, "#ff794b");
  });
  place(0.71 * w, h * 0.977, u * 0.00066, 0.23, () => {
    oval(0, 1, 39, 8, "#ac6e4d55");
    for (let i = -3; i <= 3; i++)
      oval(
        20 * Math.sin(i * 0.35),
        -20 * Math.cos(i * 0.35),
        11,
        25,
        i % 2 ? "#ffae96" : "#ffded2",
        i * 0.35,
      );
    oval(0, 0, 11, 5, "#fff3cb");
  });
}
