import { random } from "../quick/model";
const skies = [
  ["#192d62", "#c26164", "#ffc675", "#1e5360"],
  ["#132356", "#438fa4", "#b3fff1", "#234177"],
  ["#32234f", "#bd589e", "#ffc286", "#473464"],
  ["#172443", "#718cd0", "#ffd494", "#303e72"],
  ["#16303e", "#c34859", "#ffa851", "#462d59"],
  ["#110f38", "#674fab", "#6aeee1", "#30376e"],
];
// A leaded window, built once per change of workshop. All detail is local.
export function glassWindow(index: number) {
  const rnd = random(index + 176),
    [top, sky, sun, hills] = skies[index];
  const series = (n: number, fn: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => fn(i)).join("");
  const mountain = (y: number, depth: number) =>
    "M-30 920 " +
    series(
      20,
      (i) =>
        "L" +
        (i * 90 - 30) +
        " " +
        Math.floor(y + Math.sin(i * 1.13) * depth + rnd() * depth),
    ) +
    "V920Z";
  const tower = (
    x: number,
    y: number,
    w: number,
    ink: string,
  ) => `<g transform="translate(${x} ${y}) scale(${w})" stroke="#131d39" stroke-width="3">
 <path fill="${ink}" d="M-27 430V6h54v424M-35 10Q-8 -27 0 -110Q9 -28 35 10Z"/>
 <path fill="#fbb868" d="M0 -125l5 11 -5 11 -5 -11Zm-14 176v-22q6-15 12 0v22zm17 0v-22q6-15 12 0v22zM-15 102V75h8v27zm21 0V75h8v27z"/>
 <path d="M-32 63h64M-32 16h64" stroke="#ae7959" stroke-width="6"/></g>`;
  const side = `<path fill="#101f31" d="M0 0H536Q122 58 42 357V900H0Z"/>
 <path fill="none" d="M22 900V305Q93 41 540 6 M54 900V355Q132 62 530 0 M6 280Q133 62 310 17" stroke="#f8c573" stroke-width="4"/>
 <g fill="#147572" stroke="#c49961" stroke-width="3">${series(9, (i) => `<path transform="translate(${75 + i * 34} ${200 - i * 24}) rotate(${-28 + i * 6})" d="M0 0Q-80-12-46-77Q10-59 0 0Z"/>`)}</g>
 <path d="M-10 890Q160 775 107 546Q246 775 96 935M135 920Q229 715 405 641Q198 849 280 913" fill="#1b7268" stroke="#082836" stroke-width="6"/>
 ${series(
   11,
   (
     i,
   ) => `<g transform="translate(${i * 57} ${843 - rnd() * 45}) rotate(${i * 23})" stroke="#102b39" stroke-width="4">
 ${series(6, (j) => `<path fill="${["#477579", "#238778", "#b14461", "#bc634a", "#154856"][i % 5]}" transform="rotate(${j * 60})" d="M0 0Q-44-31 0-91Q44-31 0 0Z"/>`)}<circle r="13" fill="#ffca65"/></g>`,
 )}`;
  return `<svg class="bp-sky" aria-hidden="true" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
 <defs><linearGradient id="bpGlass" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".35" stop-color="${sky}"/><stop offset=".6" stop-color="${sun}"/><stop offset="1" stop-color="${hills}"/></linearGradient></defs>
 <path fill="url(#bpGlass)" d="M0 0H1600V900H0Z"/>
 <g transform="translate(1310 297)" stroke-width="3" stroke="#10142885">
 ${series(36, (i) => `<path transform="rotate(${10 * i})" d="M0 0V-1450L245-1450Z" fill="${i % 2 ? "#fffa9a18" : "#31184221"}"/>`)}
 <circle r="228" fill="none"/><circle r="211" fill="none"/><circle r="168" fill="none"/><circle r="112" fill="#fca74a"/><circle r="100" fill="${sun}"/>
 <g class="bp-constellation" fill="#fff1b3">${series(24, (i) => `<path transform="rotate(${15 * i})" d="M0-212l10 21-10 22-10-22Z"/>`)}</g></g>
 <g stroke="#161c3d" stroke-width="4"><path fill="${hills}" d="${mountain(425, 82)}"/>
 ${series(16, (i) => tower(95 * i + 60, 440 + rnd() * 130, 0.5 + rnd() * 0.8, hills))}
 <path fill="#19344d" d="${mountain(538, 87)}"/>
 ${tower(169, 337, 1.22, "#355672")}${tower(248, 493, 0.8, "#1f4451")}${tower(1441, 439, 1.15, "#244969")}
 <path fill="#0c3440" d="${mountain(636, 65)}"/><path fill="#0a2232" d="${mountain(718, 54)}"/></g>
 <g id="bpIris">${side}</g><use href="#bpIris" transform="translate(1600) scale(-1 1)"/>
 <g class="bp-glints" fill="#ffffb6">${series(35, (i) => `<path transform="translate(${Math.round(rnd() * 1580)} ${Math.round(rnd() * 740)}) scale(${rnd() + 0.25})" d="M0-10L2-2L8 0L2 2L0 10L-2 2L-8 0L-2-2Z"/>`)}</g></svg>`;
}
