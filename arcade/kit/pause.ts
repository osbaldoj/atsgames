import type { Game } from "./core";

// An already open catalog can load today's game with an older Arcade shell.
// Earlier shells build their dialog synchronously just after calling pause().
export function adaptLegacyPause(
  hud: HTMLElement,
  render: NonNullable<Game["panel"]>,
) {
  queueMicrotask(() => {
    if (!hud.isConnected) return;
    const panel = hud.parentElement?.querySelector<HTMLElement>("#panel");
    const resume = panel?.querySelector<HTMLButtonElement>("#resume");
    if (panel && resume) render(panel, "paused", () => resume.click());
  });
}

// The same URL is read when creating the next game. Preserve language and mode.
export function clearChallengeRoute() {
  const next = new URL(location.href);
  next.searchParams.delete("daily");
  next.searchParams.delete("room");
  if (next.hash.startsWith("#duel=")) next.hash = "";
  history.replaceState(null, "", next);
}
