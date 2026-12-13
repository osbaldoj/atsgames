import { profiles } from "./config";
const silhouettes = [
  '<rect x="11" y="20" width="42" height="33" rx="13"/><path d="M32 20V10"/><circle cx="32" cy="9" r="4"/><path d="M6 32v9m52-9v9" stroke-width="6"/>',
  '<circle cx="32" cy="33" r="25" fill="#eadffa"/><path d="M9 26Q30 0 55 26L45 23Q24 12 9 26M12 42l-3 9h10l4-3M45 45l7 7 4-12"/><path d="M23 53h18" stroke="#41324a"/>',
  '<path d="M9 23L5 11l18 6Q37 8 54 18l-3 6 10-3-6 13-3 12-12 9H21L9 44Z"/><path fill="#ffec7f" d="M38 10H29l-6 12h8l-2 7 13-14h-6Z"/>',
  '<path d="M7 11l18 9h14l18-9-3 22q4 20-22 24Q5 53 9 32Z"/><path d="M29 45l3 6 4-6" fill="#d26b2e"/>',
  '<path fill="#d9f3ff" d="M8 34a24 24 0 0 1 48 0v7L44 55H20L8 41Z"/><path d="M5 28h8v15H5zm46 0h8v15h-8zM26 12L32 4l6 8-6 7Z"/>',
  '<path d="M32 5L57 23l-6 21-19 14-19-14-6-21Z"/><path fill="#662969" d="M7 23l25 5 25-5-10 23-15 9-15-9Z"/><path d="M32 7l6 10-6 7-6-7Z" fill="white"/>',
  '<circle cx="32" cy="32" r="22" fill="#120f18" stroke="#ff993e"/><circle cx="32" cy="32" r="25" fill="none" stroke="#e2562c"/><path d="M11 31Q-9 53 33 46Q76 40 53 30 69 37 32 42 0 47 11 31" fill="#ffc878" stroke="#f98537"/>',
];
export function portrait(n: number) {
  const { color } = profiles[n],
    owl = n === 3,
    voidFace = n === 6;
  const visor = owl
    ? '<circle cx="22" cy="33" r="10"/><circle cx="42" cy="33" r="10"/>'
    : voidFace
      ? ""
      : n === 2 || n === 5
        ? '<path d="M12 27l20 5 20-5-5 16-15 3-15-3Z"/>'
        : '<rect x="14" y="24" width="36" height="22" rx="10"/>';
  const eyes = owl ? [22, 42] : [24, 40];
  return `<svg aria-hidden="true" class="bot-face" viewBox="0 0 64 64"><g fill="${color}" stroke="#140f22" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${silhouettes[n]}</g><g fill="#100f1c" stroke="none">${visor}</g><g class="gaze" fill="${color}" stroke="none">${eyes.map((x) => `<rect x="${x - 2.6}" y="${owl ? 29 : n === 2 ? 33 : 30}" width="5.2" height="${voidFace ? 6 : 8}" rx="2.6"/>`).join("")}</g>${n === 0 || n === 1 ? '<path d="M29 39q3 4 6 0" fill="none" stroke="white" stroke-width="1.6"/>' : ""}</svg>`;
}
