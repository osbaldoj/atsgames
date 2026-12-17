import { random } from "../quick/model";
export function reef(zone: number) {
  const next = random(837 + zone),
    repeat = (n: number, draw: (i: number) => string) =>
      Array.from({ length: n }, (_, i) => draw(i)).join("");
  const fronds = repeat(
    2,
    (edge) =>
      `<g transform="translate(${edge * 1200} 800) scale(${edge ? -1 : 1} 1)">${repeat(
        29,
        (i) => {
          const x = Math.round(next() * 510),
            h = Math.round((1 - x / 600) * (90 + next() * 370)),
            v = Math.round(next() * 170 - 85);
          return `<path fill="${["#10546a", "#092743", "#061733", "#0b354e"][i % 4]}" d="M${x} 10q${v} -90 0 -${h}q${55 + v} ${(h / 2) | 0} 25 ${h + 5}"/>`;
        },
      )}</g>`,
  );
  const fish = repeat(
    12,
    (i) =>
      `<path transform="translate(${i % 2 ? 1050 : 110} ${120 + Math.round(next() * 400)}) translate(${Math.round(next() * 165 - 85)} 0) scale(${i % 2 ? -1 : 1} 1)" d="M0 0Q15 -12 30 0Q17 12 0 0L-10 6V-6Z" fill="#081932" opacity=".45"/>`,
  );
  return `<svg viewBox="0 0 1200 800" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="flLight" x2=".3" y2="1"><stop stop-color="#abfff4" stop-opacity=".28"/><stop offset=".68" stop-color="#7affff" stop-opacity="0"/></linearGradient></defs>
 ${repeat(10, (i) => `<path d="M${i * 145} -5h${(20 + next() * 90) | 0}l-370 800h-150Z" fill="url(#flLight)" opacity=".4"/>`)}
 ${fish}${fronds}
 ${repeat(92, (i) => `<circle cx="${(1200 * next()) | 0}" cy="${(800 * next()) | 0}" r="${(1 + next() * 6) | 0}" fill="#d4ffff" fill-opacity=".1" stroke="#acfcff" stroke-opacity="${i % 4 ? 0.14 : 0.45}"/>`)}
 </svg>`;
}
