import { random, range } from "../table";
// Each chapter keeps its own twilight palette and stable skyline.
const palettes = [
  ["#121348", "#4b368d", "#f89a80", "#ffcc76"],
  ["#151348", "#913d85", "#ffbc74", "#ffef97"],
  ["#0a0c2f", "#332275", "#dc598f", "#faa86d"],
  ["#110f44", "#174984", "#59dece", "#73f5e1"],
  ["#180a39", "#542270", "#ff78ae", "#efe188"],
  ["#0c113e", "#156391", "#75edb2", "#ffb078"],
];
export function sky(el: HTMLElement, zone: number) {
  const rnd = random(zone + 242);
  const [dark, mid, light, gold] = palettes[zone];
  const stars = range(176)
    .map((i) => {
      const x = rnd() * 1440,
        y = rnd() * 650,
        r = 0.6 + rnd() * 2;
      return i % 11
        ? `<circle cx="${x}" cy="${y}" r="${r}" opacity="${rnd() * 0.7 + 0.2}"/>`
        : `<use href="#ms-star" transform="translate(${x} ${y}) scale(${r * 0.4})"/>`;
    })
    .join("");
  function peaks(y: number, paint: string, count: number) {
    const points = range(count + 1).map(
      (i) => `${(1440 * i) / count},${y - rnd() * 118}`,
    );
    return `<path fill="${paint}" d="M0 900 L${points.join(" ")} L1440 900Z"/>`;
  }
  function tower(x: number, y: number, w: number) {
    const cap = rnd() > 0.42;
    const top = cap
      ? "M-54 0Q-62-38-20-60Q0-72 0-95Q4-70 21-61Q59-40 54 0Z"
      : "M-55 0L-23-62L-16-65L0-155L17-64L25-59L55 0Z";
    return `<g transform="translate(${x} ${y}) scale(${w})">
 <path fill="#101333" d="M-42 450V5H42V450Z"/>
 <path fill="#322152" d="M-42 450V5H-9V450Z"/>
 <path fill="url(#ms-copper)" d="${top}"/>
 <path stroke="#ffcc7a" stroke-width="3" fill="none" d="M-54 1H54M-45 9H45M0-82V-124"/>
 <use href="#ms-star" transform="translate(0 -126) scale(.88)" fill="${gold}"/>
 ${range(4)
   .map((row) =>
     range(3)
       .map(
         (col) =>
           `<path transform="translate(${col * 24 - 25} ${row * 54 + 28})" d="M-6 25V0L0-7L6 0V25Z" fill="${rnd() < 0.55 ? gold : "#65528b"}" opacity=".84"/>`,
       )
       .join(""),
   )
   .join("")}</g>`;
  }
  const ring = range(72)
    .map(
      (i) =>
        `<path transform="rotate(${i * 5})" d="M0 -380v${i % 6 ? 7 : 22}" stroke-width="${i % 6 ? 1 : 3}"/>`,
    )
    .join("");
  const towers = range(24)
    .map((i) => tower(i * 64 - 25, 705 + rnd() * 104, 0.35 + rnd() * 0.63))
    .join("");
  el.innerHTML = `<svg aria-hidden="true" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1440 900">
 <defs>
 <linearGradient id="ms-vault" x2="0" y2="1"><stop stop-color="${dark}"/><stop offset=".46" stop-color="${mid}"/><stop offset=".78" stop-color="${light}"/></linearGradient>
 <linearGradient id="ms-copper" x2=".8" y2=".4"><stop stop-color="#ffcc84"/><stop offset=".45" stop-color="#af5866"/><stop offset="1" stop-color="#352354"/></linearGradient>
 <radialGradient id="ms-halo"><stop stop-color="${gold}" stop-opacity=".4"/><stop offset="1" stop-color="${gold}" stop-opacity="0"/></radialGradient>
 <linearGradient id="ms-moon" x1=".15" x2=".82" y2="1"><stop stop-color="#fff7ba"/><stop offset=".46" stop-color="${gold}"/><stop offset="1" stop-color="${light}"/></linearGradient>
 <path id="ms-star" d="M0-12L2-2L9 0L2 2L0 12L-2 2L-9 0L-2-2Z"/>
 </defs>
 <path fill="url(#ms-vault)" d="M0 0H1440V900H0Z"/>
 <g fill="#fff8ca">${stars}</g>
 <g transform="translate(254 235) rotate(-20)">
 <circle r="211" fill="url(#ms-halo)"/>
 <circle r="81" fill="url(#ms-moon)"/>
 <path d="M-72-35Q-219 15 0 16T72-35Q228-3 73 27T-124 21Q-192 6-72-35" fill="#ffe9b3" opacity=".85"/>
 <circle r="65" fill="${mid}" opacity="${zone === 2 ? 0.94 : 0.14}"/></g>
 <g stroke="#ffedba" stroke-width="1.6" fill="none" opacity=".64"><path d="M1070 170L1180 242L1255 198L1320 274L1290 345L1180 242L1110 360"/>
 <path d="M105 376L180 467L222 421L275 478L328 405"/></g>
 <g fill="#ffefa5" class="ms-sparks">${[
   [1070, 170],
   [1180, 242],
   [1255, 198],
   [1320, 274],
   [1290, 345],
   [1110, 360],
   [105, 376],
   [180, 467],
   [222, 421],
   [275, 478],
   [328, 405],
 ]
   .map(([x, y]) => `<use href="#ms-star" x="${x}" y="${y}"/>`)
   .join("")}</g>
 <g fill="#ffd2ab" opacity=".16">${range(12)
   .map(
     () =>
       `<ellipse cx="${rnd() * 1440}" cy="${460 + rnd() * 145}" rx="${42 + rnd() * 258}" ry="${2 + rnd() * 9}"/>`,
   )
   .join("")}</g>
 ${peaks(655, "#614378", 32)}${peaks(740, "#38235d", 45)}
 <g transform="translate(720 455)" stroke="#ffdf8b" fill="none" opacity=".49">
 <circle r="381"/><circle r="394"/><circle r="442" stroke-dasharray="1 8" stroke-width="3"/>
 <g class="ms-ring">${ring}</g></g>
 ${towers}${tower(110, 615, 1.4)}${tower(1310, 565, 1.53)}${tower(1196, 690, 0.9)}${tower(250, 685, 0.83)}
 ${peaks(878, "#0a0c28", 20)}
 <g fill="#080b24">${range(48)
   .map(
     (i) =>
       `<path transform="translate(${i * 31} ${925 - rnd() * 57})" d="M-36 37L-13 0L-32 0L-8-34L-19-34L0-81L18-34L9-34L30 0L10 0L40 37Z"/>`,
   )
   .join("")}</g>
 </svg>`;
}
