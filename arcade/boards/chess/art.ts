// Original vector sets share a 64-unit viewBox with the rules' default pieces.
// No font fallback or extra image requests, including during promotion.
const sets = [
  [],
  [
    "",
    "M32 9a10 10 0 1 1-.1 0M23 31h18l-4 4 6 10H21l6-10z",
    "M14 45l18-19-11 6-10-7L26 9l12 3 4-7 9 20-4 20zM26 18h4M44 18l-3 11-6 6",
    "M32 4l6 8-9 12 12-8 4 10-8 9 6 10H21l6-10-8-9zM25 33h14",
    "M14 8h9v8h5V8h8v8h5V8h9v16l-8 4 3 17H19l3-17-8-4zM22 28h20",
    "M11 12l12 13 9-18 9 18 12-13-9 33H20zM18 36h28M32 23v7",
    "M32 4v14M25 10h14M32 22l12-5 7 8-9 11 3 9H19l3-9-9-11 7-8zM22 36h20",
  ],
  [
    "",
    "M22 45Q30 38 27 28a10 10 0 1 1 10 0Q34 38 42 45ZM23 32h18",
    "M17 45Q20 35 34 26L19 31 12 25 23 14 29 13 26 6 38 11Q54 16 47 45ZM27 19h2M38 16Q47 22 41 35",
    "M20 45l7-10Q12 23 32 5l5 6-7 12 11-7q10 10-4 19l7 10ZM24 35h16",
    "M17 45l6-18Q13 24 14 11h9v7h5V9h8v9h5v-7h9Q51 24 41 27l6 18ZM23 27h18",
    "M13 16q10 13 19-9 9 22 19 9L41 39l3 6H20l3-6ZM21 33h22M32 22v4",
    "M32 3v16M25 9h14M32 23Q13 9 14 24Q14 31 24 35L20 45H44L40 35Q50 31 50 24Q51 9 32 23ZM24 35h16",
  ],
];
const bases = ["", "M15 46h34l3 8H12z", "M16 45h32v6H16z"];
export function stylePieces(field: HTMLElement, style: number) {
  if (!style || !sets[style]) return;
  field.querySelectorAll<SVGElement>(".man[data-kind]").forEach((el) => {
    const [body, base] = el.querySelectorAll("path");
    body.setAttribute("d", sets[style][Number(el.dataset.kind)]);
    base.setAttribute("d", bases[style]);
  });
}
