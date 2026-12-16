import { random, range } from "../table";
import { shapes } from "./puzzle";
const ink = "#242039",
  ivory = "#fff3d1";
const svg = (body: string) =>
  `<svg viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
const path = (d: string, c: string) => `<path d="${d}" fill="${c}"/>`;
const dot = (x: number, y: number, r: number, c: string, ry = r) =>
  `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${c}"/>`;
const mirror = (s: string) =>
  s + `<g transform="translate(100 0) scale(-1 1)">${s}</g>`;
const paw =
  path(
    "M33 61Q49 27 67 61Q72 75 56 71Q50 69 44 71Q28 75 33 61",
    "currentColor",
  ) +
  mirror(
    dot(30, 45, 5, "currentColor", 7) + dot(43, 36, 5.4, "currentColor", 7.6),
  );
export const back = svg(
  `<g fill="none" stroke="currentColor"><path d="M50 9Q73 26 89 50Q73 74 50 91Q27 74 11 50Q27 26 50 9Z" stroke-width="1.3"/><circle cx="50" cy="50" r="30" stroke-dasharray="1 4"/></g>` +
    paw +
    mirror(
      path(
        "M10 10Q25 9 24 23Q11 25 10 10M10 90Q25 91 24 77Q11 75 10 90",
        "currentColor",
      ),
    ),
);
export const names = [
  ["Fox", "Zorro"],
  ["Rabbit", "Conejo"],
  ["Bear", "Oso"],
  ["Owl", "Búho"],
  ["Raccoon", "Mapache"],
  ["Deer", "Ciervo"],
  ["Frog", "Rana"],
  ["Cat", "Gato"],
  ["Hedgehog", "Erizo"],
  ["Panda", "Panda"],
  ["Butterfly", "Mariposa"],
  ["Bat", "Murciélago"],
];
const colors = [
  "#ef692e",
  "#f9e4db",
  "#ae623e",
  "#aa6be2",
  "#9394ba",
  "#e4914d",
  "#83c841",
  "#f0b137",
  "#9f5544",
  "#fffaf1",
  "#f87993",
  "#7061ac",
];
function portrait(k: number, shade: boolean) {
  const fur = colors[k],
    ear = "#fb9b91";
  let head = dot(50, 56, 35, fur, 32),
    outer = "",
    detail = "",
    nose = true;
  switch (k) {
    case 0:
      outer = path("M18 49L12 9Q30 12 42 30M18 48L6 57L39 85Z", fur);
      detail = path(
        "M20 36L17 17L32 31M11 58Q35 56 50 75V87Q30 84 11 58",
        ivory,
      );
      break;
    case 1:
      outer = path("M24 45C-3 -3 31 -18 42 35Z", fur);
      detail = path("M27 34Q7 -11 36 30", ear);
      head = dot(50, 60, 35, ivory, 30);
      break;
    case 2:
      outer = dot(24, 26, 17, fur);
      detail = dot(24, 26, 10, "#693a3c");
      break;
    case 3:
      outer = path("M16 54L9 14L46 29L50 83Z", fur);
      detail =
        dot(33, 53, 19, ivory) +
        dot(33, 53, 13, "#f8bb3e") +
        path("M42 65L50 76V62", "#f69730");
      nose = false;
      break;
    case 4:
      outer = path("M15 43Q9 3 37 27M19 43L3 51L10 56L3 63L28 78Z", fur);
      detail =
        path("M12 49Q29 35 50 57Q25 87 12 49", ink) +
        path("M15 45Q31 28 42 46", ivory);
      break;
    case 5:
      outer =
        path("M35 42L17 17V5H23V15L31 21V8H37V26L44 35Z", "#834239") +
        path("M31 49Q5 49 4 27Q27 27 31 49", fur);
      detail = dot(42, 38, 3, ivory) + dot(33, 34, 2, ivory);
      head = dot(50, 58, 29, fur, 33);
      break;
    case 6:
      head = dot(50, 62, 41, fur, 25);
      outer = dot(31, 39, 20, fur);
      detail =
        dot(31, 42, 14, ivory) + dot(31, 42, 8, ink) + dot(29, 39, 3, "white");
      nose = false;
      break;
    case 7:
      outer = path("M15 52Q14 28 22 13L46 29", fur);
      detail = path(
        "M39 25L43 40L47 24M19 55L2 53V55L19 58M19 61L3 65L4 67L22 64",
        "#a95130",
      );
      break;
    case 8:
      outer = path(
        "M50 7L41 17L29 10L27 24L12 21L15 35L4 39L10 51L3 58L17 69L16 79L50 84Z",
        fur,
      );
      detail = dot(35, 60, 22, "#ffcf96", 24);
      break;
    case 9:
      outer = dot(16, 39, 13, ink);
      detail = dot(33, 56, 13, ink, 15);
      head = dot(50, 57, 39, fur, 31);
      break;
    case 10:
      outer =
        path("M49 42C-20 -29 4 44 16 53C-2 75 30 104 48 70Z", ink) +
        path("M49 45Q40 20 29 17L30 14Q42 13 52 45", ink);
      detail =
        dot(22, 39, 10, "#ffae36", 12) +
        dot(26, 67, 9, fur) +
        dot(19, 35, 4, ivory);
      head = dot(50, 53, 23, fur);
      nose = false;
      break;
    case 11:
      outer = path(
        "M24 60L8 7Q41 9 43 37M22 50Q7 44 2 55Q17 57 16 73Q26 66 36 83Z",
        fur,
      );
      detail =
        path("M25 36L16 15L35 30", ear) + path("M40 70L43 80L46 70", ivory);
      nose = false;
      break;
  }
  const base = mirror(outer) + head;
  if (shade)
    return svg(`<g fill="${ink}">${base.replace(/ fill="[^"]+"/g, "")}</g>`);
  const eye = k === 10 ? 40 : 34;
  const eyes =
    k === 6
      ? ""
      : mirror(
          dot(eye, 53, 7, ink, 8.5) +
            dot(eye - 2, 50, 2.7, "white") +
            dot(eye + 2, 57, 1.4, "#96e8ff"),
        );
  return svg(
    base +
      mirror(detail) +
      eyes +
      mirror(dot(eye - 5, 64, 5, "#f48186", 2.6)) +
      (nose
        ? dot(50, 70, 14, ivory, 11) +
          path("M43 65Q50 61 57 65Q50 80 43 65", ink)
        : `<path d="M44 65Q50 72 56 65" stroke="${ink}" fill="none" stroke-width="3" stroke-linecap="round"/>`),
  );
}
const faces = names.map((_, i) => [portrait(i, false), portrait(i, true)]);
export function face(animal: number, shade: boolean, classic: boolean) {
  return classic
    ? svg(
        `<text x="50" y="73" font-family="sans-serif" text-anchor="middle" font-size="68" fill="${colors[(animal * 5) % colors.length]}" stroke="${ink}" stroke-width="2">${shapes[animal]}</text>`,
      )
    : faces[animal][+shade];
}
const palettes = [
  ["#132854", "#287e98", "#ffe59c", "#164555", "#102440"],
  ["#102448", "#3478cc", "#a4f9fb", "#1d406c", "#101c40"],
  ["#301f58", "#91599d", "#ffbf9f", "#552c70", "#241e52"],
  ["#09253c", "#1d938a", "#ffd484", "#105062", "#0c2443"],
  ["#391c51", "#b04d78", "#ffae61", "#662843", "#211941"],
  ["#19144c", "#397fc3", "#6fffd7", "#423c8b", "#191a4a"],
];
export function forest(el: HTMLElement, zone: number) {
  const [sky, light, sun, hill, dark] = palettes[zone];
  const rnd = random(zone + 39);
  const trees = (y: number, h: number, color: string) =>
    range(34)
      .map((i) => {
        const x = i * 49 - 40,
          z = h * (0.34 + rnd() * 0.79),
          at = y + 65 * Math.sin(x / 147);
        return `<path transform="translate(${x} ${at}) scale(${z / 100})" d="M0 -100L-19 -55L-10 -59L-27 -24L-15 -29L-35 5L-4 0V30H4V0L35 5L15 -29L27 -24L10 -59L19 -55Z" fill="${color}"/>`;
      })
      .join("") +
    path(
      `M0 ${y}` +
        range(32)
          .map(
            (i) =>
              `L${(i + 1) * 50} ${y + 65 * Math.sin(((i + 1) * 50) / 147)}`,
          )
          .join("") +
        "V900H0Z",
      color,
    );
  el.innerHTML = `<svg viewBox="0 0 1440 810" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="pmSky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".54" stop-color="${light}"/><stop offset=".81" stop-color="${sun}"/></linearGradient><radialGradient id="pmGlow"><stop stop-color="${sun}" stop-opacity=".8"/><stop offset="1" stop-color="${sun}" stop-opacity="0"/></radialGradient></defs>
 <path d="M0 0H1440V810H0Z" fill="url(#pmSky)"/>
 ${range(95)
   .map(() => dot(rnd() * 1440, rnd() * 440, 0.45 + rnd() * 1.35, "#fffadc"))
   .join("")}
 ${dot(281, 196, 229, "url(#pmGlow)")}${dot(281, 196, 77, sun)}${dot(265, 172, 10, "#fff6cc88")}${dot(307, 215, 18, "#fff6cc66")}
 <g opacity=".45">${path("M0 410L155 305L264 420L471 253L829 431L1100 217L1300 380L1440 327V700H0Z", hill)}</g>
 ${trees(548, 193, hill)}${trees(702, 346, dark)}
 <g class="pm-flies">${range(47)
   .map(() => {
     const x = rnd() * 1440,
       y = 420 + rnd() * 390;
     return dot(x, y, 13, "url(#pmGlow)") + dot(x, y, 2.3, "#fffda2");
   })
   .join("")}</g></svg>`;
}
