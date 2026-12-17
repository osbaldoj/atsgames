import { bubble, burst } from "./bubble.js";
import { paint } from "./reef.js";
import { settings, colours, layouts } from "./config.js";
import { drops } from "./sound.js";
const el = (id) => document.getElementById(id);
const ocean = el("ocean"),
  layer = el("bubbles"),
  lock = el("lock"),
  panel = el("shade"),
  audio = drops();
const lang =
  new URLSearchParams(location.search).get("lang") || navigator.language;
const es = lang.startsWith("es");
const t = (en, esText) => (es ? esText : en);
document.documentElement.lang = t("en", "es");
if (!es) {
  ocean.setAttribute("aria-label", "Burbujitas. Tap the bubbles to pop them.");
  lock.setAttribute("aria-label", "Grown-up settings. Hold for two seconds.");
  panel.querySelector("p").textContent = "Grown-up settings";
  el("back").textContent = "Back to play";
  el("exit").textContent = "Leave game";
  el("rate").textContent = "★ Rate game";
}
el("rate").search = el("exit").search = "?lang=" + document.documentElement.lang;
const reduced = matchMedia("(prefers-reduced-motion:reduce)");
const options = {
  sound: true,
  motion: !reduced.matches,
  few: false,
  simple: false,
};
let w,
  h,
  corner,
  clock = 0,
  previous = 0,
  frame,
  orbs = [],
  hold,
  heldId;
