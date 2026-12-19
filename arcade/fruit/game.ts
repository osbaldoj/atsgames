import { rateLabel } from "../kit/rate";
import { landscape } from "./wide";
import type { Game, GameContext } from "../kit/core";
import { mountGame } from "./main";
import { markup, style } from "./shell";
import { Session, profile, today, type Profile } from "./session";
import type { send, ReplyMap } from "./bridge";

// Apply the arcade scale inside the shadow root without editing the iOS shell.
const arcadeType = `
  :host { font-family: Space, system-ui, sans-serif; font-weight: var(--weight-control); }
  .power strong, .power small, .tag { font-family: inherit; }
  .power small, p { font-weight: var(--weight-body); }
  #guide { font-weight: var(--weight-control); }
  b, strong, h1, h2, h3, .power strong, .tag, #lessonTitle, #finishLesson,
  .rankLine span:last-child { font-weight: var(--weight-emphasis); }
`;

const slot = "ats.fruit-merge.v1";
const rankingPath = "/games/fruit-merge/ranking";
function load(ctx: GameContext) {
  try {
    const data = localStorage.getItem(slot);
    if (data) return data;
  } catch {}
  const old = ctx.saved;
  if (
    !old.orchardRecord &&
    !old.orchardHarvest &&
    !old.orchardHigh &&
    !old.orchardDaily
  )
    return "";
  const player = {
    ...profile(),
    best: old.orchardRecord || 0,
    total: old.orchardHarvest || 0,
    theme: old.orchardSkin || 0,
    dailyBest: old.orchardDay === today() ? old.orchardHigh || 0 : 0,
  };
  return JSON.stringify({
    v: 1,
    player,
    session: Session.fresh(!!old.orchardDaily).snapshot(),
    settled: false,
  });
}

function webBridge(ctx: GameContext, signal: AbortSignal): typeof send {
  async function request(
    op: keyof ReplyMap,
    data: Record<string, string> = {},
  ) {
    switch (op) {
      case "boot":
        return {
          lang: ctx.t("en", "es") === "es" ? "es" : navigator.language,
          reduced: ctx.reducedMotion,
          beta: false,
          save: load(ctx),
        };
      case "ranking": {
        const r = await fetch(rankingPath, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: data.body,
          credentials: "same-origin",
          cache: "no-store",
          signal,
        });
        if (!r.ok) throw Error("Ranking unavailable");
        return r.json();
      }
      case "save": {
        localStorage.setItem(slot, data.save);
        const {
          player: p,
          session,
        }: { player: Profile; session: ReturnType<Session["snapshot"]> } =
          JSON.parse(data.save);
        const stats = {
          orchardRecord: p.best,
          orchardHarvest: p.total,
          orchardDay: p.day,
          orchardHigh: p.dailyBest,
          orchardSkin: p.theme,
          orchardDaily: +session.board.daily,
          best: Math.max(ctx.saved.best || 0, p.best),
        };
        if (
          Object.entries(stats).some(([id, value]) => ctx.saved[id] !== value)
        )
          ctx.save(stats);
        return true;
      }
      case "document":
        if (
          ["privacy", "support"].includes(data.page) &&
          /^[a-z]{2}$/.test(data.language)
        ) {
          window.open(
            "/fruit-merge/" + data.language + "/" + data.page + "/",
            "_blank",
            "noopener,noreferrer",
          );
          return true;
        }
        return false;
      case "tap":
        navigator.vibrate?.(8);
        return true;
      case "store":
        return {};
      default:
        throw Error("Unsupported platform action");
    }
  }
  return request as typeof send;
}
export async function create(ctx: GameContext): Promise<Game> {
  const host = document.createElement("div");
  host.id = "fruit-merge";
  const scope = new AbortController();
  const root = host.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(style + landscape + arcadeType);
  root.adoptedStyleSheets = [sheet];
  root.innerHTML = markup;
  // WebKit can leave :has() styles stale on siblings of a replaced subtree
  // inside a shadow root. Reflect only menu swaps on the landscape dialog.
  const actions = root.getElementById("actions")!;
  const panel = root.querySelector("section")!;
  const dialogLayout = new MutationObserver(() => {
    panel.classList.toggle(
      "pickingAlias",
      !!actions.querySelector(".aliasPreview"),
    );
  });
  dialogLayout.observe(actions, { childList: true });
  scope.signal.addEventListener("abort", () => dialogLayout.disconnect(), {
    once: true,
  });
  ctx.hud.replaceChildren(host);
  const full = document.getElementById("full");
  const game = await mountGame(root, webBridge(ctx, scope.signal), {
    quit: () => ctx.quit?.(),
    rating: ctx.rate && [rateLabel(ctx.t), ctx.rate],
    activity: ctx.activity && [ctx.t("Play time", "Mi tiempo"), ctx.activity, "plain"],
    round: ctx.round,
    fullscreen:
      full && document.fullscreenEnabled ? () => full.click() : undefined,
    tone: (hz, duration) => ctx.audio.tone(hz, hz, duration, 0.09, "sine"),
  });
  host.addEventListener("keydown", (e) => {
    if (root.activeElement instanceof HTMLSelectElement && e.key !== "Escape")
      e.stopPropagation();
  });
  const input = ctx.input;
  return {
    start: game.resize,
    resize: game.resize,
    pause: game.suspend,
    back: game.back,
    suspend() {
      game.suspend();
      return true;
    },
    resume() {},
    draw() {},
    update(dt) {
      const h = +input.tap("right") - +input.tap("left");
      const step = h || +input.tap("down") - +input.tap("up");
      const axis =
        input.axisX ||
        Number(input.down("right")) - Number(input.down("left")) ||
        h;
      const accept = input.tap("boost") || input.tap("ok"),
        upgrade = input.tap("secondary"),
        remove = input.tap("use");
      if (axis || step || accept || upgrade || remove)
        game.controls(
          axis * dt * 285 * ctx.sensitivity,
          step,
          accept,
          upgrade,
          remove,
        );
    },
    canChallenge: () => false,
    snapshot: game.snapshot,
    destroy() {
      scope.abort();
      game.dispose();
      host.remove();
    },
  };
}
