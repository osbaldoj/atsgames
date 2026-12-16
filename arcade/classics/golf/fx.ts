import type { GameContext } from "../../kit/core";
const scale = [330, 392, 440, 494, 587, 660, 784, 880];
export function effects(
  { audio, reducedMotion }: GameContext,
  root: HTMLElement,
) {
  function sound(type: "draw" | "undo" | "bad" | "card" | "hint", chain = 0) {
    const f = scale[Math.min(scale.length - 1, Math.max(0, chain - 1))];
    if (type === "card") {
      audio.noise(0.046, 0.11, 4200);
      audio.tone(f * 0.97, f, 0.14, 0.105, "triangle");
      if (chain >= 3) audio.tone(f * 1.5, f * 1.5, 0.12, 0.055, "sine", 0.055);
    } else if (type === "draw") {
      audio.noise(0.105, 0.16, 1700);
      audio.tone(305, 214, 0.09, 0.07, "triangle", 0.022);
    } else if (type === "undo") audio.tone(510, 275, 0.125, 0.085, "triangle");
    else if (type === "bad") audio.tone(177, 110, 0.13, 0.12, "triangle");
    else audio.tone(445, 670, 0.125, 0.07);
  }
  function flash(node: HTMLElement, bad = false) {
    if (reducedMotion) return;
    node.animate(
      bad
        ? [0, -5, 4, -3, 0].map((x) => ({
            transform: "translateX(" + x + "px)",
          }))
        : [
            { transform: "scale(1)" },
            { transform: "scale(1.12)", color: "#fff" },
            { transform: "scale(1)" },
          ],
      { duration: 270 },
    );
  }
  function burst() {
    if (reducedMotion) return;
    const area = root.querySelector<HTMLElement>(".g-burst")!;
    area.replaceChildren();
    for (let i = 0; i < 9; i++) {
      const spark = document.createElement("i");
      spark.textContent = i % 3 ? "•" : "✦";
      area.append(spark);
      const x = (i - 4) * 14,
        y = -32 - ((i * 17) % 32);
      const anim = spark.animate(
        [
          { opacity: 1, transform: "scale(.5)" },
          { opacity: 1, transform: "translate(" + x + "px," + y + "px)" },
          {
            opacity: 0,
            transform: "translate(" + x * 1.35 + "px," + (y + 32) + "px)",
          },
        ],
        { duration: 520, easing: "ease-out" },
      );
      anim.onfinish = anim.oncancel = () => spark.remove();
    }
  }
  return { sound, flash, burst };
}
