import type { Copy } from "./core";
import { touchFirst } from "./input";

type ScreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type ScreenTarget = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};
const doc: ScreenDocument = document;
export const standalone = () =>
  Boolean(
    (matchMedia("(display-mode: standalone), (display-mode: fullscreen)")
      .matches &&
      !current()) ||
    (navigator as Navigator & { standalone?: boolean }).standalone,
  );
const current = () => doc.fullscreenElement ?? doc.webkitFullscreenElement;
const hintKey = "ats.arcade.home-hint.1";

// One instance for the lifetime of the shell. Enter and leave never recreate a
// game. Browser events are authoritative, including Escape and system gestures.
export class PlayArea {
  private attempted = false;
  private seen = false;
  private owner = 0;
  private pending = false;
  private active = false;
  constructor(
    private host: ScreenTarget,
    private t: Copy,
  ) {
    for (const type of ["fullscreenchange", "webkitfullscreenchange"]) {
      doc.addEventListener(type, () => {
        if (current() === host && !this.active) this.exit();
        this.update();
      });
    }
    for (const type of ["fullscreenerror", "webkitfullscreenerror"]) {
      doc.addEventListener(type, () => this.failed());
    }
  }
  get supported() {
    return Boolean(
      (doc.fullscreenEnabled && this.host.requestFullscreen) ||
      (doc.webkitFullscreenEnabled && this.host.webkitRequestFullscreen),
    );
  }
  private update() {
    const button = this.host.querySelector<HTMLButtonElement>("#full");
    if (!button) return;
    const on = current() === this.host;
    button.title = on
      ? this.t("Exit fullscreen", "Salir de pantalla completa")
      : this.t("Fullscreen", "Pantalla completa");
    button.setAttribute("aria-label", button.title);
    button.setAttribute("aria-pressed", String(on));
  }
  private tip() {
    if (this.seen || !this.active || standalone() || !touchFirst()) return;
    this.seen = true;
    try {
      if (localStorage.getItem(hintKey)) return;
      localStorage.setItem(hintKey, "1");
    } catch {}
    const tip = document.createElement("aside");
    tip.className = "home-hint";
    tip.setAttribute("role", "status");
    tip.textContent = this.t(
      "To play as an app, choose Add to Home Screen from the Share or browser menu.",
      "Para jugar como app, elige Agregar a inicio en Compartir o en el menú del navegador.",
    );
    this.host.append(tip);
    const dismiss = new AbortController();
    const hide = () => {
      tip.remove();
      dismiss.abort();
    };
    for (const type of ["click", "keydown"])
      window.addEventListener(type, hide, {
        signal: dismiss.signal,
        capture: true,
      });
    window.setTimeout(hide, 6000);
  }
  private failed() {
    if (!this.pending) return;
    this.pending = false;
    this.update();
    this.tip();
  }
  private request() {
    if (this.pending || current()) return;
    const launch = this.owner;
    this.pending = true;
    try {
      const job =
        doc.fullscreenEnabled && this.host.requestFullscreen
          ? this.host.requestFullscreen({ navigationUI: "hide" })
          : this.host.webkitRequestFullscreen!();
      void Promise.resolve(job).then(
        () => {
          if (launch !== this.owner) return;
          this.pending = false;
          this.update();
        },
        () => {
          if (launch === this.owner) this.failed();
        },
      );
    } catch {
      this.failed();
    }
  }
  private exit() {
    if (current() !== this.host) return;
    try {
      const job = doc.exitFullscreen
        ? doc.exitFullscreen()
        : doc.webkitExitFullscreen?.();
      void Promise.resolve(job).catch(() => this.update());
    } catch {
      this.update();
    }
  }
  mount(event?: Event) {
    this.active = true;
    const button = this.host.querySelector<HTMLButtonElement>("#full");
    if (button)
      button.onclick = () => {
        this.attempted = true;
        if (current() === this.host) this.exit();
        else this.request();
      };
    this.update();
    this.enter(event);
  }
  enter(event?: Event) {
    if (!event?.isTrusted || this.attempted || standalone() || !touchFirst())
      return;
    this.attempted = true;
    if (this.supported) this.request();
    else this.tip();
  }
  leave() {
    this.active = this.pending = this.attempted = false;
    this.owner++;
    this.exit();
  }
}
