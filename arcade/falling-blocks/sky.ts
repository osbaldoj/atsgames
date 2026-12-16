import { random } from "../quick/model";
const palettes = [
  ["#2c1c61", "#b44882", "#ff9668", "#ffe588", "#47edff"],
  ["#171953", "#6535a1", "#f06d87", "#ffce7b", "#fe8ce6"],
  ["#142852", "#2862a3", "#65d6c8", "#ffffae", "#64fbed"],
  ["#302465", "#885787", "#fa6659", "#ffc25b", "#ffa149"],
  ["#0a163d", "#2b439d", "#b574ed", "#f6d8ff", "#f186f2"],
  ["#100b3b", "#5633ad", "#d7479c", "#fcdb9a", "#85f7f4"],
];
export function skyline(zone: number) {
  const rnd = random(813 + zone);
  const [night, mid, dawn, light, neon] = palettes[zone];
  const layer = (base: number, color: string, detail: boolean) => {
    let html = "";
    for (let x = -35; x < 1440; ) {
      const w = 28 + Math.floor(rnd() * 70),
        y = base - Math.floor(rnd() * 235),
        m = x + w * 0.5;
      html += `<path d="M${x} 810V${y}h${w}V810" fill="${color}"/>`;
      if (rnd() < 0.6)
        html += `<rect x="${m - w * 0.28}" y="${y - 18}" width="${w * 0.56}" height="19" fill="${color}"/><path d="M${m} ${y - 16}v-39" stroke="${color}" stroke-width="4"/><circle cx="${m}" cy="${y - 55}" r="2.3" fill="${neon}"/>`;
      if (detail) {
        html += `<path d="M${x + 2} 810V${y + 2}h${w - 2}" stroke="${mid}" stroke-width="3" opacity=".45"/>`;
        for (let j = y + 11; j < 810; j += 16)
          if (rnd() > 0.32)
            html += `<path d="M${x + 7} ${j}h${w - 13}" stroke="${rnd() < 0.5 ? neon : light}" stroke-width="4" stroke-dasharray="6 6" opacity="${0.14 + rnd() * 0.49}"/>`;
      }
      x += w - 1;
    }
    return html;
  };
  const stars = Array.from(
    { length: 70 },
    () =>
      `<circle cx="${rnd() * 1440}" cy="${rnd() * 330}" r="${0.5 + rnd() * 1.3}" fill="#ffffffa0"/>`,
  ).join("");
  return `<svg aria-hidden="true" viewBox="0 0 1440 810" preserveAspectRatio="xMidYMid slice">
 <defs><linearGradient id="fbHorizon" x2="0" y2="1"><stop stop-color="${night}"/><stop offset=".34" stop-color="${mid}"/><stop offset=".64" stop-color="${dawn}"/><stop offset="1" stop-color="${night}"/></linearGradient>
 <radialGradient id="fbSun"><stop stop-color="${light}"/><stop offset="1" stop-color="${dawn}" stop-opacity="0"/></radialGradient>
 <clipPath id="fbDisc"><circle cx="260" cy="303" r="126"/></clipPath></defs>
 <path fill="url(#fbHorizon)" d="M0 0H1440V810H0Z"/>${stars}
 <circle fill="url(#fbSun)" cx="260" cy="303" r="313"/>
 <g clip-path="url(#fbDisc)" fill="${light}"><path d="M120 166H397V300H120Z"/>${Array.from({ length: 8 }, (_, i) => `<rect x="120" width="280" y="${302 + 16 * i}" height="${14 - i}"/>`).join("")}</g>
 <g fill="${light}" opacity=".24" class="fb-haze"><path d="M0 306l190 -6 74 9H0ZM1400 238l-250 -11 -144 16Z M700 198l-340 12 160 -19Z"/></g>
 <g opacity=".55">${layer(640, night, false)}</g>
 ${layer(743, "#171332", true)}
 <path d="M0 665Q265 611 485 675T970 670T1440 690" fill="none" stroke="#080f29" stroke-width="24"/>
 <path d="M0 665Q265 611 485 675T970 670T1440 690" fill="none" stroke="${neon}" stroke-width="3"/>
 <g class="fb-train"><path d="M0 665Q265 611 485 675T970 670T1440 690" fill="none" stroke="white" stroke-width="6" stroke-dasharray="64 1700"/></g>
 ${layer(920, "#0c0e27", true)}
 </svg>`;
}
