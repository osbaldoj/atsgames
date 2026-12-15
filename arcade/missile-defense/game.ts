import { mount } from "../quick/runtime";
import { Defense } from "./rules";
import { draw } from "./view";
import { lunarSky } from "./sky";
import type { GameContext } from "../kit/core";
import type { Pen } from "../quick/art";

export class Play extends Defense {
  private sky?: HTMLCanvasElement;
  reduced = false;
  paint(c: Pen) {
    draw(c, this, (this.sky ??= lunarSky()), this.reduced);
  }
}
export async function create(ctx: GameContext) {
  const play = new Play(ctx.seed, ctx.t, "#64eadd");
  play.reduced = ctx.reducedMotion;
  return mount(ctx, play);
}
