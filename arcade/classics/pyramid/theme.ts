import type { GameContext } from "../../kit/core";

export function cue(
  { audio }: GameContext,
  kind: "lift" | "deal" | "pair" | "hint" | "blocked" | "win",
) {
  if (kind === "deal" || kind === "lift") {
    audio.noise(
      kind === "deal" ? 0.085 : 0.045,
      0.095,
      kind === "deal" ? 3100 : 2100,
    );
    audio.tone(240, 145, 0.05, 0.044, "triangle");
  } else if (kind === "blocked") {
    audio.tone(165, 112, 0.095, 0.065, "triangle");
  } else {
    const notes =
      kind === "win"
        ? [392, 493.88, 587.33, 784, 1174.66]
        : kind === "hint"
          ? [440, 587.33]
          : [587.33, 880];
    notes.forEach((hz, i) =>
      audio.tone(
        hz * 1.008,
        hz,
        kind === "win" ? 0.37 : 0.17,
        0.071,
        "sine",
        i * (kind === "win" ? 0.068 : 0.041),
      ),
    );
    if (kind === "pair") audio.noise(0.057, 0.055, 1540);
  }
}
export function scene() {
  const palms = Array.from(
    { length: 9 },
    (_, i) =>
      `<path transform="rotate(${-96 + i * 24})" d="M0 0Q18 -95 99 -62 Q50 -59 21 -23L37 -49L12 -14Z"/>`,
  ).join("");
  return `<svg class="py-scene" stroke="none" viewBox="0 0 1440 780" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
 <defs>
 <linearGradient id="py-sky" x2="0" y2="1"><stop stop-color="var(--night)"/><stop offset=".49" stop-color="var(--sky)"/><stop offset=".74" stop-color="var(--rim)"/></linearGradient>
 <linearGradient id="py-deep" x2="0" y2="1"><stop stop-color="var(--lake)"/><stop offset="1" stop-color="#061728"/></linearGradient>
 <radialGradient id="py-sun"><stop stop-color="#ffd890"/><stop offset="1" stop-color="#ffb461" stop-opacity="0"/></radialGradient>
 <g id="py-palm" fill="currentColor"><path d="M0 0Q-25 100 38 242L65 242Q-5 126 0 0"/>${palms}</g>
 <g id="py-monument"><path fill="var(--sand)" d="M0 0L159 -222L310 0Z"/><path d="M159 -222L310 0H108Z" fill="var(--shade)"/><path fill="#fff1bd" d="M136 -190L159 -222L181 -190Z"/><path d="M34 -43H118 M60 -82H126 M86 -120H135 M116 -160H144" stroke="#773945" opacity=".32" stroke-width="3"/></g>
 </defs>
 <path fill="url(#py-sky)" d="M0 0H1440V780H0Z"/>
 ${Array.from({ length: 67 }, (_, i) => `<circle fill="#fff9d1" cx="${(i * 517) % 1440}" cy="${(i * i * 43) % 307}" r="${i % 4 === 0 ? 1.7 : 0.7}"/>`).join("")}
 <circle class="py-aura" cx="1134" cy="290" r="270" fill="url(#py-sun)"/><circle class="py-orb" cx="1134" cy="290" r="81" fill="#ffe39a"/>
 <g fill="#fff4d9" opacity=".25"><path d="M-70 255Q83 231 244 259H-70M985 319Q1172 300 1334 320ZM1004 272Q1091 257 1150 272ZM165 335Q261 310 396 332Z"/></g>
 <path fill="var(--shade)" opacity=".6" d="M0 320L110 372L245 293L417 405L608 338L848 427L1118 366L1252 310L1440 363V557H0Z"/>
 <use href="#py-monument" transform="translate(147 476) scale(.89)"/><use href="#py-monument" transform="translate(-29 484) scale(1.25)"/>
 <use href="#py-monument" transform="translate(1010 477) scale(.7)"/><use href="#py-monument" transform="translate(1150 478) scale(1.06)"/>
 <path fill="var(--shade)" d="M0 424Q180 492 446 448T930 457T1440 416V764H0Z"/>
 <path fill="url(#py-deep)" d="M0 504Q254 482 465 503T953 506T1440 489V780H0Z"/>
 <g class="py-ripples" fill="#ffd99c" opacity=".49">${Array.from({ length: 15 }, (_, i) => `<path d="M${1093 + ((i * 43) % 65)} ${517 + i * 7}l${87 - i * 4} 2l-90 1Z"/>`).join("")}</g>
 <path fill="#092733" d="M0 502Q179 477 402 689L932 730Q1203 596 1440 541V780H0Z"/>
 <g color="#082630"><use href="#py-palm" transform="translate(80 393) scale(-.93 .93)"/><use href="#py-palm" transform="translate(164 486) scale(-.6 .6)"/><use href="#py-palm" transform="translate(1381 398) scale(1.2)"/></g>
 <path fill="#051828" d="M0 573Q320 655 520 756H867Q1290 581 1440 644V780H0Z"/>
 </svg>`;
}
