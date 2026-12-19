import { linkDevices } from "./link";
import { scoreCard, prepareFile, downloadCard } from "./score-card";
import { picker, readAlias } from "./aliases.mjs";
import { Tutorial } from "./tutorial";
import {
  catalog,
  count,
  format,
  languageControl,
  preference,
  resolveLanguage,
  type Strings,
} from "./language";
import { createPowers } from "./powers";
import { Basket, orchard as O, type Effect } from "./sim";
import { View, fruit, type Layout } from "./art";
import {
  Session,
  profile,
  rules,
  runOf,
  today,
  matches,
  type Choice,
} from "./session";
import {
  type send as nativeSend,
  enableAudio,
  tone as nativeTone,
  type Store,
} from "./bridge";
import { Rankings, boards, type Board, type Entry } from "./rankings";
type WebHost = {
  rating?: [string, () => void];
  activity?: [string, () => void, string];
  quit: () => void;
  round?: (state: "play" | "pause" | "end" | "reset") => void;
  fullscreen?: () => void;
  tone: typeof nativeTone;
};
export async function mountGame(
  root: Document | ShadowRoot,
  send: typeof nativeSend,
  web?: WebHost,
) {
  const html =
    root instanceof Document
      ? root.documentElement
      : (root.host as HTMLElement);
  const tone = web?.tone ?? nativeTone;
  let disposed = false;
  const scope = new AbortController();
  const schedule = (cb: FrameRequestCallback) =>
    requestAnimationFrame((time) => {
      if (!disposed) cb(time);
    });
  const ranks = new Rankings(
    (body) => send("ranking", { body }),
    () => {
      if (!disposed) save();
    },
    () => player,
  );
  let screen = 0;
  const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
    root.getElementById(id) as T;
  const canvas = (id: string) => $<HTMLCanvasElement>(id);
  const btn = (id: string) => $<HTMLButtonElement>(id);
  const words = (id: string, value: string) => {
    if ($(id).textContent !== value) $(id).textContent = value;
  };
  const scene = canvas("scene"),
    ctx = scene.getContext("2d")!,
    ladder = canvas("ladder"),
    portrait = canvas("portrait");
  type Stage =
    | "practice"
    | "play"
    | "pick"
    | "menu"
    | "over"
    | "waiting"
    | "reward";

  const boot = await send("boot");
  const view = new View(ctx, boot.reduced);
  let player = profile(),
    store: Store = {},
    stage: Stage = "play",
    selected = -1,
    drag: number | null = null;
  let session: Session,
    layout: Layout,
    frameTime = 0,
    acc = 0,
    toastID = 0;
  let finishedDay = -1;
  let settled = false,
    dirty = false,
    saveAt = 0,
    lastWait = -1,
    choosing: Session | null = null;
  const premium = () => store.premium === "yes";
  const direct = () => !!web || premium();
  const undoEnabled = !!web || boot.undoEnabled !== false;
  const mayUndo = () => undoEnabled && !tutorial && !settled && session.canUndo;
  let tutorial: Tutorial | null = null;
  const mainElement = root.querySelector("main")!;
  const board = () => tutorial?.session.board ?? session.board;
  const notify = (s: string) => {
    words("toast", s);
    $("toast").hidden = false;
    clearTimeout(toastID);
    toastID = window.setTimeout(() => ($("toast").hidden = true), 2400);
  };
  const effect = (e: Effect) => {
    if (e.type === "bounce") return;
    view.add(e);
    if (e.type === "merge") {
      if (!tutorial) player.total++;
      if (player.sound)
        tone(Math.min(1250, 290 * 1.12 ** (e.tier + e.combo)), 0.26);
      if (e.tier === O.radii.length - 1) notify(l.watermelon);
    } else if (player.sound)
      tone(e.type === "warning" ? 155 : e.type === "drop" ? 240 : 650);
    if (player.haptics && e.type !== "warning")
      void send("tap", { kind: e.type });
    dirty = true;
  };
  function peaks(s: Session, p: typeof player) {
    if (s.board.daily) {
      if (s.day === p.day) p.dailyBest = Math.max(p.dailyBest, s.board.score);
    } else if (s.board.score > p.best) {
      p.best = s.board.score;
      p.bestRun = runOf(s.board);
    }
  }
  function encode(s = session, p = player) {
    peaks(s, p);
    return JSON.stringify({
      v: 1,
      player: p,
      settled,
      finishedDay,
      ranks: ranks.state,
      session: s.snapshot(),
    });
  }
  function save() {
    if (disposed || stage === "waiting") return;
    dirty = false;
    saveAt = session.board.time + 1;
    void send("save", { save: encode() }).catch(() => notify(l.saveFail));
  }
  let restored = false;
  try {
    const data = JSON.parse(boot.save);
    if (data.v !== 1) throw Error();
    player = { ...player, ...data.player };
    session = Session.restore(data.session, effect);
    peaks(session, player);
    ranks.restore(data.ranks);
    restored = true;
    settled = data.settled === true;
    finishedDay = data.finishedDay ?? -1;
  } catch {
    session = Session.fresh(false, effect);
  }
  let l: Strings,
    powers: ReturnType<typeof createPowers>,
    dailyGoal: string,
    numberFormat: Intl.NumberFormat;
  function applyLanguage() {
    player.language = preference(player.language);
    const code = resolveLanguage(player.language, boot.lang);
    const rtl = code === "ar";
    html.lang = code;
    html.dir = rtl ? "rtl" : "ltr";
    l = catalog[code];
    numberFormat = new Intl.NumberFormat(code);
    dailyGoal = format(l.goal, { score: O.dailyGoal, drops: O.dailyDrops });
    powers = createPowers(btn("harvest"), btn("ripen"), l, rtl);
    $("toast").hidden = true;
  }
  applyLanguage();
  const number = (n: number) => numberFormat.format(n);
  const merges = (n: number) => count(n === 1 ? l.merge : l.merges, n);
  const points = (n: string) => format(l.points, { n });
  const activeTheme = () => (player.theme < O.unlock.length ? player.theme : 0);
  function resize() {
    const w = innerWidth,
      h = innerHeight,
      d = Math.min(devicePixelRatio, 3);
    scene.width = w * d;
    scene.height = h * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const r = $("play").getBoundingClientRect(),
      high = r.top + 54;
    const scale = Math.min(
      (w - 38) / O.width,
      (r.bottom - high - 4) / (O.floor + 24),
    );
    layout = {
      wide: false,
      scale,
      left: (w - O.width * scale) / 2,
      top: high + (r.bottom - high - 4 - (O.floor + 24) * scale) / 2,
    };
    if (web && w >= 620 && w > h * 1.17) {
      const margin = Math.min(w * 0.31, Math.max(194, w * 0.23));
      const fit = Math.min(
        (w - 2 * margin - 26) / O.width,
        (h - 38) / (O.floor + 24),
        2.35,
      );
      layout = {
        wide: true,
        scale: fit,
        left: (w - O.width * fit) / 2,
        top: (h - (O.floor + 24) * fit) / 2,
      };
    }
    if (!ladder.hidden) {
      const width = ladder.clientWidth,
        height = ladder.clientHeight;
      ladder.width = width * d;
      ladder.height = height * d;
      const c = ladder.getContext("2d")!;
      c.scale(d, d);
      O.radii.forEach((_, i) =>
        fruit(
          c,
          i,
          ((i + 0.5) * width) / O.radii.length,
          height * 0.54,
          Math.min(height * 0.38, width / 26) * (0.68 + 0.032 * i),
        ),
      );
    }
    draw();
  }
  function draw() {
    if (!layout) return;
    const b = board();
    view.draw(b, innerWidth, innerHeight, layout, activeTheme(), b.time, l);
    if (tutorial) tutorial.draw(ctx, layout);
    if (stage === "pick") {
      ctx.save();
      ctx.translate(layout.left, layout.top);
      ctx.scale(layout.scale, layout.scale);
      for (const f of b.fruits) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r + 1, 0, Math.PI * 2);
        if (f.tier === selected) {
          ctx.lineWidth = 7;
          ctx.strokeStyle = "#402038";
          ctx.stroke();
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = "#fff568";
          ctx.stroke();
        } else if (selected >= 0) {
          ctx.fillStyle = "#2e134252";
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
  function hud() {
    const undo = btn("undo");
    undo.hidden =
      !undoEnabled || !!tutorial || board().daily || stage !== "play";
    undo.disabled = !mayUndo();
    undo.classList.toggle("rewarded", !web);
    undo.ariaLabel = l.undo;
    undo.title = (web ? l.undo : l.undoVideo) + " · " + l.assisted;
    if (tutorial) {
      const selecting = tutorial.selecting;
      $("tools").hidden = selecting || tutorial.complete;
      $("selection").hidden = !selecting;
      ladder.hidden = selecting;
      words("hint", "");
      powers(tutorial.session, premium(), true, !!web);
      tutorial.render(direct());
      return;
    }
    const b = board(),
      pick = stage === "pick";
    peaks(session, player);
    words("score", number(b.score));
    words("best", number(b.daily ? player.dailyBest : player.best));
    words("record", b.daily ? l.today : l.best);
    words("points", l.score);
    words("mode", b.daily ? l.daily : l.classic);
    words(
      "badge",
      b.daily
        ? count(
            O.dailyDrops - b.drops === 1 ? l.shot : l.shots,
            O.dailyDrops - b.drops,
          )
        : b.combo > 1 && b.clock > 0
          ? "×" + b.combo
          : "",
    );
    words("hint", !pick && !b.drops ? (b.daily ? dailyGoal : l.aim) : "");
    powers(session, premium(), stage === "play", !!web);
    btn("pause").ariaLabel = l.pause;
    btn("mode").disabled = pick;
    $("selection").hidden = !pick;
    $("tools").hidden = pick;
    ladder.hidden = pick;
    if (pick) {
      const n = b.fruits.filter((f) => f.tier === selected).length;
      words(
        "selected",
        selected < 0
          ? l.choose
          : l.fruits[selected] +
              " × " +
              n +
              (choosing ? " · " + l.all : " · " + l.unsafe),
      );
      words("cancel", l.cancel);
      words("collect", direct() ? l.remove : "▶ " + l.removeVideo);
      btn("collect").disabled = !choosing;
    }
  }
  function change(next: Stage) {
    drag = null;
    stage = next;
    web?.round?.(next === "play" || next === "pick" ? "play" : "pause");
    $("modal").hidden =
      next === "play" || next === "pick" || next === "practice";
    mainElement.classList.toggle("practice", !!tutorial);
    $("lessonBar").hidden = !tutorial;
    hud();
    resize();
  }
  type Action = [string, () => void, string?];
  function dialog(
    next: Stage,
    title: string,
    message: string,
    actions: (Action | Action[])[],
    icons: number[] = [1, 10, 4],
  ) {
    screen++;
    change(next);
    const panel = root.querySelector("section")!;
    panel.classList.remove("sharing");
    panel.scrollTop = 0;
    words("title", title);
    words("subtitle", message);
    const c = portrait.getContext("2d")!;
    c.clearRect(0, 0, portrait.width, portrait.height);
    const step = portrait.width / (icons.length + 1);
    icons.forEach((id, i) =>
      fruit(
        c,
        id,
        step * (i + 1),
        135,
        icons.length === 3 && i === 1 ? 92 : Math.min(65, step * 0.5),
        (i % 2 ? 1 : -1) * 0.12,
      ),
    );
    const action = ([label, handler, style = ""]: Action) => {
      const button = document.createElement("button");
      button.textContent = label;
      button.className = style;
      button.onclick = handler;
      return button;
    };
    $("actions").replaceChildren(
      ...actions.map((row) => {
        if (typeof row[0] === "string") return action(row as Action);
        const line = document.createElement("div");
        line.className = "row";
        line.append(...(row as Action[]).map(action));
        return line;
      }),
    );
  }
  function startTutorial(replay: boolean) {
    $("toast").hidden = true;
    view.advance(1);
    tutorial = new Tutorial(l, effect, replay, root);
    words("lessonRescue", "");
    change("practice");
  }
  function refreshTutorial() {
    if (!tutorial) return;
    words(
      "lessonRescue",
      tutorial.complete ? format(l.teachRescue, { uses: rules.uses }) : "",
    );
    hud();
    resize();
  }
  function endTutorial() {
    if (!tutorial) return;
    const replay = tutorial.replay;
    tutorial.clear();
    tutorial = null;
    player.tutorialDone = true;
    mainElement.classList.remove("aiming");
    acc = 0;
    view.advance(1);
    if (replay) menu();
    else resume();
  }
  function resume() {
    selected = -1;
    choosing = null;
    change("play");
    save();
  }
  function start(daily: boolean) {
    web?.round?.("reset");
    if (player.day !== today()) {
      player.day = today();
      player.dailyBest = 0;
    }
    settled = false;
    session = Session.fresh(daily, effect);
    view.advance(1);
    resume();
  }
  function confirmNew(daily: boolean) {
    if (!board().drops || board().finished) {
      start(daily);
      return;
    }
    const challenge = daily && !board().daily;
    dialog(
      "menu",
      challenge ? l.daily : l.restartTitle,
      (challenge ? dailyGoal + ".\n" : "") + l.loss,
      [
        [l.keep, resume, "green"],
        [challenge ? l.playChallenge : l.newGame, () => start(daily)],
      ],
    );
  }
  function chooseAlias(id: Board, back: () => void) {
    const joining = !ranks.state.enabled;
    const next = picker(html.lang, ranks.state.alias);
    let choice = (joining && readAlias(ranks.state.alias)) || next();
    const preview = document.createElement("bdi");
    preview.className = "aliasPreview";
    preview.setAttribute("aria-live", "polite");
    const render = () => {
      preview.lang = choice.language;
      preview.textContent = choice.name;
    };
    const cancel = () => (joining ? back() : rankings(id, back));
    const show = (failed = false) => {
      dialog(
        "menu",
        l.publicAlias,
        [joining ? l.share : l.renameHint, failed ? l.offline : ""]
          .filter(Boolean)
          .join("\n"),
        [
          [l.acceptAlias, accept, "green acceptAlias"],
          [
            l.reroll,
            () => {
              choice = next();
              render();
            },
            "reroll",
          ],
          ...(joining
            ? [
                [
                  l.policy,
                  () => void openDocument("privacy"),
                  "plain",
                ] as Action,
              ]
            : []),
          [l.back, cancel],
        ],
      );
      render();
      $("actions").prepend(preview);
    };
    const accept = async () => {
      dialog("waiting", l.publicAlias, "…", []);
      const ticket = screen;
      try {
        await ranks.choose(choice);
        if (disposed || ticket !== screen) return;
        if (joining && settled && finishedDay === today())
          ranks.record(session);
        rankings(joining && player.best > 0 ? "classic" : id, back);
        save();
      } catch {
        if (!disposed && screen === ticket) show(true);
      }
    };
    show();
  }
  function pairDevices(back: () => void) {
    let ticket = screen;
    linkDevices(
      ranks,
      !!web,
      l,
      (message, actions, waiting) => {
        dialog(waiting ? "waiting" : "menu", l.linkDevices, message, actions);
        ticket = screen;
        return $("actions");
      },
      () => !disposed && screen === ticket,
      back,
      () => rankings("classic", back),
    );
  }
  function rankings(id: Board, back: () => void) {
    if (!ranks.state.enabled) return chooseAlias(id, back);
    const names = { classic: l.allTime, weekly: l.weekly, daily: l.daily };
    const tabs: Action[] = boards.map((key) => [
      names[key],
      () => rankings(key, back),
    ]);
    const leave: Action = [
      l.leave,
      () => {
        ranks.disable();
        back();
      },
      "plain",
    ];
    dialog("menu", "🏆 " + l.ranking, "…", [
      tabs,
      [l.back, back, "green"],
      [l.changeAlias, () => chooseAlias(id, back), "changeAlias"],
      ...(id === "classic"
        ? shareActions(() => rankings(id, back), false)
        : []),
      [l.linkDevices, () => pairDevices(back), "linkDevices"],
      leave,
    ]);
    const ticket = screen;
    const link = $("actions").querySelector<HTMLButtonElement>(".linkDevices")!;
    link.disabled = true;
    const bar = $("actions").firstElementChild!;
    bar.className = "rankTabs";
    Array.from(bar.children).forEach((el, i) =>
      el.setAttribute("aria-pressed", String(boards[i] === id)),
    );
    const list = document.createElement("div");
    list.className = "rankList";
    list.setAttribute("aria-live", "polite");
    bar.after(list);
    const row = (entry: Entry) => {
      const el = document.createElement("div");
      el.className = "rankLine" + (entry.me ? " mine" : "");
      const rank = document.createElement("span"),
        name = document.createElement("bdi"),
        score = document.createElement("span");
      rank.textContent =
        entry.rank <= 3
          ? ["🥇", "🥈", "🥉"][entry.rank - 1]
          : "#" + number(entry.rank);
      name.textContent = entry.name;
      if (entry.me) {
        const you = document.createElement("small");
        you.dir = html.dir;
        you.textContent = " · " + l.you;
        name.append(you);
      }
      score.textContent = number(entry.score);
      el.append(rank, name, score);
      return el;
    };
    void ranks
      .sync(id)
      .then((result) => {
        if (disposed || ticket !== screen || !result) return;
        words(
          "subtitle",
          l.you +
            " · " +
            "\u2068" +
            result.name +
            "\u2069" +
            (result.own ? "  #" + number(result.own.rank) : ""),
        );
        link.disabled = !!result.linked;
        if (result.linked) link.textContent = "✓ " + l.linked;
        if (!result.rows.length) list.textContent = l.empty;
        for (const entry of result.rows) list.append(row(entry));
        if (result.own && !result.rows.some((e) => e.me))
          list.after(row(result.own));
      })
      .catch(() => {
        if (disposed || ticket !== screen) return;
        words("subtitle", l.offline);
        const retry = document.createElement("button");
        retry.textContent = l.retry;
        retry.onclick = () => rankings(id, back);
        list.replaceChildren(retry);
      });
  }
  function shareActions(back: () => void, daily = board().daily): Action[] {
    const best = daily
      ? player.day === today()
        ? player.dailyBest
        : 0
      : player.best;
    if (!best) return [];
    const preview = () => {
      const card = scoreCard(
        {
          score: number(best),
          daily,
          theme: player.theme,
          rtl: html.dir === "rtl",
        },
        l,
      );
      const share = async () => {
        try {
          if (!web) {
            const png = card.toDataURL("image/png").split(",")[1];
            if (!(await send("shareImage", { png })))
              throw Error("Share unavailable");
          } else if (file) await navigator.share({ files: [file] });
        } catch (error) {
          if ((error as Error).name !== "AbortError") notify(l.shareError);
        }
      };
      let file: File | undefined;
      dialog("menu", l.shareBest, "", [
        [l.shareImage, () => void share(), "green sendCard"],
        ...(web
          ? [
              [
                l.downloadImage,
                () => {
                  if (file) downloadCard(file);
                },
                "downloadCard",
              ] as Action,
            ]
          : []),
        [l.back, back, "plain"],
      ]);
      const ticket = screen;
      root.querySelector("section")!.classList.add("sharing");
      const actions = $("actions");
      actions.prepend(card);
      if (!web) return;
      const sendButton = actions.querySelector<HTMLButtonElement>(".sendCard")!;
      const download =
        actions.querySelector<HTMLButtonElement>(".downloadCard")!;
      sendButton.disabled = download.disabled = true;
      // Prepare the file before the second tap to preserve Safari's user activation.
      void prepareFile(card, best)
        .then((result) => {
          if (disposed || ticket !== screen) return;
          file = result;
          download.disabled = false;
          if (
            navigator.canShare?.({ files: [file] }) &&
            typeof navigator.share === "function"
          )
            sendButton.disabled = false;
          else {
            sendButton.remove();
            download.classList.add("green");
          }
        })
        .catch(() => {
          if (!disposed && ticket === screen) notify(l.shareError);
        });
    };
    return [[l.shareBest, preview, "shareBest"]];
  }
  function trophy(back: () => void): Action {
    return [
      "🏆 " + l.ranking,
      () => rankings(board().daily ? "daily" : "classic", back),
      "champions",
    ];
  }
  function menu() {
    const b = board();
    const settingsAction: Action = [l.settings, settings];
    const helpAction: Action = [l.how, help, "plain"];
    const list: (Action | Action[])[] = [
      [l.continue, resume, "green"],
      [
        [l.restart, () => confirmNew(b.daily)],
        [b.daily ? l.classic : l.daily, () => confirmNew(!b.daily)],
      ],
      web?.rating ? [settingsAction, web.rating] : settingsAction,
      [l.tutorial, () => startTutorial(true)],
      trophy(menu),
      ...shareActions(menu),
      web?.activity ? [helpAction, web.activity] : helpAction,
    ];
    if (mayUndo()) list.splice(-1, 0, undoAction());
    if (web) {
      const exit: Action = ["‹ " + l.library, web.quit, "plain"];
      if (web.fullscreen) list.push([exit, ["⛶", web.fullscreen, "plain"]]);
      else list.push(exit);
    }
    dialog(
      "menu",
      "Fruit Merge",
      points(number(b.score)) +
        "  ·  " +
        merges(b.merges) +
        (session.assisted ? "\n" + l.assisted : ""),
      list,
    );
    save();
  }
  function help() {
    dialog(
      "menu",
      l.grow,
      format(l.help, { cost: O.sunCost }) +
        "\n\n" +
        format(l.assists, { uses: rules.uses }) +
        (direct() ? "" : " " + format(l.delay, { s: rules.interval })) +
        "\n\n" +
        (undoEnabled && !board().daily
          ? l.undo +
            " · " +
            l.undoHelp +
            (web ? "" : " " + l.undoVideo + ".") +
            "\n" +
            l.assisted +
            "\n\n"
          : "") +
        l.daily +
        " · " +
        dailyGoal,
      [[l.back, menu, "green"]],
    );
  }
  function settings() {
    const toggle = (key: "sound" | "haptics") => {
      player[key] = !player[key];
      save();
      settings();
    };
    const themes = O.unlock.filter((n) => player.total >= n).length;
    const actions: (Action | Action[])[] = [
      [
        l.orchard + " · " + (player.theme + 1) + "/" + themes,
        () => {
          player.theme = (player.theme + 1) % themes;
          save();
          settings();
        },
      ],
      [
        [l.sound + (player.sound ? " ✓" : " —"), () => toggle("sound")],
        [l.haptics + (player.haptics ? " ✓" : " —"), () => toggle("haptics")],
      ],
    ];
    actions.push([
      [l.policy, () => void openDocument("privacy"), "plain"],
      [
        web ? l.support : l.reportAd,
        () => void openDocument("support"),
        "plain",
      ],
    ]);
    if (boot.adPrivacy)
      actions.push([l.adPrivacy, () => void privacyOptions(), "plain"]);
    if (store.price && !premium())
      actions.push([
        l.noVideos + " · " + store.price,
        () => void commerce("buy"),
      ]);
    if (store.price || premium())
      actions.push([l.restore, () => void commerce("restore"), "plain"]);
    actions.push([l.back, menu, "green"]);
    dialog(
      "menu",
      l.myOrchard,
      merges(player.total) +
        (themes < O.unlock.length
          ? " · " + count(l.unlock, O.unlock[themes])
          : "") +
        (premium() ? " · Premium" : boot.beta ? "\n" + l.testVideos : ""),
      actions,
    );
    $("actions").prepend(
      languageControl(player.language, l, (value) => {
        player.language = value;
        applyLanguage();
        save();
        settings();
      }),
    );
  }
  async function openDocument(page: "privacy" | "support") {
    const opened = await send("document", {
      page,
      language: html.lang,
    }).catch(() => false);
    if (!opened) notify(l.documentFail);
  }
  async function privacyOptions() {
    dialog("waiting", l.adPrivacy, l.paused, []);
    const result = await send("adPrivacy").catch(() => "unavailable");
    if (result === "shown") {
      settings();
      return;
    }
    dialog(
      "menu",
      l.adPrivacy,
      result === "notRequired" ? l.noOptions : l.privacyFail,
      [[l.back, settings, "green"]],
    );
  }
  async function commerce(op: "buy" | "restore") {
    dialog("waiting", "Fruit Merge", l.apple, []);
    try {
      store = await send(op);
    } catch {
      notify(l.storeFail);
    }
    settings();
  }
  function undoAction(): Action {
    return ["↶ " + l.undo, requestUndo, "undo-action"];
  }
  function requestUndo() {
    if (
      !mayUndo() ||
      drag !== null ||
      !["play", "menu", "over"].includes(stage)
    )
      return;
    const origin = stage;
    const back = () => {
      if (origin === "over") over();
      else if (origin === "menu") menu();
      else change("play");
    };
    const original = session;
    const plan = session.undoPlan();
    if (!plan) return;
    let pending = false;
    const apply = async () => {
      if (pending || disposed || original !== session || !mayUndo()) return;
      pending = true;
      const nextPlayer = {
        ...player,
        total: Math.max(
          0,
          player.total - (original.board.merges - plan.board.merges),
        ),
      };
      if (!web) {
        // Always require this placement's earned callback, including in internal builds.
        const outcome = await requestVideo("undo", encode(plan, nextPlayer));
        if (disposed || original !== session || stage !== "waiting") return;
        if (outcome !== "earned") {
          back();
          notify(
            outcome === "cancelled"
              ? l.unused
              : outcome === "privacy"
                ? l.privacyFail
                : outcome === "saveError"
                  ? l.saveFail
                  : l.unavailable,
          );
          return;
        }
      }
      player = nextPlayer;
      session = Session.restore(plan.snapshot(), effect);
      acc = 0;
      lastWait = -1;
      frameTime = performance.now();
      view.advance(1);
      resume();
      notify(l.undone);
    };
    if (web) {
      void apply();
      return;
    }
    dialog(
      "menu",
      l.undo,
      l.undoHelp + "\n" + l.assisted,
      [
        ["▶ " + l.undoVideo, () => void apply(), "green"],
        [l.cancel, back],
      ],
      [plan.board.active],
    );
  }
  async function requestVideo(
    placement: "remove" | "revive" | "undo",
    next: string,
  ) {
    dialog("waiting", l.loading, l.paused, []);
    try {
      return await send("video", { placement, save: encode(), next });
    } catch {
      return "unavailable";
    }
  }
  function over() {
    const b = board(),
      choice: Choice = { kind: "revive" };
    const plan = session.plan(choice, premium());
    if (plan) {
      dialog(
        "over",
        l.rescue,
        points(number(b.score)) +
          " · " +
          count(l.rescueHelp, rules.lastSmall + 1) +
          "\n" +
          count(session.left === 1 ? l.last : l.cost, session.left),
        [
          [
            direct() ? l.revive : "▶ " + l.reviveVideo,
            () => void offer(choice, plan),
            "green",
          ],
          ...(mayUndo() ? [undoAction()] : []),
          [l.finish, results],
        ],
        Array.from({ length: rules.lastSmall + 1 }, (_, i) => i),
      );
      save();
    } else if (mayUndo()) {
      dialog("over", l.over, points(number(b.score)), [
        undoAction(),
        [l.finish, results],
      ]);
      save();
    } else results();
  }
  function results() {
    session.finishTurn();
    if (!settled) {
      finishedDay = today();
      web?.round?.("end");
    }
    if (!settled && ranks.state.enabled) {
      ranks.record(session);
      void ranks.sync().catch(() => {});
    }
    settled = true;
    const b = board();
    dialog(
      "over",
      b.victory ? l.won : l.over,
      points(number(b.score) + (b.daily ? " / " + O.dailyGoal : "")) +
        "\n" +
        merges(b.merges) +
        " · " +
        l.chain +
        " ×" +
        b.maxCombo +
        (session.assisted ? "\n" + l.assisted : ""),
      [
        [l.again, () => start(b.daily), "green"],
        [b.daily ? l.classic : l.daily, () => start(!b.daily)],
        ...(web?.rating ? [web.rating] : []),
        trophy(results),
        ...shareActions(results),
        ...(web ? [[l.library, web.quit, "plain"] as Action] : []),
      ],
    );
    save();
  }
  function pick() {
    selected = -1;
    choosing = null;
    change("pick");
    save();
  }
  async function offer(choice: Choice, plan: Session) {
    if (stage === "waiting") return;
    const nextPlayer = {
      ...player,
      total: player.total + plan.board.merges - board().merges,
    };
    const next = encode(plan, nextPlayer);
    let committed = false;
    const commit = () => {
      if (committed) return;
      committed = true;
      const old = board().snapshot();
      const removed = board().fruits.filter((f) =>
        matches(choice, f.tier),
      ).length;
      player = nextPlayer;
      session = Session.restore(plan.snapshot(), effect);
      change("reward");
      save();
      if (player.sound) tone(784, 0.32);
      const reveal = () =>
        dialog(
          "reward",
          choice.kind === "revive" ? l.revived : l.done,
          count(removed === 1 ? l.removedOne : l.removed, removed) +
            " · " +
            count(session.left === 1 ? l.leftOne : l.left, session.left),
          [[l.continue, resume, "green"]],
          choice.kind === "revive" ? [0, 1, 2, 3] : [choice.tier],
        );
      if (boot.reduced) {
        reveal();
        return;
      }
      const temp = Basket.restore(old);
      const picked = temp.fruits.filter((f) => matches(choice, f.tier));
      temp.fruits = temp.fruits.filter((f) => !matches(choice, f.tier));
      temp.finished = false;
      temp.danger = temp.clock = temp.combo = 0;
      $("modal").hidden = true;
      $("pause").setAttribute("disabled", "");
      btn("mode").disabled = true;
      const begin = performance.now();
      let steps = 0;
      const animate = (time: number) => {
        const progress = Math.min(1, (time - begin) / 900);
        while (steps < Math.floor((progress * rules.settle) / rules.step)) {
          temp.step(rules.step);
          steps++;
        }
        view.draw(
          temp,
          innerWidth,
          innerHeight,
          layout,
          activeTheme(),
          temp.time,
          l,
        );
        ctx.save();
        ctx.translate(layout.left, layout.top);
        ctx.scale(layout.scale, layout.scale);
        for (const f of picked) {
          const u = Math.min(1, progress * 1.3);
          if (u < 1)
            fruit(
              ctx,
              f.tier,
              f.x + (O.width * 0.25 - f.x) * u,
              f.y + (O.floor + 60 - f.y) * u - 150 * Math.sin(Math.PI * u),
              f.r * (1 - u * u),
              f.angle + u * 2,
            );
        }
        ctx.restore();
        if (progress < 1) schedule(animate);
        else {
          btn("pause").disabled = false;
          btn("mode").disabled = false;
          reveal();
        }
      };
      schedule(animate);
    };
    if (direct()) {
      commit();
      return;
    }
    const back = () => (choice.kind === "revive" ? over() : change("pick"));
    const outcome = await requestVideo(
      choice.kind === "revive" ? "revive" : "remove",
      next,
    );
    if (outcome === "earned" || outcome === "saveError") {
      commit();
      return;
    }
    if (outcome === "cancelled") {
      back();
      notify(l.unused);
      return;
    }
    const actions: Action[] = [[l.back, back]];
    if (boot.beta && outcome === "unavailable")
      actions.unshift([l.test, commit, "green"]);
    dialog(
      "menu",
      l.unavailable,
      outcome === "privacy" ? l.privacyFail + "\n" + l.unused : l.unused,
      actions,
    );
  }
  $("skip").onclick = endTutorial;
  $("finishLesson").onclick = endTutorial;
  $("pause").onclick = menu;
  $("undo").onclick = requestUndo;
  $("mode").onclick = () => confirmNew(!board().daily);
  $("harvest").onclick = () => {
    if (!tutorial) return pick();
    tutorial.choose();
    refreshTutorial();
  };
  $("cancel").onclick = () => {
    if (!tutorial) return resume();
    tutorial.cancel();
    refreshTutorial();
  };
  $("collect").onclick = () => {
    if (tutorial) {
      tutorial.confirm();
      view.advance(1);
      refreshTutorial();
      return;
    }
    if (choosing) void offer({ kind: "type", tier: selected }, choosing);
  };
  $("ripen").onclick = () => {
    if (tutorial) {
      tutorial.upgrade();
      refreshTutorial();
      return;
    }
    if (board().ripen()) {
      hud();
      save();
    }
  };
  if (!web)
    document.addEventListener(
      "pointerdown",
      () => {
        if (player.sound) enableAudio();
      },
      { signal: scope.signal },
    );
  scene.onpointerdown = (e) => {
    const x = (e.clientX - layout.left) / layout.scale,
      y = (e.clientY - layout.top) / layout.scale;
    if (tutorial?.selecting) {
      tutorial.select(x, y);
      refreshTutorial();
      return;
    }
    if (stage === "pick") {
      const f = board().fruits.find(
        (f) => Math.hypot(x - f.x, y - f.y) <= f.r + 1,
      );
      if (!f) return;
      selected = f.tier;
      choosing = session.plan({ kind: "type", tier: selected }, premium());
      hud();
      draw();
    } else if ((stage === "play" || tutorial?.aiming) && drag === null) {
      if (tutorial) mainElement.classList.add("aiming");
      drag = e.pointerId;
      scene.setPointerCapture(drag);
      board().point(x);
    }
  };
  scene.onpointermove = (e) => {
    if (drag === e.pointerId)
      board().point((e.clientX - layout.left) / layout.scale);
  };
  scene.onpointerup = (e) => {
    if (drag !== e.pointerId || (stage !== "play" && !tutorial?.aiming)) return;
    drag = null;
    board().point((e.clientX - layout.left) / layout.scale);
    release();
  };
  function release() {
    if (tutorial) {
      mainElement.classList.remove("aiming");
      tutorial.drop();
      refreshTutorial();
      return;
    }
    if (session.drop()) {
      hud();
      save();
    }
  }
  scene.onpointercancel = () => {
    drag = null;
    mainElement.classList.remove("aiming");
  };
  const suspend = () => {
    if (tutorial) {
      drag = null;
      mainElement.classList.remove("aiming");
      return;
    }
    if (stage === "play" || stage === "pick") menu();
    else save();
  };
  if (!web) {
    window.suspendGame = suspend;
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) suspend();
      },
      { signal: scope.signal },
    );
    window.addEventListener("resize", resize, { signal: scope.signal });
  }
  function frame(now: number) {
    const dt = Math.min(0.1, (now - frameTime) / 1000);
    frameTime = now;
    if (stage === "play" || stage === "practice") {
      const b = board(),
        prev = b.clock;
      if (tutorial?.selecting || tutorial?.complete) {
        acc = 0;
        schedule(frame);
        return;
      }
      acc += dt;
      while (acc >= rules.step && !b.finished) {
        b.step(rules.step);
        view.advance(rules.step);
        acc -= rules.step;
      }
      if (tutorial) {
        if (tutorial.advance()) hud();
        draw();
      } else if (b.finished) over();
      else {
        if (dirty || lastWait !== session.wait || (prev > 0 && !b.clock)) {
          dirty = false;
          lastWait = session.wait;
          hud();
        }
        if (
          !player.upgradeHintSeen &&
          b.canRipen &&
          !b.danger &&
          drag === null
        ) {
          player.upgradeHintSeen = true;
          notify(l.readyHint);
          save();
        }
        if (b.drops && b.time >= saveAt) {
          save();
          saveAt = b.time + (b.danger ? 1 : 4);
        }
        draw();
      }
    } else acc = 0;
    schedule(frame);
  }
  const retryScores = () => {
    if (ranks.state.enabled)
      void ranks
        .sync(ranks.state.linked ? "classic" : null)
        .then(() => {
          if (!disposed) hud();
        })
        .catch(() => {});
  };
  window.addEventListener("online", retryScores, { signal: scope.signal });
  retryScores();
  if (board().finished) {
    if (settled) results();
    else over();
  } else if (restored && board().drops) menu();
  else if (!player.tutorialDone && !board().daily) startTutorial(false);
  else resume();
  void send("store")
    .then((value) => {
      store = value;
      hud();
    })
    .catch(() => {});
  schedule(frame);

  function controls(
    axis: number,
    step: number,
    accept: boolean,
    upgrade: boolean,
    remove: boolean,
  ) {
    if (!$("modal").hidden) {
      const items = Array.from(
        $("actions").querySelectorAll<HTMLButtonElement>(
          "button:not(:disabled)",
        ),
      );
      if (!items.length) return;
      const i = items.findIndex((item) => item === root.activeElement);
      if (step)
        items[i < 0 ? 0 : (i + step + items.length) % items.length].focus();
      if (accept) items[Math.max(i, 0)].click();
      return;
    }
    if (tutorial && !tutorial.aiming) {
      if (accept || upgrade || remove) tutorial.proceed();
      if (tutorial.complete && $("finishLesson").hidden === false && accept)
        return endTutorial();
      refreshTutorial();
      return;
    }
    if (stage === "pick") {
      if (step || (accept && selected < 0)) {
        const types = Array.from(
          new Set(board().fruits.map((f) => f.tier)),
        ).sort((a, b) => a - b);
        if (!types.length) return;
        selected =
          types[
            (types.indexOf(selected) + (step || 1) + types.length) %
              types.length
          ];
        choosing = session.plan({ kind: "type", tier: selected }, premium());
        hud();
        draw();
      } else if (accept) btn("collect").click();
      return;
    }
    if (stage !== "play" && !tutorial?.aiming) return;
    if (axis) board().point(board().aim + axis);
    if (accept) release();
    else if (upgrade) btn("ripen").click();
    else if (remove) btn("harvest").click();
  }
  return {
    resize,
    suspend,
    controls,
    back() {
      if (tutorial) endTutorial();
      else if (stage === "pick") resume();
      else if (stage === "play") menu();
      else if (stage === "menu") {
        if (board().finished) results();
        else resume();
      }
      return true;
    },
    snapshot: () => ({
      ...board().snapshot(),
      stage,
      selected,
      theme: player.theme,
      bank: player.total,
    }),
    dispose() {
      disposed = true;
      screen++;
      scope.abort();
      view.dispose();
      clearTimeout(toastID);
      if (window.suspendGame === suspend) delete window.suspendGame;
    },
  };
}
