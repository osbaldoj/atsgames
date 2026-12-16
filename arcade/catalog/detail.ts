import config from "./actions.json";
import { prefersTouch } from "../kit/input";
import type { Listing } from "../kit/library";
import type { Copy } from "../kit/core";
import { controls } from "../kit/discovery";
import { esc } from "./ui";

export function reportLink(game: Listing, t: Copy) {
  const subject = encodeURIComponent(
    "ATS Games · " + game.title + " · " + t("Bug report", "Reporte de error"),
  );
  const message = encodeURIComponent(
    t("What happened?", "¿Qué pasó?") +
      "\n\n" +
      t("Steps to reproduce", "Pasos para reproducirlo") +
      "\n\n" +
      location.origin +
      "/games/" +
      game.id +
      "/",
  );
  return `<a class="report-game" href="mailto:support@atsgames.com?subject=${subject}&amp;body=${message}">${t("Report a bug", "Reportar un error")}</a>`;
}

export function mountControls(
  node: HTMLElement,
  g: Listing,
  t: Copy,
  signal: AbortSignal,
) {
  const names = config.games[g.id as keyof typeof config.games];
  const label = t("Controls", "Controles");
  const description = esc(g.controls ? t(g.controls[0], g.controls[1]) : "");
  if (!names) {
    node.innerHTML = `<b>${label}</b> · ${controls(g, t)}<p>${description}</p>`;
    return;
  }
  const padSupported = g.inputs.includes("gamepad");
  function render(pad?: Gamepad | null) {
    const index =
      pad && padSupported
        ? 3
        : prefersTouch() && g.inputs.includes("touch")
          ? 4
          : 2;
    const sony = pad && /sony|dual|playstation/i.test(pad.id);
    const method =
      index === 2
        ? t("Keyboard", "Teclado")
        : index === 4
          ? t("Touch", "Táctil")
          : sony
            ? "PlayStation"
            : /xbox/i.test(pad?.id || "")
              ? "Xbox"
              : t("Controller", "Control");
    const symbols: Record<string, string> = {
      A: "×",
      Y: "△",
      LT: "L2",
      RT: "R2",
    };
    const rows = names.map((id) => {
      const row = config.actions[id as keyof typeof config.actions];
      const [en, es = en] = row[index].split("|");
      return `<div><dt>${t(row[0], row[1])}</dt><dd>${index === 3 && sony ? (symbols[en] ?? en) : t(en, es)}</dd></div>`;
    });
    node.innerHTML = `<b>${label} · ${method}</b><dl class="bindings">${rows.join("")}</dl><details><summary>${t("All controls and tips", "Todos los controles y consejos")}</summary><p>${description}</p></details>`;
  }
  const connected = () =>
    Array.from(navigator.getGamepads?.() ?? []).find(
      (p) => p?.connected && p.mapping === "standard",
    );
  render(connected());
  window.addEventListener(
    "gamepadconnected",
    (e) => {
      if (e.gamepad.mapping === "standard") render(e.gamepad);
    },
    { signal },
  );
  window.addEventListener("gamepaddisconnected", () => render(connected()), {
    signal,
  });
}
