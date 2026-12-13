import type { Copy } from "../kit/core";
const jade = "#007664",
  red = "#bf3039",
  navy = "#193e69",
  gold = "#df842f";
const circle = (x: number, y: number, r: number, c: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const path = (d: string, c: string) => `<path d="${d}" fill="${c}"/>`;
const stroke = (d: string, c: string, w = 3) =>
  `<path d="${d}" stroke="${c}" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="${w}"/>`;
const radial = (n: number, art: string) =>
  Array.from(
    { length: n },
    (_, i) => `<g transform="rotate(${(360 * i) / n} 24 24)">${art}</g>`,
  ).join("");
const dot = (x: number, y: number, r: number, c: string) =>
  circle(x, y, r, c) +
  circle(x, y, r * 0.58, "#fffbee") +
  circle(x, y, r * 0.28, c);
const cherry =
  radial(5, path("M24 25Q6 7 22 3L24 7 27 3Q41 6 24 25", red)) +
  circle(24, 24, 6, "#fffbee") +
  circle(24, 24, 4, gold);
const lotus =
  radial(8, path("M24 24Q12 15 24 2Q36 15 24 24", jade)) +
  circle(24, 24, 9, "#ffefc4") +
  circle(24, 24, 5, red);
const bamboo = (x: number, y: number, h: number, c: string) =>
  `<rect x="${x - 3}" y="${y - h / 2}" width="6" height="${h}" rx="2" fill="${c}"/>` +
  [-1, 0, 1]
    .map((i) => stroke(`M${x - 4} ${y + i * (h / 2 - 2)}h8`, c, 3))
    .join("");
const faces: [string, string, string][] = [
  ["Bloom", "Flor", cherry],
  ["Lotus", "Loto", lotus],
  [
    "Sunrise",
    "Sol",
    circle(24, 20, 12, red) + stroke("M5 34H43M12 40H36", navy, 4),
  ],
  [
    "Peaks",
    "Cumbres",
    circle(35, 10, 6, red) +
      path("M1 39L17 9 33 39Z", navy) +
      path("M19 39L33 19 47 39Z", jade) +
      path("M12 23L17 14 22 23 17 21Z", "#fffbee"),
  ],
  [
    "Lantern",
    "Farol",
    stroke("M16 6H32M16 36H32M24 36V44", navy, 4) +
      `<ellipse cx="24" cy="21" rx="17" ry="13" fill="${red}"/>` +
      stroke("M21 11Q14 22 21 31M27 11Q34 22 27 31", gold, 2.5),
  ],
  [
    "Moon",
    "Luna",
    path("M32 3A21 21 0 1 0 43 32A18 18 0 0 1 32 3", navy) +
      path("M34 8L36 15 43 17 36 20 34 27 31 20 24 17 31 15Z", gold),
  ],
  [
    "Bird",
    "Ave",
    path("M3 15L22 22 16 3 33 18 43 14 39 28 21 38 4 43 14 31Z", navy) +
      path("M5 15L28 26 14 31Z", jade) +
      circle(38, 20, 2, "white") +
      path("M43 14L48 20 42 20Z", red),
  ],
  [
    "Wave",
    "Ola",
    path(
      "M2 38C12 36 4 3 30 6Q43 8 44 22Q31 10 23 22C38 15 31 43 46 32L43 40H3Z",
      navy,
    ) + stroke("M9 38Q19 18 25 32T43 39", jade, 4),
  ],
  [
    "Koi",
    "Carpa",
    path("M3 24Q14 3 34 21L45 11 42 24 45 37 34 27Q14 45 3 24Z", red) +
      circle(12, 22, 3, "white") +
      circle(12, 22, 1.6, navy) +
      stroke("M19 17Q28 25 19 31", "#fffbee", 3),
  ],
  [
    "Fan",
    "Abanico",
    path("M2 19Q24 -5 46 19L30 36Q24 32 18 36Z", red) +
      stroke("M16 14L26 43M32 14L22 43M24 11V33", gold, 2.5),
  ],
  [
    "Temple",
    "Templo",
    path(
      "M24 1L31 10 40 14H8L17 10ZM15 16H33L37 21 44 24H4L11 21ZM11 27H37L38 31 46 35H2L9 31Z",
      red,
    ) + path("M11 37H37V43H11Z", navy),
  ],
  [
    "Leaf",
    "Hoja",
    path("M8 38Q-1 14 42 4Q46 44 8 38", jade) +
      stroke("M6 43L34 15", navy, 3) +
      stroke("M19 29V22M22 26H30", "#fffbee", 2),
  ],
];
const sets = [
  [[24, 24]],
  [
    [24, 13],
    [24, 35],
  ],
  [
    [11, 11],
    [24, 24],
    [37, 37],
  ],
  [
    [13, 13],
    [35, 13],
    [13, 35],
    [35, 35],
  ],
  [
    [11, 11],
    [37, 11],
    [11, 37],
    [37, 37],
    [24, 24],
  ],
  [
    [15, 9],
    [33, 9],
    [15, 24],
    [33, 24],
    [15, 39],
    [33, 39],
  ],
];
for (const [i, ps] of sets.entries()) {
  const color = [red, jade, navy][i % 3];
  const radius = [17, 10, 8, 9, 8, 7][i];
  faces.push([
    "Circles " + (i + 1),
    "Círculos " + (i + 1),
    ps
      .map(([x, y], j) => dot(x, y, radius, j === i && i > 0 ? red : color))
      .join(""),
  ]);
}
for (const [i, n] of [1, 2, 3, 4, 5, 6].entries()) {
  const rows = n <= 3 ? 1 : 2;
  const count = Math.ceil(n / rows);
  let poles = "";
  for (let k = 0; k < n; k++) {
    const row = Math.floor(k / count),
      items = Math.min(n - row * count, count);
    poles += bamboo(
      24 + ((k % count) - (items - 1) / 2) * 14,
      rows === 1 ? 24 : 13 + row * 22,
      rows === 1 ? 34 : 17,
      k === 0 ? navy : jade,
    );
  }
  faces.push(["Bamboo " + n, "Bambú " + n, poles]);
}
export const icons = faces.map(([en, es, art]) => ({
  name: (t: Copy) => t(en, es),
  art: `<svg aria-hidden="true" viewBox="0 0 48 48">${art}</svg>`,
}));
const ridge = (y: number, a: number, color: string, phase: number) => {
  const points = Array.from({ length: 151 }, (_, x) => {
    const wave =
      Math.sin(x * 0.14 + phase) * 0.65 +
      Math.cos(x * 0.23 + phase) * 0.3 +
      Math.sin(x * 0.51 + phase) * 0.11 +
      Math.sin(x * 3.5) * 0.035;
    return x * 8 + " " + Math.round(y + wave * a);
  });
  return path("M0 700L" + points.join(" ") + "L1200 700Z", color);
};
function pine(x: number, y: number, s: number) {
  return `<g transform="translate(${x} ${y}) scale(${s})">${path("M-3 0L-2 -30 -1 -80 2 -60 4 0Z M0 -130L-16 -93 -7 -96 -28 -70 -12 -73 -38 -43 -11 -52 -45 -23 0 -31 42 -22 14 -46 34 -42 9 -76 22 -70 7 -97 17 -94Z", "currentColor")}</g>`;
}
export const landscape = `<div class="mj-sun"></div><svg aria-hidden="true" class="mj-birds" viewBox="0 0 172 80">${stroke("M80 63q14 -3 20 8q8 -12 24 -12M7 12q18 -1 26 11q8 -14 25 -18M128 22q9 -3 13 5q6 -9 15 -9", "var(--earth)")}</svg><svg class="mj-land" aria-hidden="true" viewBox="0 0 1200 700" preserveAspectRatio="none">

 <g opacity=".45">${ridge(300, 128, "var(--mist)", 0)}</g>
 <g opacity=".55">${ridge(410, 150, "var(--pine)", 3)}</g>
 <g opacity=".85">${ridge(540, 102, "var(--pine)", 2)}</g>
 <g color="var(--earth)">${[0, 1, 2, 3].map((i) => pine(i * 56, 657, 1.4 + 0.8 * Math.cos(i))).join("")}${pine(1092, 642, 1.4)}${pine(1160, 646, 2.6)}${ridge(627, 37, "var(--earth)", 5)}</g>
 </svg>`;
