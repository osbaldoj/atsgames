import { random, range } from "../table";
const washes = [
  ["#edb674", "#ffe5af", "#508885", "#174e58", "#0c353e", "#ff806e"],
  ["#a2d5c2", "#fff3c0", "#609679", "#205f56", "#073f3f", "#ee9e59"],
  ["#baa2dc", "#ffdecd", "#7b739e", "#3b547f", "#1d3556", "#f89db8"],
  ["#de725a", "#fdd090", "#976064", "#593d55", "#342943", "#ff8455"],
  ["#625481", "#ffae90", "#675383", "#403366", "#222544", "#ffbc65"],
  ["#124378", "#87cfca", "#346d91", "#143a62", "#09243e", "#fff5bb"],
];
export function garden(el: HTMLElement, index: number) {
  const rand = random(135 + index * 809);
  const [sky, mist, far, hill, ink, petal] = washes[index];
  function peaks(y: number, paint: string, scale: number) {
    const path = range(10)
      .map(
        (k) =>
          `Q${k * 160 + 35} ${y - scale * (0.6 + rand() * 0.4)} ${k * 160 + 80} ${y - scale * (0.45 + rand() * 0.48)} T${k * 160 + 160} ${y}`,
      )
      .join(" ");
    return `<path d="M-40 ${y} ${path} V800H-40Z" fill="${paint}"/>`;
  }
  function lotus(x: number, y: number, s: number) {
    return `<g transform="translate(${x} ${y}) scale(${s})">
 <ellipse rx="87" ry="20" fill="${ink}" opacity=".52"/><path d="M-67 1A67 14 0 1 1-38 13L-10 4Z" fill="#66a681"/>
 <g class="sl-lotus">${[-78, -49, -27, 0, 27, 49, 78].map((a, i) => `<path transform="rotate(${a})" d="M0 0Q-27-25 0-59Q24-25 0 0" fill="${i % 2 ? "#ffe0bc" : petal}" stroke="#ffe4ba" stroke-width="1.5"/>`).join("")}<ellipse cy="-4" rx="12" ry="6" fill="#ffdb7f"/></g></g>`;
  }
  function bamboo(x: number, y: number, a: number) {
    return `<g transform="translate(${x} ${y}) rotate(${a})" fill="${ink}">
 ${range(7)
   .map(
     (i) => `<g transform="translate(0 ${-i * 118})">
 <rect x="-11" y="-113" width="22" height="115" rx="9"/><path d="M-5 -106V-7" stroke="#73c8ab" stroke-width="3" opacity=".32"/>
 ${
   i > 1
     ? `<g transform="scale(${i % 2 ? 1 : -1} 1)"><path d="M0 0Q39 -62 146 -78" fill="none" stroke="${ink}" stroke-width="5"/>
 ${range(8)
   .map(
     (j) =>
       `<path transform="translate(${j * 15 + 30} ${-14 - 21 * Math.sqrt(j + 1)}) rotate(${j % 2 ? rand() * 45 + 8 : rand() * 30 - 80})" d="M0 0 Q39-22 105-3 Q42 10 0 0"/>`,
   )
   .join("")}</g>`
     : ""
 }</g>`,
   )
   .join("")}</g>`;
  }
  const clouds = range(23)
    .map(
      () =>
        `<ellipse cx="${rand() * 1460}" cy="${355 + rand() * 202}" rx="${40 + rand() * 188}" ry="${2 + rand() * 7}"/>`,
    )
    .join("");
  const water = range(95)
    .map(
      () =>
        `<path d="M${rand() * 1440} ${555 + rand() * 340}h${12 + rand() * 124}" opacity="${rand() * 0.35}"/>`,
    )
    .join("");
  const roofs = range(4)
    .map(
      (i) =>
        `<g transform="translate(0 ${-i * 50}) scale(${1 - i * 0.13} 1)"><rect x="-51" y="-45" width="102" height="50"/><path d="M-33 -27H33" stroke="#ffce7e" stroke-width="16" stroke-dasharray="8 6"/><path d="M-95-55Q-36-44 0-93Q35-45 95-55Q79-31 0-31Q-77-31-95-55"/><path d="M-88-49Q-48-33 0-36T88-49" fill="none" stroke="${petal}" stroke-width="3"/></g>`,
    )
    .join("");
  el.innerHTML = `<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
 <defs>
 <linearGradient id="sl-air" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".48" stop-color="${mist}"/><stop offset=".61" stop-color="${far}"/><stop offset="1" stop-color="${ink}"/></linearGradient>
 <linearGradient id="sl-water" x2="0" y2="1"><stop stop-color="${mist}"/><stop offset=".25" stop-color="${far}"/><stop offset="1" stop-color="${ink}"/></linearGradient>
 <radialGradient id="sl-haze"><stop stop-color="#fffce0"/><stop offset="1" stop-color="#ffdf93" stop-opacity="0"/></radialGradient>
 </defs>
 <rect width="1440" height="900" fill="url(#sl-air)"/>
 <circle cx="315" cy="253" r="242" fill="url(#sl-haze)"/><circle cx="315" cy="253" r="87" fill="#fff7cc"/>
 <g fill="none" stroke="${hill}" stroke-width="4">${range(5)
   .map(
     (i) =>
       `<path transform="translate(${180 + rand() * 182} ${160 + rand() * 92}) scale(${0.5 + rand() * 0.6})" d="M-31 -11Q-8-10 0 0Q6-13 31-19"/>`,
   )
   .join("")}</g>
 <g opacity=".5">${peaks(506, far, 205)}</g>${peaks(573, far, 178)}
 <g fill="${mist}" opacity=".43">${clouds}</g>
 <g transform="translate(1138 470)" fill="${ink}"><path d="M-4 0V-290H4V0"/><circle cy="-270" r="9"/>${roofs}</g>
 ${peaks(576, hill, 94)}
 <path d="M0 499Q120 562 230 542T617 556T1040 520T1440 412V593H0Z" fill="${ink}"/>
 <path d="M0 577Q676 550 1440 575V900H0Z" fill="url(#sl-water)"/>
 <g stroke="#fff9c5" stroke-width="3" stroke-linecap="round">${water}</g>
 <g transform="translate(290 705)" stroke="#d6fff6" fill="none" opacity=".54"><ellipse class="sl-wave" rx="93" ry="17"/><ellipse rx="44" ry="9"/></g>
 ${bamboo(26, 810, 4)}${bamboo(1446, 790, -8)}
 <path fill="${ink}" d="M0 710Q130 702 173 779Q270 831 411 893H1050Q1182 765 1298 763Q1377 637 1440 646V900H0Z"/>
 ${lotus(168, 785, 1.16)}${lotus(297, 827, 0.85)}${lotus(1234, 729, 1.1)}${lotus(1339, 787, 0.71)}${lotus(1101, 844, 1.45)}
 ${range(13)
   .map(
     (i) =>
       `<g transform="translate(${rand() * 1440} ${60 + rand() * 638}) rotate(${rand() * 120})"><path d="M0 0Q0-12 19-8Q16 4 0 0" fill="${petal}" class="sl-petal"/></g>`,
   )
   .join("")}
 </svg>`;
}
