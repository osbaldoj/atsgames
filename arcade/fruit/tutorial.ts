import { orchard as O, type Effect } from "./sim";
import { Session } from "./session";
import type { Layout } from "./art";
import { format, type Strings } from "./language";

type Step =
  | "aim"
  | "fall"
  | "upgrade"
  | "remove"
  | "pick"
  | "confirm"
  | "complete";
const steps: Record<Step, { page: number; focus?: string }> = {
  aim: { page: 1 },
  fall: { page: 1 },
  upgrade: { page: 2, focus: "ripen" },
  remove: { page: 3, focus: "harvest" },
  pick: { page: 4 },
  confirm: { page: 4, focus: "collect" },
  complete: { page: 5, focus: "finishLesson" },
};
const pages = Math.max(...Object.values(steps).map((step) => step.page));

// A disposable board runs the same physics as Classic. No save or video bridge.
export class Tutorial {
  private step: Step = "aim";
  private retry = false;
  private readonly target;
  private readonly pairTier: number;
  private readonly sample: Session;
  private plan: Session | null = null;
  private readonly highlights: HTMLElement[];
  constructor(
    private strings: Strings,
    emit: (effect: Effect) => void,
    readonly replay: boolean,
    private root: Document | ShadowRoot = document,
  ) {
    this.sample = Session.fresh(false, emit);
    const board = this.sample.board;
    board.sunlight = O.sunCost - 1;
    this.target = board.fruits.find((f) => f.tier === board.active)!;
    board.point(O.width - this.target.x - this.target.r * 2);
    this.pairTier = board.active + 1;
    this.highlights = Array.from(
      this.root.querySelectorAll<HTMLElement>(
        "#tools button,#collect,#finishLesson",
      ),
    );
  }
  get session() {
    return this.step === "complete" && this.plan ? this.plan : this.sample;
  }
  get aiming() {
    return this.step === "aim";
  }
  get selecting() {
    return this.step === "pick" || this.step === "confirm";
  }
  get complete() {
    return this.step === "complete";
  }
  get falling() {
    return this.step === "fall";
  }
  private get b() {
    return this.sample.board;
  }
  proceed() {
    switch (this.step) {
      case "upgrade":
        return this.upgrade();
      case "remove":
        return this.choose();
      case "pick": {
        const f = this.b.fruits.find((f) => f.tier === this.pairTier);
        if (f) this.select(f.x, f.y);
        return;
      }
      case "confirm":
        return this.confirm();
    }
  }
  drop() {
    if (!this.aiming) return;
    // The ring is a forgiving drop zone. Misses leave the exercise ready for retry.
    this.retry = Math.abs(this.target.x - this.b.aim) > this.target.r * 1.6;
    if (this.retry) return;
    this.b.point(this.target.x);
    if (this.b.release()) this.step = "fall";
  }
  advance() {
    if (this.falling && this.b.merges > 0) {
      this.step = "upgrade";
      return true;
    }
    return false;
  }
  upgrade() {
    if (this.step === "upgrade" && this.b.ripen()) this.step = "remove";
  }
  choose() {
    if (this.step === "remove") this.step = "pick";
  }
  cancel() {
    if (this.selecting) {
      this.plan = null;
      this.step = "remove";
    }
  }
  select(x: number, y: number) {
    if (!this.selecting) return;
    const valid = this.b.fruits.some(
      (f) =>
        f.tier === this.pairTier && Math.hypot(x - f.x, y - f.y) <= f.r + 6,
    );
    if (!valid) return;
    this.plan = this.sample.plan({ kind: "type", tier: this.pairTier }, true);
    if (this.plan) this.step = "confirm";
  }
  confirm() {
    if (this.step === "confirm" && this.plan) this.step = "complete";
  }
  draw(ctx: CanvasRenderingContext2D, layout: Layout) {
    if (!this.aiming && !this.selecting) return;
    ctx.save();
    ctx.translate(layout.left, layout.top);
    ctx.scale(layout.scale, layout.scale);
    for (const f of this.b.fruits) {
      if (this.aiming ? f !== this.target : f.tier !== this.pairTier) continue;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r + 5, 0, 2 * Math.PI);
      ctx.strokeStyle = "#48243d";
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = this.plan ? "#9bff9b" : "#fff46b";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(f.x - 10, f.y - f.r - 26);
      ctx.lineTo(f.x, f.y - f.r - 15);
      ctx.lineTo(f.x + 10, f.y - f.r - 26);
      ctx.lineWidth = 9;
      ctx.strokeStyle = "#48243d";
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#fff46b";
      ctx.stroke();
    }
    ctx.restore();
  }
  render(premium: boolean) {
    const l = this.strings;
    const { page, focus } = steps[this.step];
    const titles = {
      aim: this.retry ? l.retryMatch : l.matchTitle,
      fall: l.matchTitle,
      upgrade: l.upgradeTitle,
      remove: l.removeTitle,
      pick: l.removeTitle,
      confirm: l.removeTitle,
      complete: l.grow,
    };
    const copy = {
      aim: l.matchText,
      fall: "",
      upgrade: format(l.teachUpgrade, { cost: O.sunCost }),
      remove: l.teachRemove,
      pick: l.teachPick,
      confirm: premium ? l.teachConfirm : l.teachVideo,
      complete: l.teachGoal,
    };
    const el = (id: string) => this.root.getElementById(id)!;
    el("guide").dataset.step = this.step;
    el("guide").hidden = this.falling;
    el("lessonTitle").textContent = titles[this.step];
    el("lessonText").textContent = copy[this.step];
    el("lessonProgress").textContent =
      l.tutorial + "  \u2066" + page + " / " + pages + "\u2069";
    el("skip").textContent = l.skip;
    el("skip").hidden = this.complete;
    el("finishLesson").textContent = this.replay ? l.back : l.playNow;
    el("finishLesson").hidden = !this.complete;
    el("harvest").toggleAttribute("disabled", this.step !== "remove");
    el("ripen").toggleAttribute("disabled", this.step !== "upgrade");
    for (const item of this.highlights)
      item.classList.toggle("spotlight", item.id === focus);
    if (this.selecting) {
      const n = this.b.fruits.filter((f) => f.tier === this.pairTier).length;
      el("selected").textContent = this.plan
        ? l.fruits[this.pairTier] + " × " + n + " · " + l.all
        : l.choose;
      el("cancel").textContent = l.cancel;
      el("collect").textContent = l.remove;
      el("collect").toggleAttribute("disabled", !this.plan);
    }
  }
  clear() {
    for (const item of this.highlights) item.classList.remove("spotlight");
    this.root.getElementById("guide")!.hidden = true;
    this.root.getElementById("finishLesson")!.hidden = true;
  }
}
