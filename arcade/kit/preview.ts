// One silent player per page. Offscreen, hidden and detached players release their source.
import { svg } from "./core";
let stop = () => {};
export function stopPreview() {
  stop();
}
export function bindPreviews(root: HTMLElement, automatic: boolean) {
  stop();
  const scope = new AbortController(),
    options = { signal: scope.signal };
  let current: HTMLElement | undefined,
    video: HTMLVideoElement | undefined,
    timer = 0;
  const control = root.querySelector<HTMLButtonElement>("#preview");
  const lead = root.querySelector<HTMLElement>(".lead,.hero");
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.target === current && !e.isIntersecting)) clear();
  });
  function clear() {
    clearTimeout(timer);
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
      video.remove();
    }
    observer.disconnect();
    current = video = undefined;
    if (control) {
      control.innerHTML = svg("play");
      control.setAttribute("aria-pressed", "false");
    }
  }
  function play(el: HTMLElement) {
    clear();
    if (
      !navigator.onLine ||
      document.hidden ||
      !el.dataset.preview ||
      !el.isConnected
    )
      return;
    current = el;
    const v = (video = document.createElement("video"));
    v.loop = el !== lead;
    v.muted = true;
    v.playsInline = true;
    v.setAttribute("aria-hidden", "true");
    v.onplaying = () => {
      if (v === video) v.classList.add("ready");
    };
    v.onended = v.onerror = () => {
      if (v === video) clear();
    };
    v.src = el.dataset.preview;
    (el.querySelector(".film") ?? el).append(v);
    observer.observe(el);
    if (control && lead === el) {
      control.innerHTML = svg("pause");
      control.setAttribute("aria-pressed", "true");
    }
    void v.play().catch(() => {
      if (v === video) clear();
    });
  }
  if (control && lead)
    control.onclick = () => (current === lead ? clear() : play(lead));
  const canAuto =
    automatic &&
    !(navigator as Navigator & { connection?: { saveData: boolean } })
      .connection?.saveData;
  if (canAuto && matchMedia("(hover:hover) and (pointer:fine)").matches) {
    if (lead?.classList.contains("lead"))
      timer = window.setTimeout(() => {
        if (lead.getBoundingClientRect().bottom > 0) play(lead);
      }, 750);
    root.addEventListener(
      "pointerover",
      (e) => {
        const el = (e.target as Element).closest<HTMLElement>(
          "[data-preview]:not(.hero,.lead)",
        );
        if (!el || el.contains(e.relatedTarget as Node | null)) return;
        clearTimeout(timer);
        timer = window.setTimeout(() => play(el), 320);
      },
      options,
    );
    root.addEventListener(
      "pointerout",
      (e) => {
        const el = (e.target as Element).closest<HTMLElement>(
          "[data-preview]:not(.hero,.lead)",
        );
        if (el && !el.contains(e.relatedTarget as Node | null)) {
          clearTimeout(timer);
          if (current === el) clear();
        }
      },
      options,
    );
  }
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) clear();
    },
    options,
  );
  window.addEventListener("offline", clear, options);
  stop = () => {
    scope.abort();
    clear();
  };
}
