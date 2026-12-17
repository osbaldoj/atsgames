import type { Preference } from "./language";
import { Basket, orchard as O, dailySeed, type Effect } from "./sim";

export const rules = {
  uses: 5,
  interval: 60,
  settle: O.grace + 0.25,
  step: 1 / 60,
  lastSmall: O.maxTierAtDrop,
};
export const today = () => Math.floor(Date.now() / 86400000);
export type Run = { score: number; merges: number; drops: number; day: number };
export function runOf({ score, merges, drops }: Basket): Run {
  return { score, merges, drops, day: today() };
}
export const profile = () => ({
  tutorialDone: false,
  upgradeHintSeen: false,
  language: "auto" as Preference,
  best: 0,
  bestRun: undefined as Run | undefined,
  day: today(),
  dailyBest: 0,
  total: 0,
  theme: 0,
  sound: true,
  haptics: true,
});
export type Profile = ReturnType<typeof profile>;
export type Choice = { kind: "type"; tier: number } | { kind: "revive" };
export function matches(choice: Choice, tier: number) {
  return choice.kind === "revive"
    ? tier <= rules.lastSmall
    : tier === choice.tier;
}
export class Session {
  // A single, non-recursive checkpoint. Never include the previous checkpoint.
  private beforeDrop?: ReturnType<Basket["snapshot"]>;
  private rewound = false;
  get assisted() {
    return this.rewound || this.used > 0 || this.revived;
  }
  get canUndo() {
    return (
      !this.board.daily &&
      !!this.beforeDrop &&
      this.beforeDrop.drops + 1 === this.board.drops
    );
  }
  drop() {
    if (!this.board.ready) return false;
    const before = this.board.daily ? undefined : this.board.snapshot();
    if (!this.board.release()) return false;
    this.beforeDrop = before;
    return true;
  }
  finishTurn() {
    this.beforeDrop = undefined;
  }
  // Preview only. The live session remains untouched until the grant is accepted.
  undoPlan() {
    if (!this.canUndo || !this.beforeDrop) return null;
    const next = Session.restore({
      ...this.snapshot(),
      board: this.beforeDrop,
      beforeDrop: undefined,
      rewound: true,
    });
    return next;
  }
  used = 0;
  revived = false;
  availableAt = 0;
  constructor(
    public board: Basket,
    public day = today(),
  ) {}
  static fresh(daily: boolean, emit?: (e: Effect) => void) {
    const day = today();
    const seed = daily
      ? dailySeed(day)
      : crypto.getRandomValues(new Uint32Array(1))[0];
    return new Session(new Basket(seed, daily, emit), day);
  }
  snapshot() {
    return {
      board: this.board.snapshot(),
      day: this.day,
      used: this.used,
      revived: this.revived,
      availableAt: this.availableAt,
      ...(this.beforeDrop ? { beforeDrop: this.beforeDrop } : {}),
      ...(this.rewound ? { rewound: true } : {}),
    };
  }
  static restore(
    data: ReturnType<Session["snapshot"]>,
    emit?: (e: Effect) => void,
  ) {
    if (!Number.isInteger(data.used) || data.used < 0 || data.used > rules.uses)
      throw Error("Invalid save");
    const s = new Session(Basket.restore(data.board, emit), data.day);
    s.used = data.used;
    s.revived = data.revived;
    s.availableAt = data.availableAt;
    s.rewound = data.rewound === true;
    const before = data.beforeDrop;
    if (
      !s.board.daily &&
      before &&
      !before.daily &&
      !before.finished &&
      before.drops + 1 === s.board.drops &&
      before.merges <= s.board.merges &&
      before.time <= s.board.time &&
      before.score <= s.board.score
    ) {
      // An invalid optional checkpoint must never invalidate the current save.
      try {
        const previous = Basket.restore(before);
        if (previous.ready) s.beforeDrop = previous.snapshot();
      } catch {}
    }
    return s;
  }
  get left() {
    return rules.uses - this.used;
  }
  get wait() {
    return Math.max(0, Math.ceil(this.availableAt - this.board.time - 1e-8));
  }
  // Compute the complete outcome on an independent board before requesting a video.
  plan(choice: Choice, premium = false) {
    const b = this.board,
      revive = choice.kind === "revive";
    if (b.daily || this.left <= 0 || revive !== b.finished || !b.drops)
      return null;
    if (revive ? this.revived : !premium && this.wait > 0) return null;
    const next = Session.restore(this.snapshot()),
      copy = next.board;
    copy.fruits = copy.fruits.filter((f) => !matches(choice, f.tier));
    if (copy.fruits.length === b.fruits.length) return null;
    copy.finished = false;
    copy.combo = copy.clock = copy.danger = 0;
    for (let i = 0; i < Math.ceil(rules.settle / rules.step); i++)
      copy.step(rules.step);
    if (copy.finished || copy.danger > 0) return null;
    // Harvest and revival change the board independently of a throw.
    next.finishTurn();
    next.used++;
    next.revived ||= revive;
    next.availableAt = copy.time + rules.interval;
    return next;
  }
}
