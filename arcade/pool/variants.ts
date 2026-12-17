import { ball, rack, W, H, R, D } from "./physics";
export const variants = ["eight", "nine", "rotation"] as const;
export type Variant = (typeof variants)[number];
export const disciplines = {
  eight: {
    number: 8,
    name: ["8-Ball", "Bola 8"],
    goal: [
      "Clear your group, then pot the 8.",
      "Vacía tu grupo y después emboca la 8.",
    ],
  },
  nine: {
    number: 9,
    name: ["9-Ball", "Bola 9"],
    goal: [
      "Hit the lowest ball first. A legal 9 wins, even in a combination.",
      "Toca primero la menor. Emboca la 9 legalmente para ganar, incluso en combinación.",
    ],
  },
  rotation: {
    number: 15,
    name: ["Rotation", "Rotación"],
    goal: [
      "Hit the lowest first. Each ball scores its number. First to 61 wins.",
      "Toca primero la menor. Cada bola suma su número. Gana quien llegue a 61.",
    ],
  },
} as const;
export const targetScore = 61;
export function arrange(seed: number, variant: Variant) {
  const balls = rack(seed);
  if (variant === "eight") return balls;
  if (variant === "rotation") {
    for (const [id, at] of [
      [1, 1],
      [15, 5],
      [2, 11],
      [3, 15],
    ]) {
      const other = balls.find((b) => b.id === id)!;
      other.id = balls[at].id;
      balls[at].id = id;
    }
    return balls;
  }
  const order = balls.map((b) => b.id).filter((n) => n > 1 && n < 9);
  const diamond = [balls[0]];
  for (const [col, size] of [1, 2, 3, 2, 1].entries()) {
    for (let row = 0; row < size; row++) {
      const id = col === 0 ? 1 : col === 2 && row === 1 ? 9 : order.pop()!;
      diamond.push(
        ball(
          id,
          W * 0.75 + Math.sqrt(3) * (R + 0.03) * col,
          H * 0.5 + (row - (size - 1) / 2) * (D + 0.06),
        ),
      );
    }
  }
  return diamond;
}