const fingers = new Map();
function decorate(b) {
  const ink = colours[b.colour];
  b.node.innerHTML = bubble(b.id, ink, b.mood);
  b.node.querySelector(".eyes").style.animationDelay = -b.id * 1.21 + "s";
  b.node.setAttribute(
    "aria-label",
    t(ink.english + " bubble", "Burbuja " + ink.name),
  );
}
function reset() {
  layer.replaceChildren();
  orbs = layouts[options.few ? 3 : 5].map(([u, v, size], id) => {
    const node = document.createElement("button");
    node.className = "orb";
    const b = {
      u,
      v,
      size,
      id,
      node,
      colour: id,
      mood: [0, 2, 1, 3, 0][id],
      phase: id * 2.55,
      ready: -Infinity,
      x: 0,
      y: 0,
      r: 0,
    };
    node.addEventListener("click", (e) => {
      if (e.detail === 0) {
        enable();
        pop(b);
      }
    });
    decorate(b);
    layer.append(node);
    return b;
  });
  resize();
}
function resize() {
  w = ocean.clientWidth;
  h = ocean.clientHeight;
  if (!w || !h) return;
  corner = lock.getBoundingClientRect();
  layer.classList.toggle("still", !options.motion);
  paint(el("reef"), w, h, options.simple);
  const span = Math.min(
    Math.max(w, h) * (options.few ? 0.255 : 0.209),
    Math.min(w, h) * (options.few ? 0.37 : 0.305),
  );
  for (const b of orbs) {
    b.r = (span * b.size) / 2;
    b.node.style.width = b.node.style.height = 2 * b.r + "px";
  }
  fingers.clear();
  layout();
}
function layout() {
  for (const b of orbs) {
    const t = clock * settings.drift * 0.001 + b.phase;
    const dx = options.motion ? Math.cos(t) * 0.046 : 0,
      dy = options.motion ? Math.sin(t * 1.22) * 0.067 : 0;
    let x = (w >= h ? b.u + dx : b.v + dy) * w,
      y = (w >= h ? b.v + dy : b.u + dx) * h;
    const r = b.r + 6;
    if ((w >= h ? b.u : b.v) > 0.6 && (w >= h ? b.v : b.u) < 0.4) {
      if (h > w) y = Math.max(y, corner.bottom + 5 + r);
      else x = Math.min(x, corner.left - 5 - r);
    }
    b.x = Math.max(r, Math.min(w - r, x));
    b.y = Math.max(r, Math.min(h - r, y));
  }
  // Leave a clear gap between neighbouring bubbles, including during rotation.
  for (let pass = 0; pass < 4; pass++)
    for (const a of orbs)
      for (let i = a.id + 1; i < orbs.length; i++) {
        const b = orbs[i],
          dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy) || 1;
        const gap = a.r + b.r + 8 - d;
        if (gap <= 0) continue;
        for (const orb of [a, b]) {
          const f = ((orb === a ? -1 : 1) * gap) / (2 * d);
          orb.x = Math.min(w - orb.r - 5, Math.max(orb.r + 5, orb.x + f * dx));
          orb.y = Math.min(h - orb.r - 5, Math.max(orb.r + 5, orb.y + f * dy));
        }
      }
  for (const b of orbs) {
    if (clock < b.ready) continue;
    if (b.node.hidden) {
      decorate(b);
      b.node.hidden = false;
    }
    const age = Math.min(1, (clock - b.ready) / settings.grow);
    const k = options.motion ? 1 - 0.69 * (1 - age) ** 3 : 1;
    b.node.style.transform =
      "translate3d(" +
      (b.x - b.r) +
      "px," +
      (b.y - b.r) +
      "px,0) scale(" +
      k +
      ")";
  }
}
function loop(now) {
  const dt = previous ? Math.min(64, now - previous) : 0;
  previous = now;
  clock += dt;
  layout();
  if (options.motion || orbs.some((b) => b.node.hidden))
    frame = requestAnimationFrame(loop);
  else frame = 0;
}
function run() {
  cancelAnimationFrame(frame);
  previous = 0;
  frame = 0;
  if (panel.hidden && !document.hidden) frame = requestAnimationFrame(loop);
}
function enable() {
  if (options.sound && panel.hidden) audio.unlock();
}
function pop(b) {
  if (b.node.hidden || !panel.hidden) return;
  const ink = colours[b.colour];
  b.node.hidden = true;
  b.ready = clock + settings.reappear;
  burst(el("splashes"), b.x, b.y, b.r, ink, !options.motion);
  if (options.sound) audio.play(ink.note);
  const free = colours
    .map((_, i) => i)
    .filter((i) => !orbs.some((o) => o.colour === i));
  b.colour = free[Math.floor(Math.random() * free.length)];
  b.mood = Math.floor(Math.random() * 4);
  b.phase += 2.2;
  if (!frame) run();
}
function sweep(e, first) {
  const p = { x: e.clientX, y: e.clientY };
  const a = fingers.get(e.pointerId) || p;
  const dx = p.x - a.x,
    dy = p.y - a.y,
    l = dx * dx + dy * dy;
  fingers.set(e.pointerId, p);
  let nearest = Infinity,
    target;
  for (const b of orbs) {
    if (b.node.hidden) continue;
    const t = l
      ? Math.min(1, Math.max(0, ((b.x - a.x) * dx + (b.y - a.y) * dy) / l))
      : 0;
    const d = Math.hypot(a.x + t * dx - b.x, a.y + t * dy - b.y) - b.r;
    if (d > settings.hitSlop) continue;
    if (!first) {
      pop(b);
    } else if (d < nearest) {
      nearest = d;
      target = b;
    }
  }
  if (target) pop(target);
  else if (first) burst(el("splashes"), p.x, p.y, 29, null, !options.motion);
}
ocean.addEventListener("pointerdown", (e) => {
  if (lock.contains(e.target) || !panel.hidden || e.button !== 0) return;
  e.preventDefault();
  cancelHold();
  enable();
  ocean.setPointerCapture(e.pointerId);
  sweep(e, true);
});
ocean.addEventListener("pointermove", (e) => {
  if (fingers.has(e.pointerId)) sweep(e, false);
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  ocean.addEventListener(type, (e) => fingers.delete(e.pointerId));
for (const type of ["touchend", "pointerup"])
  ocean.addEventListener(type, enable, { passive: true });
for (const type of ["contextmenu", "gesturestart", "selectstart"])
  ocean.addEventListener(type, (e) => e.preventDefault());
function cancelHold() {
  clearTimeout(hold);
  heldId = undefined;
  lock.classList.remove("hold");
}
function menu(open) {
  cancelHold();
  fingers.clear();
  if (open) audio.suspend();
  panel.hidden = !open;
  ocean.inert = open;
  if (open) el("back").focus({ preventScroll: true });
  else lock.focus({ preventScroll: true });
  run();
}
lock.style.setProperty("--hold", settings.hold + "ms");
lock.onpointerdown = (e) => {
  e.preventDefault();
  if (heldId !== undefined || fingers.size || e.button !== 0) return;
  heldId = e.pointerId;
  lock.setPointerCapture(heldId);
  lock.classList.add("hold");
  hold = setTimeout(() => menu(true), settings.hold);
};
lock.onpointermove = (e) => {
  if (heldId !== e.pointerId) return;
  const r = lock.getBoundingClientRect();
  if (
    Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) >
    35
  )
    cancelHold();
};
lock.onpointercancel =
  lock.onlostpointercapture =
  lock.onpointerup =
    (e) => {
      if (e.pointerId === heldId) cancelHold();
    };
// A touch click can also report detail=0. Only a held pointer or a keyboard
// activation should reveal adult settings.
lock.onkeydown = (e) => {
  if (!e.repeat && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    menu(true);
  }
};
el("back").onclick = () => menu(false);
window.addEventListener("keydown", (e) => {
  if (!panel.hidden && e.key === "Escape") menu(false);
});
function option(key, label, yes, no, refresh) {
  const button = document.createElement("button"),
    value = document.createElement("b");
  button.append(label, value);
  function show() {
    button.setAttribute("aria-pressed", String(options[key]));
    value.textContent = options[key] ? yes : no;
  }
  button.onclick = () => {
    options[key] = !options[key];
    show();
    refresh();
  };
  el("options").append(button);
  show();
  return show;
}
option("sound", t("Sound", "Sonido"), t("Yes", "Sí"), "No", () => {
  if (options.sound) {
    audio.unlock();
    audio.play(colours[0].note);
  }
});
option("few", t("Bubbles", "Burbujas"), "3", "5", reset);
const motionLabel = option(
  "motion",
  t("Movement", "Movimiento"),
  t("Slow", "Suave"),
  t("Still", "Quietas"),
  resize,
);
option(
  "simple",
  t("Plain background", "Fondo liso"),
  t("Yes", "Sí"),
  "No",
  resize,
);
reduced.addEventListener("change", () => {
  options.motion = !reduced.matches;
  motionLabel();
  resize();
  run();
});
window.addEventListener("resize", resize);
window.addEventListener("blur", () => {
  cancelHold();
  fingers.clear();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) audio.suspend();
  cancelHold();
  fingers.clear();
  run();
});
window.addEventListener("pageshow", () => {
  resize();
  run();
});
reset();
run();
