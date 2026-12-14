import { type GameContext } from "../kit/core";
import {
  classic,
  courses,
  dayUTC,
  personalKey,
  route,
  totalPar,
} from "./tours";
import {
  all,
  collection,
  latest,
  medals,
  modeName,
  modeOf,
  readRun,
  score,
  trails,
  worldIds,
  type Slot,
} from "./progress";
import { theme, titles, worlds, courseName } from "./worlds";
import { hex, icon, landscape, miniature, type Icon } from "./pictures";

export type Page =
  | "home"
  | "tours"
  | "map"
  | "world"
  | "preview"
  | "gear"
  | "stats"
  | "settings"
  | "help"
  | "reset"
  | "trio";
type Actions = {
  play: (slot: Slot, id: number, reset: boolean, teach?: boolean) => void;
  apply: () => void;
  resume: () => void;
  active: () => boolean;
  current: () => Slot;
};
export function clubhouse(ctx: GameContext, actions: Actions) {
  const { t, saved: s, input, audio, hud } = ctx;
  const panel = document.createElement("section");
  panel.id = "golfClub";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Voxel Golf");
  hud.append(panel);
  let page: Page = "home",
    world = 0,
    id = 0,
    selected = collection(s, t)[s.skin]?.unlocked ? s.skin : 0,
    reset: Slot = "classic",
    lastWorld = -1;
  const stack: { page: Page; scroll: number; key: string }[] = [];
  const btn = (act: string, label: string, g?: Icon, style = "", attr = "") =>
    `<button type="button" class="${style}" data-go="${act}" ${attr}>${g ? icon(g) : ""}<span>${label}</span></button>`;
  const sub = (a: string, b: string) => `${a}<small>${b}</small>`;
  const worldName = (n: number) => t(worlds[n][0], worlds[n][1]);
  const record = (n: number) => s[personalKey(n)];
  const field = (
    key: string,
    label: string,
    value: number,
    min = 0,
    max = 100,
  ) =>
    `<label class="vgRange">${label}<input type="range" min="${min}" max="${max}" value="${s[key] ?? value}" data-pref="${key}"></label>`;
  const option = (key: string, label: string) =>
    btn(
      "toggle:" + key,
      label,
      undefined,
      "vgSwitch",
      `aria-pressed="${!!s[key]}"`,
    );
  function card(slot: Slot, primary = false) {
    const run = readRun(s, slot),
      ids = route(modeOf(slot)),
      num =
        slot === "practice"
          ? ((run?.id ?? 0) % classic.length) + 1
          : (run?.index ?? 0) + 1;
    const detail = run
      ? (primary ? modeName(slot, t) : t("Continue", "Continuar")) +
        " · " +
        t("Hole ", "Hoyo ") +
        num +
        " · " +
        worldName(theme(run.id))
      : ids.length + " " + t("holes", "hoyos") + " · Par " + totalPar(ids);
    const name = primary
      ? run
        ? t("Continue", "Continuar")
        : t("Play Classic", "Jugar Clásico")
      : modeName(slot, t);
    return btn(
      "play:" + slot,
      sub(name, detail),
      primary ? "play" : slot === "duo" ? "duo" : "flag",
      primary ? "vgPrimary" : "vgCard",
      primary ? 'id="launch"' : "",
    );
  }
  function screen() {
    const last = latest(s) ?? "classic";
    const title = (name: string, body: string) =>
      `<header>${btn("back", t("Back", "Volver"), "back", "vgBack")}<h2>${name}</h2></header><div class="vgContent">${body}</div>`;
    const gold = medals(s);
    const current = [readRun(s, "classic"), readRun(s, "masters")].map(
      (r) => r?.id,
    );
    const marker = (n: number) =>
      current.includes(n)
        ? t("Resume in Campaign", "Seguir en Campaña")
        : record(n)
          ? t("Best ", "Récord ") + record(n)
          : "—";
    switch (page) {
      case "home":
        return `<div class="vgBrand"><strong>VOXEL <em>GOLF</em></strong><div>${btn("stats", "★ " + score(s, all) + " / " + all.length * 3, "cup", "vgPill")}${btn("settings", t("Settings", "Ajustes"), "gear", "vgIcon")}</div></div>
 <div class="vgActions">${card(last, true)}<div class="vgGrid">
 ${btn("tours", t("Campaign", "Campaña"), "flag")}${btn("map", t("Practice", "Práctica"), "map")}
 ${btn("trio", modeName("trio", t), "day")}${btn("play:duo", modeName("duo", t), "duo", "", 'id="players"')}
 ${btn("gear", t("Collection", "Colección"), "ball")}${btn("stats", t("Statistics", "Estadísticas"), "cup")}
 </div><footer>${btn("exit", t("Arcade", "Catálogo"), "exit")}${btn("help", t("How to play", "Cómo jugar"), "help")}</footer></div>`;
      case "tours":
        return title(
          t("Campaign", "Campaña"),
          (["classic", "masters"] as Slot[])
            .map((slot, i) => {
              const run = readRun(s, slot);
              return `<article class="vgTour">${landscape(i * 3)}<div>${card(slot)}<p>${i ? t("Play through sand, ice and lanterns.", "Domina la arena, el hielo y los faroles.") : t("Master banks, ferries and portals.", "Domina rebotes, balsas y portales.")}</p><b>★ ${score(s, route(modeOf(slot)))} / 54</b>${run ? btn("reset:" + slot, t("Restart tour", "Reiniciar circuito"), "retry", "vgLink") : ""}</div></article>`;
            })
            .join("") +
            btn(
              "map",
              t("Explore all six worlds", "Explorar los seis mundos"),
              "map",
              "vgWide",
            ),
        );
      case "map":
        return title(
          t("Practice", "Práctica"),
          `<p>${t("Pick any hole. Your tours and records stay intact.", "Elige un hoyo. Tus circuitos y récords se conservan.")}</p><div class="vgWorlds">${worlds.map((_, i) => btn("world:" + i, landscape(i) + sub(worldName(i), (i < 3 ? t("Classic", "Clásico") : t("Masters", "Maestros")) + " · ★ " + score(s, worldIds(i)) + "/18" + (gold[i] ? " ✓" : "")), undefined, "vgWorld")).join("")}</div>`,
        );
      case "world":
        return title(
          worldName(world),
          `<p>${t("Practice · Personal bests from competition", "Práctica · Récords en competición")} · ★ ${score(s, worldIds(world))}/18</p><div class="vgHoles">${worldIds(
            world,
          )
            .map((n) =>
              btn(
                "preview:" + n,
                miniature(n) +
                  sub(
                    (n % classic.length) +
                      1 +
                      " · " +
                      t(titles[n][0], titles[n][1]),
                    "Par " + courses[n].par + " · " + marker(n),
                  ),
                undefined,
                "vgHole",
                `data-hole="${n}"`,
              ),
            )
            .join("")}</div>`,
        );
      case "preview": {
        const h = courses[id];
        const tips = [
          h.sand && t("Sand slows the ball", "La arena frena la bola"),
          h.ice && t("Ice adds distance", "El hielo alarga el tiro"),
          h.lantern &&
            t("Light the lantern first", "Enciende primero el farol"),
          h.ferry && t("Cross on the raft", "Cruza en la balsa"),
          h.portal && t("Purple leads to gold", "Morado → dorado"),
          h.fan && t("Watch the wind", "Fíjate en el viento"),
          h.ramp && t("Add power uphill", "Usa más fuerza en la subida"),
        ].filter(Boolean);
        return title(
          t("Practice", "Práctica"),
          `<div class="vgPreview">${miniature(id)}<div><h3>${courseName(id, t)}</h3><b>Par ${h.par} · ${t("Best", "Récord")} ${record(id) || "—"}</b><p>${tips.join(" · ") || t("Use the rails to bank your shot.", "Usa las bandas para hacer rebotar la bola.")}</p>${btn("practice:" + id, readRun(s, "practice", dayUTC(), id) ? t("Resume practice", "Seguir práctica") : t("Practice hole", "Practicar hoyo"), "play", "vgPrimary")}${current.includes(id) ? btn("play:" + (id < classic.length ? "classic" : "masters"), t("Resume campaign", "Seguir campaña"), "flag") : ""}</div></div>`,
        );
      }
      case "trio": {
        const list = route("trio");
        return title(
          modeName("trio", t),
          `<p>${t("Finish in", "Completa el recorrido en")} ${totalPar(list)} ${t("strokes or fewer. New course at 00:00 UTC.", "golpes o menos. Nuevo recorrido a las 00:00 UTC.")}</p><div class="vgHoles">${list.map((n) => `<div class="vgHole">${miniature(n)}${t(titles[n][0], titles[n][1])}<small>Par ${courses[n].par}</small></div>`).join("")}</div><p>${t("Today", "Hoy")} ★ ${s.trioDay === dayUTC() ? s.trioScore || 0 : 0}/9</p>${btn("play:trio", readRun(s, "trio") ? t("Continue", "Continuar") : t("Play trio", "Jugar trío"), "play", "vgPrimary")}`,
        );
      }
      case "gear": {
        const items = collection(s, t),
          item = items[selected] ?? items[0];
        return title(
          t("Collection", "Colección"),
          `<div class="vgLoadout"><canvas id="ballPreview" width="200" height="200"></canvas><div><h3>${item.name}</h3>${item.unlocked ? btn("equip", selected === (s.skin || 0) ? t("Equipped ✓", "Equipada ✓") : t("Equip", "Equipar"), "ball", "vgPrimary") : item.goal}</div></div>
 <div class="vgSwatches">${items.map((it, i) => btn("skin:" + i, `<i data-ball="${hex(it.color)}" data-band="${hex(it.band)}"></i>${it.unlocked ? "" : "<small>◆</small>"}`, undefined, "", `aria-label="${it.name}" aria-pressed="${selected === i}"`)).join("")}</div>
 <h3>${t("Trail", "Estela")}</h3><div class="vgSwatches">${trails.map((c, i) => btn("trail:" + i, c ? `<i class="vgTrail" data-ball="${hex(c)}"></i>` : "×", undefined, "", `aria-label="${t("Trail", "Estela")} ${i + 1}" aria-pressed="${i === (s.trail || 0)}"`)).join("")}</div><p>${t("New balls at 1, 6 and 12 Classic holes. Earn gold by matching or beating par on every hole in a world.", "Bolas nuevas al completar 1, 6 y 12 hoyos de Clásico. Gana el oro al igualar o mejorar el par en todos los hoyos de un mundo.")}</p>`,
        );
      }
      case "stats": {
        const marks = [
          [t("Stars", "Estrellas"), score(s, all) + "/108"],
          [
            t("Holes cleared", "Hoyos superados"),
            all.filter(record).length + "/36",
          ],
          [
            t("Aces", "Hoyos en uno"),
            all.filter((i) => record(i) === 1).length,
          ],
          [
            t("Under par", "Bajo par"),
            all.filter((i) => record(i) && record(i) < courses[i].par).length,
          ],
          [
            t("Gold worlds", "Mundos de oro"),
            gold.filter(Boolean).length + "/6",
          ],
          [
            t("Daily streak", "Racha diaria"),
            s.golfWinDay >= dayUTC() - 1 ? s.golfStreak || 0 : 0,
          ],
          [t("Best streak", "Mejor racha"), s.golfLongest || 0],
          [
            t("Balls", "Bolas"),
            collection(s, t).filter((i) => i.unlocked).length + "/9",
          ],
        ];
        return title(
          t("Statistics", "Estadísticas"),
          `<div class="vgGrid">${marks.map(([label, v]) => `<article><small>${label}</small><b>${v}</b></article>`).join("")}</div><h3>${t("World medals", "Medallas por mundo")}</h3>${gold.map((g, i) => `<p>${g ? "🏅" : "◇"} ${worldName(i)} · ★ ${score(s, worldIds(i))}/18</p>`).join("")}`,
        );
      }
      case "settings":
        return title(
          t("Settings", "Ajustes"),
          field(
            "golfSensitivity",
            t("Sensitivity", "Sensibilidad"),
            100,
            50,
            150,
          ) +
            field("golfMusic", t("Music", "Música"), 100) +
            field("golfSfx", t("Effects", "Efectos"), 100) +
            option(
              "precision",
              t("Confirm before hitting", "Confirmar antes de golpear"),
            ) +
            option("autoNext", t("Auto-advance", "Avance automático")) +
            option("golfQuiet", t("Reduce motion", "Reducir movimiento")) +
            ("vibrate" in navigator
              ? option("golfHaptics", t("Vibration", "Vibración"))
              : "") +
            btn("help", t("How to play", "Cómo jugar"), "help", "vgWide"),
        );
      case "help":
        return title(
          t("How to play", "Cómo jugar"),
          [
            t(
              "Pull backwards from anywhere on the field. The dotted line shows the path.",
              "Arrastra hacia atrás desde cualquier parte del campo. Los puntos indican la trayectoria.",
            ),
            t(
              "Release to hit. In Hold mode, release, adjust the slider and tap Putt.",
              "Suelta para tirar. En Fijar, suelta, ajusta la fuerza y pulsa Golpear.",
            ),
            t(
              "Use the camera for an overhead view and pinch to zoom.",
              "Usa la cámara para ver desde arriba y pellizca para acercar.",
            ),
            t(
              "Arrows or stick to aim. Space or A to hit. E or Y opens the map.",
              "Flechas o stick para apuntar. Espacio o A para tirar. E o Y abre el mapa.",
            ),
            t(
              "Match par for three stars. After nine misses, move on or retry.",
              "Iguala el par para ganar tres estrellas. Tras nueve fallos, avanza o reintenta.",
            ),
          ]
            .map((v, i) => `<p class="vgStep"><b>${i + 1}</b>${v}</p>`)
            .join("") +
            btn(
              "lesson",
              t("Try a practice shot", "Probar un tiro de práctica"),
              "play",
              "vgPrimary",
            ),
        );
      case "reset":
        return title(
          t("Restart tour?", "¿Reiniciar circuito?"),
          `<h3>${modeName(reset, t)}</h3><p>${t("Your current round will be lost. Personal bests and rewards are safe.", "Perderás esta partida. Conservarás los récords y las recompensas.")}</p>${btn("back", t("Keep playing", "Conservar partida"), "back", "vgPrimary")}${btn("confirm", t("Restart from hole 1", "Reiniciar desde el hoyo 1"), "retry", "vgDanger")}`,
        );
    }
  }
  function render(focus = "", scroll = 0) {
    panel.dataset.page = page;
    panel.hidden = false;
    hud.classList.add("vgBrowsing");
    panel.innerHTML = `<div class="vgSheet">${screen()}</div>`;
    for (const item of panel.querySelectorAll<HTMLElement>("[data-ball]")) {
      item.style.setProperty("--ball", item.dataset.ball!);
      if (item.dataset.band)
        item.style.setProperty("--band", item.dataset.band);
    }
    const target = Array.from(panel.querySelectorAll("button")).find(
      (el) => el.dataset.go === focus,
    );
    (
      target ??
      panel.querySelector<HTMLButtonElement>("#launch") ??
      panel.querySelector<HTMLButtonElement>("button")
    )?.focus({ preventScroll: true });
    panel.scrollTop = scroll;
  }
  const close = () => {
    panel.hidden = true;
    hud.classList.remove("vgBrowsing");
    input.reset();
    actions.resume();
  };
  function back() {
    const state = stack.pop();
    if (state) {
      page = state.page;
      render(state.key, state.scroll);
    } else if (page === "home" && !actions.active()) ctx.quit?.();
    else if (actions.active()) close();
    else open("home");
  }
  function open(next: Page = "home") {
    input.reset();
    stack.length = 0;
    page = next;
    if (
      page === "map" &&
      lastWorld < 0 &&
      s.practiceHole >= 0 &&
      s.practiceHole < courses.length
    )
      lastWorld = theme(s.practiceHole);
    if (page === "map" && lastWorld >= 0) {
      world = lastWorld;
      stack.push({ page: "map", scroll: 0, key: "world:" + world });
      page = "world";
    }
    if (page === "reset") reset = actions.current();
    if (page === "gear")
      selected = collection(s, t)[s.skin]?.unlocked ? s.skin : 0;
    render();
  }
  function go(key: string) {
    const [act, param] = key.split(":");
    const n = Number(param);
    audio.tone(
      act === "back" ? 350 : 540,
      act === "back" ? 235 : 760,
      0.068,
      0.057,
      "triangle",
    );
    if (act === "exit") return ctx.quit?.();
    if (act === "back") return back();
    if (
      act === "play" ||
      act === "confirm" ||
      act === "practice" ||
      act === "lesson"
    ) {
      const slot =
        act === "confirm"
          ? reset
          : act === "play"
            ? (param as Slot)
            : "practice";
      close();
      actions.play(
        slot,
        act === "practice" ? n : 0,
        act !== "play",
        act === "lesson",
      );
      return;
    }
    if (["skin", "trail", "equip", "toggle"].includes(act)) {
      const scroll = panel.scrollTop;
      if (act === "skin") selected = n;
      if (act === "equip" && collection(s, t)[selected]?.unlocked)
        ctx.save({ skin: selected });
      if (act === "trail") ctx.save({ trail: n });
      if (act === "toggle") ctx.save({ [param]: +!s[param] });
      actions.apply();
      render(key, scroll);
      return;
    }
    stack.push({ page, scroll: panel.scrollTop, key });
    if (act === "world") lastWorld = world = n;
    if (act === "preview") id = n;
    if (act === "reset") reset = param as Slot;
    if (act === "gear")
      selected = collection(s, t)[s.skin]?.unlocked ? s.skin : 0;
    page = act as Page;
    render();
  }
  panel.onclick = (e) => {
    const k = (e.target as HTMLElement).closest("button")?.dataset.go;
    if (k) go(k);
  };
  panel.oninput = (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.pref) {
      ctx.save({ [el.dataset.pref]: el.valueAsNumber });
      actions.apply();
    }
  };
  panel.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      back();
    }
    if (e.key.startsWith("Arrow") && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault();
      const nodes = controls(),
        i = nodes.indexOf(document.activeElement as HTMLElement);
      const d = ["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1;
      nodes[(i + d + nodes.length) % nodes.length].focus();
    }
    if (e.key === "Tab") {
      const nodes = controls(),
        i = nodes.indexOf(document.activeElement as HTMLElement);
      if ((!e.shiftKey && i === nodes.length - 1) || (e.shiftKey && i === 0)) {
        e.preventDefault();
        nodes[e.shiftKey ? nodes.length - 1 : 0]?.focus();
      }
    }
  };
  const controls = () =>
    Array.from(panel.querySelectorAll<HTMLElement>("button,input"));
  function navigate() {
    const step =
      +(input.tap("right") || input.tap("down")) -
      +(input.tap("up") || input.tap("left"));
    const yes = input.tap("boost") || input.tap("ok");
    if (!step && !yes) return;
    const nodes = controls(),
      i = nodes.indexOf(document.activeElement as HTMLElement);
    if (step) {
      const target = nodes[i];
      if (
        target instanceof HTMLInputElement &&
        (input.down("left") || input.down("right"))
      ) {
        target.stepUp(step * 5);
        target.dispatchEvent(new Event("input", { bubbles: true }));
      } else nodes[(i + nodes.length + step) % nodes.length].focus();
    }
    if (yes) nodes[i]?.click();
  }
  return {
    panel,
    open,
    close,
    navigate,
    back,
    get visible() {
      return !panel.hidden;
    },
    get home() {
      return !panel.hidden && page === "home";
    },
    get preview() {
      return !panel.hidden && page === "gear" ? selected : -1;
    },
  };
}
