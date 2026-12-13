// Local vector geometry shared by the small profile badge and the 46px identity.
export const companionNames = ["Luma", "Luma GT", "Luma Bee"];
type Mood = "curious" | "cheer" | "wink";
type Suit = "explorer" | "racer" | "bee";
const moods: Mood[] = ["curious", "wink", "cheer"];
const suits: Suit[] = ["explorer", "racer", "bee"];
const voidInk = "#100f1c",
  amber = "#ff692d",
  cream = "#fff5d8",
  sun = "#ffcb51";
const path = (d: string, fill: string, stroke = "none", w = 0) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const ball = (cx: number, cy: number, r: number, fill: string) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="none"/>`;
const capsule = (
  x: number,
  y: number,
  width: number,
  height: number,
  rx: number,
  fill: string,
) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}" stroke="none"/>`;
const shell = (body: string) =>
  `<svg class="portrait companion" viewBox="0 0 100 100" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><g stroke="none" stroke-linecap="round" stroke-linejoin="round" fill="none">${ball(50, 50, 52, "#211e37")}${body}</g></svg>`;
function face(mood: Mood, y = 49) {
  const open = (x: number) => capsule(x - 5, -9, 10, 18, 5, cream);
  const arc = (x: number) => path(`M${x - 6} 2q6-12 12 0`, "none", cream, 5.5);
  const eyes =
    (mood === "cheer" ? arc(36) : open(36)) +
    (mood === "curious" ? open(64) : arc(64));
  const mouth =
    mood === "cheer"
      ? path("M41 9H59Q59 21 50 21T41 9Z", amber)
      : path("M45 12Q50 18 55 12", "none", sun, 3.5);
  return `<g transform="translate(0 ${y})"><g class="companion-eyes">${eyes}</g>${mouth}</g>`;
}
function spark(x: number, y: number, r: number) {
  return `<g transform="translate(${x} ${y}) scale(${r / 10})">${path("M0 -10 3 -3 10 0 3 3 0 10 -3 3 -10 0 -3 -3Z", cream)}</g>`;
}
function antennae() {
  return (
    path("M34 29 27 14 M66 29 73 14", "none", sun, 5) +
    ball(27, 14, 5, amber) +
    ball(73, 14, 5, amber)
  );
}
// A bright, nearly edge-on accretion disk encloses a round dark center.
function singularity(suit: Suit, mood: Mood) {
  const bee = suit === "bee",
    race = suit === "racer";
  const rim = bee ? sun : race ? "#5ad5fc" : amber;
  return shell(
    (bee ? antennae() : spark(14, 27, 6) + spark(81, 13, 5)) +
      ball(50, 52, 38, rim) +
      ball(50, 52, 33, voidInk) +
      (race
        ? path("M20 32Q50 -3 80 32Z", "#ff622d") +
          path("M39 31 47 19H54L46 31M52 31 60 19 66 23 59 31Z", cream)
        : "") +
      face(mood, 44) +
      path(
        "M1 58Q11 52 21 53L15 57Q46 73 85 57L79 53Q90 52 99 58 84 78 50 78 16 78 1 58Z",
        rim,
      ) +
      path("M1 58Q50 81 99 58Q51 70 1 58Z", cream) +
      (bee ? path("M29 76Q50 80 71 76L67 79Q50 84 33 79Z", sun) : ""),
  );
}
function pilot(suit: Suit, mood: Mood) {
  const bee = suit === "bee",
    race = suit === "racer",
    trim = bee ? sun : race ? "#53d8ef" : amber;
  return shell(
    (bee ? antennae() : spark(16, 18, 6) + spark(87, 25, 5)) +
      capsule(30, 73, 40, 22, 9, trim) +
      capsule(36, 83, 28, 5, 2, voidInk) +
      capsule(3, 38, 94, 31, 10, trim) +
      capsule(10, 11, 80, 76, 34, bee ? sun : cream) +
      capsule(16, 19, 68, 60, 27, trim) +
      capsule(19, 24, 62, 52, 22, voidInk) +
      path("M29 33Q37 26 56 28L39 33Z", "#4f5972") +
      face(mood, 47) +
      (race ? path("M37 18 43 8H51L45 18M49 18 55 8H63L57 18Z", amber) : "") +
      (bee
        ? path("M32 22 28 12H37L41 20 M59 20 63 12H72L68 22Z", voidInk)
        : ""),
  );
}
function probe(mood: Mood) {
  return shell(
    path("M50 30V11", "none", cream, 4) +
      ball(50, 10, 7, amber) +
      path("M12 51 3 33 3 60 12 69M88 51 97 33 97 60 88 69Z", sun) +
      capsule(12, 23, 76, 55, 15, amber) +
      capsule(17, 27, 66, 45, 11, voidInk) +
      face(mood, 46) +
      capsule(31, 78, 38, 9, 4, cream) +
      ball(50, 82, 5, amber),
  );
}
// Exported for comparison only. Unused studies are tree-shaken from the arcade bundle.
export function companionStudy(concept: number, index = 0) {
  const suit = suits[index] ?? suits[0],
    mood = moods[index] ?? moods[0];
  return concept === 0
    ? singularity(suit, mood)
    : concept === 1
      ? pilot(suit, mood)
      : probe(mood);
}
export function companion(index: number, expression?: Mood) {
  return singularity(
    suits[index] ?? suits[0],
    expression ?? moods[index] ?? moods[0],
  );
}
