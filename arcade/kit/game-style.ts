// An old Arcade tab can have a cached CSS file but follow a redirect to a new
// game module. Check the actual control before doing any network work, so
// matched versions (including offline downloads) can start as usual.
export async function ensureInteractiveStyle(
  id: string,
  control: HTMLElement,
  interactive = () => getComputedStyle(control).pointerEvents !== "none",
) {
  if (interactive()) return;
  const link = document.querySelector<HTMLLinkElement>("#game-css");
  if (!link || !control.isConnected) return;
  const response = await fetch("/games/bin/entries.json", {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Arcade style index unavailable");
  const url = (await response.json())[id + ".css"];
  if (!link.isConnected || !control.isConnected) return;
  if (
    typeof url !== "string" ||
    !url.startsWith("/games/bin/" + id + "-") ||
    !url.endsWith(".css")
  )
    throw new Error("Missing Arcade style for " + id);
  await new Promise<void>((resolve, reject) => {
    link.onload = () => resolve();
    link.onerror = () => reject(new Error("Could not refresh style for " + id));
    link.href = url;
  });
  if (control.isConnected && !interactive())
    throw new Error("Incompatible controls for " + id);
}
