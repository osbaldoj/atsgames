import type { Copy } from "../kit/core";
import type { Pen } from "./art";
export const W = 360,
  H = 408;
export const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));
export const dirs = ["right", "down", "left", "up"];
export const dx = [1, 0, -1, 0],
  dy = [0, 1, 0, -1];
export const buttons: [string, string][] = [
  ["left", "←"],
  ["up", "↑"],
  ["down", "↓"],
  ["right", "→"],
];
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export type Touch = "start" | "move" | "end" | "cancel" | "hover" | "alt";
export type Burst = {
  x: number;
  y: number;
  color: string;
  value: number;
  age: number;
};
export abstract class Round {
  score = 0;
  get displayedScore() {
    return this.score;
  }
  time = 0;
  active = false;
  over = false;
  won = false;
  status = "";
  hint = "";
  controls: [string, string][] = [];
  swipe = false;
  random: () => number;
  bursts: Burst[] = [];
  sound = (pitch: number) => {};
  constructor(
    public seed: number,
    public t: Copy,
    public accent: string,
  ) {
    this.random = random(seed);
  }
  pick(n: number) {
    return Math.floor(this.random() * n);
  }
  hit(n: number, x: number, y: number, color = this.accent) {
    this.score += n;
    this.bursts.push({ x, y, color, value: n, age: 0 });
    this.sound(n ? Math.min(980, 370 + n * 2) : 220);
  }
  end(won = false) {
    this.won = won;
    this.over = true;
    this.sound(won ? 950 : 115);
  }
  key(action: string) {}
  pointer(type: Touch, x: number, y: number) {}
  step(dt: number, horizontal: number, vertical: number) {}
  abstract paint(c: Pen): void;
  snapshot(): object {
    return {};
  }
}
