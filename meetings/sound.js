import sounds from "./sounds.json";
const paths = {
  clap: "M7 16 3 12q-2-3 1-3l5 4-3-6q0-3 2-2l4 6-2-7q1-2 3-1l3 7 1-4q1-2 3 0l-1 9q-2 10-12 5Z M2 4l2 2 M18 2v1 M22 10h1",
  bug: "M8 14Q4 9 3 13l-2 6 M9 14 6 6 3 4 M7 15l-2 6 M16 16l4 4 M16 10Q16 4 22 3 M17 11l5-3 M4 14Q9 7 15 11q6-2 6 4l-5 2H8Z M17 13h.1",
  horn: "M3 9h8l7-5v13l-7-5H3z M6 12v4q0 5 6 5h1q3 0 3-3H9v-5 M21 6l1-1 M21 11h2 M21 15l1 1",
  drum: "M2 11Q12 7 22 11V19Q12 23 2 19Z M2 11Q12 15 22 11 M3 12l4 8 5-7 5 7 4-8 M4 3l7 5 M20 2l-6 6",
  cup: "M6 3H18V9Q18 15 12 16 6 15 6 9Z M6 5H2q0 8 5 7 M18 5h4q0 8-5 7 M12 16v4 M7 21h10 M10 7h4",
  star: "M12 2l3 7 7 .5-5.5 5 1.5 7-6-4-6 4 1.5-7-5.5-5L9 9Z M12 8v5 M10 10l2-2 2 2",
  clock: "M12 4a9 9 0 1 1-.001 0 M12 8v5l4 2 M2 6l4-4 M18 2l4 4",
  music:
    "M9 17V6l12-3v12 M9 10l12-3 M9 17a3.5 3 0 1 1-7 1 3.5 3 0 1 1 7-1 M21 15a3.5 3 0 1 1-7 1 3.5 3 0 1 1 7-1",
};
const el = (id) => document.getElementById(id);
const grid = el("grid"),
  volume = el("volume"),
  display = el("playing"),
  mini = el("mini");
const percent = el("percent");
const slots = { music: null, effect: null };
let ctx, master;
function ramp(param, value, seconds) {
  param.cancelScheduledValues(ctx.currentTime);
  param.setTargetAtTime(value, ctx.currentTime, seconds / 4);
}
function sync() {
  const active = Object.values(slots).filter(Boolean);
  for (const sound of sounds) {
    const on = active.some((p) => p.sound === sound);
    sound.button.setAttribute("aria-pressed", String(on));
    sound.button.querySelector("small").textContent = on
      ? "Playing"
      : sound.tag;
  }
  if (slots.music?.gain)
    ramp(
      slots.music.gain.gain,
      slots.effect ? 0.18 : 0.64,
      slots.effect ? 0.08 : 0.55,
    );
  display.textContent = active.map((p) => p.sound.title).join(" + ") || "Ready";
  display.parentElement.classList.toggle("on", active.length > 0);
}
function stop(slot) {
  const p = slots[slot];
  if (!p) return;
  slots[slot] = null;
  if (!p.source) return;
  ramp(p.gain.gain, 0, 0.035);
  p.source.stop(ctx.currentTime + 0.045);
}
function stopAll() {
  stop("effect");
  stop("music");
  sync();
}
function init() {
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = volume.value / 100;
  master.connect(ctx.destination);
}
const requests = new Map();
function load(sound) {
  if (!requests.has(sound)) {
    const data = fetch("/meetings/audio/" + sound.icon + ".wav")
      .then((response) => {
        if (!response.ok) throw Error("Sound unavailable");
        return response.arrayBuffer();
      })
      .catch((error) => {
        requests.delete(sound);
        throw error;
      });
    requests.set(sound, data);
  }
  return requests.get(sound);
}
function ready() {
  if (!ctx) init();
  if (ctx.state !== "running")
    ctx.resume().catch(() => {
      display.textContent = "Enable audio and retry";
    });
  return { context: ctx, bus: master };
}
async function trigger(sound) {
  ready();
  const slot = sound.loop ? "music" : "effect";
  const toggle = slots[slot]?.sound === sound;
  stop(slot);
  if (toggle) {
    sync();
    return;
  }
  const entry = (slots[slot] = { sound });
  sync();
  try {
    sound.buffer ??= await ctx.decodeAudioData((await load(sound)).slice(0));
    if (slots[slot] !== entry) return;
    const source = (entry.source = ctx.createBufferSource()),
      gain = (entry.gain = ctx.createGain());
    source.buffer = sound.buffer;
    source.loop = sound.loop;
    source.connect(gain).connect(master);
    gain.gain.value = sound.loop ? 0 : 1;
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (slots[slot] === entry) {
        slots[slot] = null;
        sync();
      }
    };
    source.start();
    sync();
  } catch {
    if (slots[slot] === entry) {
      slots[slot] = null;
      sync();
      display.textContent = "Could not play. Tap to retry.";
    }
  }
}
for (const s of sounds) {
  load(s).catch(() => {});
  const pad = document.createElement("button");
  pad.className = "pad";
  pad.style.setProperty("--pad", "var(--" + s.color + ")");
  pad.setAttribute("aria-keyshortcuts", s.key);
  pad.setAttribute("aria-label", s.key + " " + s.title);
  s.tag = s.loop ? "↻ Loop" : s.seconds + " s";
  pad.innerHTML =
    "<kbd>" +
    s.key +
    '</kbd><small></small><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[s.icon] +
    '"/></svg><strong>' +
    s.title +
    "</strong>";
  pad.onclick = () => trigger(s);
  s.button = pad;
  grid.append(pad);
}
let pendingWin = false;
export function silence() {
  pendingWin = false;
  stopAll();
}
export function play(icon) {
  if (icon === "drum") {
    stopAll();
    pendingWin = true;
  }
  if (icon === "cup") {
    if (!pendingWin) return;
    pendingWin = false;
  }
  trigger(sounds.find((s) => s.icon === icon));
}
export { ready };
function shortcuts(e) {
  if (
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.repeat ||
    document.querySelector("dialog[open]") ||
    e.target.closest?.("textarea,input:not([type=range]),select")
  )
    return;
  if (e.key === "Escape") silence();
  const s = sounds.find((s) => s.key === e.key);
  if (s) {
    e.preventDefault();
    trigger(s);
  }
}
window.addEventListener("keydown", shortcuts);
window.addEventListener("pagehide", silence);
el("stop").onclick = silence;
volume.addEventListener("input", () => {
  percent.textContent = volume.value + "%";
  if (master) ramp(master.gain, volume.value / 100, 0.035);
});
// Move the actual pads and controls so both windows use the same active mix.
const pip = window.documentPictureInPicture;
mini.hidden = !pip;
let win;
el("restore").onclick = () => win?.close();
mini.onclick = async () => {
  if (win && !win.closed) {
    win.close();
    return;
  }
  try {
    ready();
    win = await pip.requestWindow({ width: 540, height: 410 });
    win.document.title = "ATS · Soundboard";
    win.document.head.append(
      document.querySelector("link[rel=stylesheet]").cloneNode(),
    );
    const main = win.document.createElement("main");
    win.document.body.append(main);
    main.append(grid, el("dock"));
    el("pinned").hidden = false;
    win.addEventListener("keydown", shortcuts);
    win.addEventListener(
      "pagehide",
      () => {
        el("board").prepend(grid);
        el("live").before(main.querySelector("#dock"));
        el("pinned").hidden = true;
        win = null;
      },
      { once: true },
    );
  } catch {
    display.textContent = "Mini player unavailable";
  }
};
sync();
