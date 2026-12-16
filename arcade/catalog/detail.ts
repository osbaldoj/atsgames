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
  const group = config.groups.find(({ ids }) => ids.includes(g.id));
  const names =
    group?.actions ?? config.games[g.id as keyof typeof config.games];
  const tips = group?.tips ?? config.tips[g.id as keyof typeof config.tips];
  const label = t("Controls", "Controles");
  const description = esc(g.controls ? t(g.controls[0], g.controls[1]) : "");
  if (!names) {
    node.innerHTML = `<b>${label}</b> · ${controls(g, t)}<p>${description}</p>`;
    return;
  }
  const methods = ["keyboard", "touch", "gamepad"].filter((method) =>
    g.inputs.includes(method),
  );
  function render(pad?: Gamepad | null, requested?: string) {
    const active =
      requested ??
      (pad && methods.includes("gamepad")
        ? "gamepad"
        : prefersTouch() && methods.includes("touch")
          ? "touch"
          : methods[0]);
    const index = active === "gamepad" ? 3 : active === "touch" ? 4 : 2;
    const sony = pad && /sony|dual|playstation/i.test(pad.id);
    const labels: Record<string, string> = {
      keyboard: t("Keyboard", "Teclado"),
      touch: t("Touch", "Táctil"),
      gamepad: sony
        ? "PlayStation"
        : /xbox/i.test(pad?.id || "")
          ? "Xbox"
          : t("Controller", "Control"),
    };
    const symbols: Record<string, string> = {
      A: "×",
      X: "□",
      Y: "△",
      LT: "L2",
      RT: "R2",
    };
    const rows = names.map((id) => {
      const row = config.actions[id as keyof typeof config.actions];
      if (!row[index]) return "";
      const [en, es = en] = row[index].split("|");
      return `<div><dt>${t(row[0], row[1])}</dt><dd>${index === 3 && sony ? (symbols[en] ?? en) : t(en, es)}</dd></div>`;
    });
    node.innerHTML = `<div class="control-head"><b>${label}</b><div role="group" aria-label="${label}">${methods.map((m) => `<button data-method="${m}" aria-pressed="${active === m}">${labels[m]}</button>`).join("")}</div></div><dl class="bindings">${rows.join("")}</dl>${tips ? `<p>${esc(t(tips[0], tips[1]))}</p>` : ""}`;
    for (const button of node.querySelectorAll<HTMLButtonElement>(
      "[data-method]",
    )) {
      button.onclick = () => {
        render(pad, button.dataset.method);
        node
          .querySelector<HTMLButtonElement>('[aria-pressed="true"]')
          ?.focus({ preventScroll: true });
      };
    }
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
