import { courses } from "./tours";
import { regions } from "./islands";
import { theme } from "./worlds";
export const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
const glyphs = {
  play: "M6 3L20 12L6 21Z",
  map: "M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22ZM9 2V19M15 5V22",
  back: "M20 12H4L12 4M4 12L12 20",
  flag: "M5 22V3L20 7L5 12M2 22H9",
  duo: "M2 20V17Q2 12 8 12T14 17V20M8 3A3.5 3.5 0 1 0 8.01 3M16 4A3 3 0 0 1 16 10M17 13Q22 13 22 19",
  gear: "M3 6H9M13 6H21M3 12H14M18 12H21M3 18H6M10 18H21M9 3V9H13V3ZM14 9V15H18V9ZM6 15V21H10V15Z",
  ball: "M12 2A10 10 0 1 0 12.01 2M5 6Q5 16 18 20M10 3Q10 13 21 16",
  cup: "M6 3H18V10Q18 16 12 16T6 10ZM6 5H2Q2 12 7 12M18 5H22Q22 12 17 12M12 16V21M7 21H17",
  day: "M3 5H21V21H3ZM7 2V7M17 2V7M3 10H21M9 15L11 17L15 13",
  retry: "M3 10A9 9 0 1 1 5 18M3 4V10H9",
  home: "M2 11L12 2L22 11M5 10V21H10V15H14V21H19V10",
  help: "M12 2A10 10 0 1 0 12.01 2M9 9A3 3 0 1 1 13 12L12 14M12 18V18.2",
  view: "M4 9V4H9M15 4H20V9M4 15V20H9M15 20H20V15M12 9A3 3 0 1 0 12.01 9",
  exit: "M11 3H4V21H11M9 12H22L16 6M22 12L16 18",
};
export type Icon = keyof typeof glyphs;
export const icon = (key: Icon) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${glyphs[key]}"/></svg>`;
export function miniature(id: number) {
  const h = courses[id],
    palette = regions[theme(id)];
  const rect = (x: number, z: number, w: number, d: number, c: string) =>
    `<rect x="${x - w / 2}" y="${z - d / 2}" width="${w}" height="${d}" fill="${c}"/>`;
  const dot = ([x, z]: number[], r: number, c: string) =>
    `<circle cx="${x}" cy="${z}" r="${r}" fill="${c}"/>`;
  const [x, z] = h.goal;
  return `<svg class="vgMap" aria-hidden="true" viewBox="-4.5 -7 9 13.6">${rect(0, 0, 8.7, 12.7, "#fee4a4")}${rect(0, 0, 8, 12, hex(palette.grass[0]))}${Array.from({ length: 24 }, (_, i) => rect((i % 4) * 2 - 3, Math.floor(i / 4) * 2 - 5, 2, 2, hex(palette.grass[(i + Math.floor(i / 4)) % 2]))).join("")}
 ${h.ice ? rect(...h.ice, "#b8ffff") : ""}${h.sand ? rect(...h.sand, "#ffd28e") : ""}${h.barriers.map(([x, z, w, d, k]) => rect(x, z, w, d, k === "water" ? "#1075cf" : k ? "#ee5234" : "#163961")).join("")}
 ${h.ferry ? rect(0, h.ferry[0], h.ferry[2], h.ferry[1], "#f29249") : ""}${h.portal?.map((p, j) => dot(p, 0.67, j ? "#ffb529" : "#8e21d6")).join("") || ""}${h.lantern ? dot(h.lantern, 0.65, "#ff8b3b") : ""}
 ${dot(h.start, 0.42, "white")}${dot(h.goal, 0.48, "#12203b")}<path d="M${x} ${z}v-1.8" stroke="white" stroke-width=".16"/><path d="M${x} ${z - 1.8}l${x > 1 ? -1.6 : 1.6} .45L${x} ${z - 0.96}Z" fill="#ff3832"/></svg>`;
}
export function landscape(w: number) {
  const p = regions[w];
  const sun = w === 5 ? "#fbe2ff" : "#ffe398";
  const landmark = [
    '<path fill="#ffeabd" d="M123 45h28v31h-28z"/><path fill="#ed4829" d="M118 48v-6h7v-6h7v-6h10v6h7v6h7v6z"/><path stroke="#762f28" stroke-width="5" d="M123 38l28 28m0-28l-28 28"/>',
    '<path fill="#ce4724" d="M120 36h29v42h-29z"/><path fill="#ffbe47" d="M111 41h46l-23-18zm0 16h46l-23-14z"/>',
    '<path fill="#b8ecff" d="M104 72V40h15v12h8V29h17v23h7V40h15v32z"/><path fill="#376196" d="M128 72V56h14v16z"/>',
    '<path stroke="#914939" stroke-width="6" d="M126 75l13-38"/><path fill="#59db69" d="M139 39q-28-16-27 10l24-7q-15 6-9 20l13-20 19 12q3-15-18-16l19-8q-10-11-21 9"/>',
    '<path fill="#c4eeff" d="M115 74l-10-34 19 10 10-34 14 32 18-15-8 41z"/><path fill="#8ba6ed" d="M134 16v56h14zM105 40l18 32h-8zM166 33l-8 41h-9z"/>',
    '<path stroke="#f54e39" stroke-width="6" d="M116 75V34m37 41V34m-48 2h59m-51 11h44"/><path stroke="#291a44" stroke-width="6" d="M102 31h64"/><path fill="#ffbf3d" d="M123 49h7v10h-7zm16 0h7v10h-7z"/>',
  ][w];
  return `<svg class="vgArt" viewBox="0 0 200 100" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><rect width="200" height="100" fill="${hex(p.sea)}"/><circle fill="${sun}" cx="61" cy="33" r="17"/><path fill="${hex(p.shore)}" d="M0 60h200v40H0z"/><path fill="#fff" opacity=".54" d="M14 28h30v4H14zM82 16h25v4H82zM73 93h47v3H73z"/><path fill="${hex(p.rock)}" d="M21 69h158v11H21zM44 80h117v6H44z"/><path fill="${hex(p.grass[1])}" d="M18 66h164v8H18z"/>${[34, 56, 89, 171].map((x, i) => `<g transform="translate(${x},${68 - (i % 2) * 5})"><path stroke="#713b2c" stroke-width="5" d="M0 1v-26"/>${p.leaves.map((c, k) => `<rect fill="${hex(c)}" x="${-15 + k * 3}" y="${-20 - k * 9}" width="${30 - k * 6}" height="12"/>`).join("")}</g>`).join("")}${landmark}</svg>`;
}
