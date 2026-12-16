import { random, range } from "../table";
const palette = [
  ["#4eead5", "#077599", "#04183e", "#ff7865", "#f8bc4b"],
  ["#8ceeb9", "#037c7b", "#052e45", "#ff9577", "#ffcc52"],
  ["#ffbe8e", "#8a4795", "#21134e", "#f7688d", "#ffe87b"],
  ["#988bfb", "#4443a2", "#101532", "#fb7b96", "#fed068"],
  ["#c2f6ff", "#2184bd", "#0d2347", "#84f6ed", "#ff9e70"],
  ["#2c89aa", "#223875", "#0d0c30", "#e578e9", "#63fddd"],
];
// All artwork is drawn once per dive. Only schools and air bubbles drift.
export function scene(parent: HTMLElement, zone: number) {
  const r = random(470 + zone),
    colors = palette[zone];
  ["surface", "sea", "deep", "coral", "fin"].forEach((key, i) =>
    parent.style.setProperty("--" + key, colors[i]),
  );
  const group = (id: string, x: number, y: number, s: number, flip = 1) =>
    `<use href="#ft-${id}" transform="translate(${x} ${y}) scale(${s * flip} ${s})"/>`;
  const reef = (
    side: number,
  ) => `<g transform="translate(${side === 1 ? 0 : 1440} 0) scale(${side} 1)">
 <path d="M0 322 Q64 330 74 500T173 610L245 640L239 740L502 900H0" fill="var(--deep)" opacity=".46"/>
 ${range(25)
   .map((i) => {
     const x = r() * 440;
     return group(
       "leaf",
       x,
       866 + x * 0.21,
       r() * 1.12 + 0.35,
       r() < 0.5 ? -1 : 1,
     );
   })
   .join("")}
 <path fill="#031b36" d="M0 640L118 665L160 718L273 746L311 819L524 854L603 900H0Z"/>
 <path fill="#1b7790" opacity=".56" d="M0 640L118 665L160 718L107 681L0 670M143 710L273 746L311 819L224 765Z"/>
 ${group("fan", 79, 701, 1.05 + r() * 0.5, side)}${group("fan", 250, 780, 0.64 + r() * 0.26, -side)}
 ${range(20)
   .map(() => group("rock", r() * 400, 880 - r() * 72, r() * 0.74 + 0.4))
   .join("")}
 ${group("fan", 355, 917, 0.8)}${group("leaf", 41, 940, 1.2)}
 </g>`;
  parent.innerHTML = `<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs>
 <linearGradient id="ft-ray" x2="0" y2="1"><stop stop-color="white" stop-opacity=".68"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
 <linearGradient id="ft-green" x2="0" y2="1"><stop stop-color="#52deb1"/><stop offset=".8" stop-color="#0d4961"/></linearGradient>
 <g id="ft-leaf" fill="url(#ft-green)"><path d="M0 0Q-72-111-14-193T-6-314Q35-281 10-194T36-105L27 0"/>
 <path d="M0 0Q94-63 74-196Q22-135 8-69M0 0Q-148-95-86-212Q-68-119-20-78"/></g>
 <g id="ft-fan" fill="none" stroke="var(--coral)" stroke-width="15" stroke-linecap="round"><path d="M0 0Q-20-45 0-93L-6-143M-6-42Q-58-61-56-96L-73-119M-4-82Q49-87 44-128L59-145M-9-26L42-49L67-87M-49-78L-33-106M-1-103L17-126M47-58L44-73M-56-71L-81-89"/>
 <path stroke="white" stroke-width="5" opacity=".5" d="M-7-143l1 6M59-145l-4 5M-73-119l4 6M67-87l-3 5"/></g>
 <g id="ft-rock"><path d="M-50 32L-49-11L-6-42L33-33L55 7L28 32Z" fill="#082445"/><path d="M-49-11L-6-42L33-33L-3-11Z" fill="#245781"/></g>
 <g id="ft-fish"><path d="M-22 0Q-10-17 11-6L25-13L23 0L25 13L11 6Q-7 17-22 0" fill="var(--fin)"/><path d="M-5-9Q-9 0-5 9M6-8Q3 0 6 8" fill="none" stroke="#fff6ce" stroke-width="5"/><circle cx="-13" cy="-1" r="2.6" fill="#152a4e"/></g>
 <g id="ft-rayfish" fill="#082f57"><path d="M-122-35Q-32-19-7-32Q10-40 25-25Q65-17 111-62Q81-4 36 13L11 40Q-20 35-46 4Q-80-10-122-35"/><path d="M3 26Q28 82 107 84Q22 92-4 30"/><path fill="#71cdda" opacity=".68" d="M-102-29Q-57-25-18-20L-39-14M30-16L94-43L52-17M-20 17L10 32L33 13L11 40"/><circle cx="-12" cy="-21" r="3" fill="#8adfc6"/></g>
 </defs>
 <path fill="url(#ft-ray)" opacity=".35" d="M160 0H360L0 615V343ZM540 0H624L490 640L130 790ZM882 0H940L1390 780L1070 757ZM1120 0H1214L1440 331V728Z"/>
 ${range(70)
   .map(
     (i) =>
       `<ellipse cx="${r() * 1440}" cy="${r() ** 3 * 86}" rx="${r() * 103}" ry="${r() * 6}" fill="white" opacity="${0.07 + r() * 0.22}"/>`,
   )
   .join("")}
 ${range(97)
   .map(
     () =>
       `<circle cx="${r() * 1440}" cy="${r() * 900}" r="${r() * 2.8}" fill="#d2ffff" opacity="${r() * 0.56}"/>`,
   )
   .join("")}
 <g opacity=".68" class="ft-rayfish">${group("rayfish", 1140, 200, 0.87)}${group("rayfish", 1280, 264, 0.52)}</g>
 <g class="ft-shoal">${range(9)
   .map((i) =>
     group(
       "fish",
       144 + (i % 3) * 77,
       212 + Math.floor(i / 3) * 52 + r() * 35,
       r() * 0.52 + 0.62,
       -1,
     ),
   )
   .join("")}
 ${range(6)
   .map((i) =>
     group(
       "fish",
       1185 + (i % 3) * 72,
       450 + Math.floor(i / 3) * 64 + r() * 38,
       r() * 0.54 + 0.73,
     ),
   )
   .join("")}</g>
 ${reef(1)}${reef(-1)}
 </svg><svg class="ft-port" viewBox="0 0 400 850" preserveAspectRatio="none" aria-hidden="true">
 <g transform="translate(0 68) scale(.53)"><g class="ft-shoal">${range(5)
   .map((i) => group("fish", 100 + i * 76, 40 + (i % 3) * 25, 0.96, -1))
   .join("")}</g>${group("rayfish", 585, 64, 0.91)}</g>
 <g transform="translate(0 850) scale(.63)">${group("fan", 34, 22, 1.7)}${group("leaf", 120, 70, 0.95)}${group("fan", 510, 20, 0.91, -1)}${group("leaf", 617, 80, 1.21, -1)}
 ${range(14)
   .map((i) => group("rock", i * 49, 12 + r() * 30, 0.83))
   .join("")}</g>
 </svg>
`;
  for (let i = 0; i < 12; i++) {
    const bubble = document.createElement("i");
    bubble.style.left = (i % 2 ? 90 - r() * 18 : r() * 19 + 3) + "%";
    bubble.style.animationDelay = -r() * 12 + "s";
    bubble.style.setProperty("--bubble", r() * 13 + 5 + "px");
    bubble.style.bottom = r() * 95 + "%";
    parent.append(bubble);
  }
}
