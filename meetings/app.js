import { ready, play } from "./sound.js";
import { installMixer } from "./mixer.js";
import { installWheel } from "./wheel.js";
import { installTimer } from "./timer.js";
import { teamSlug } from "./team-path.mjs";
import { unlockTeam } from "./team.js";
const get = (id) => document.getElementById(id);
const team = teamSlug(location.pathname) ? await unlockTeam(get) : null;
document.querySelector("main").hidden = false;
if (team) {
  get("lockTeam").hidden = false;
  get("lockTeam").onclick = () => location.reload();
  window.addEventListener("pagehide", () => {
    document.querySelector("main").hidden = true;
  });
}
const key = (name) => "ats.meetings.v1." + name;
const storage = {
  read(name) {
    try {
      return localStorage.getItem(key(name));
    } catch {
      return null;
    }
  },
  save(name, value) {
    try {
      if (value === null) localStorage.removeItem(key(name));
      else localStorage.setItem(key(name), value);
      return true;
    } catch {
      return false;
    }
  },
};
for (const id of ["volume", "alarm", "fx", "motion", "minutes"]) {
  const field = get(id),
    saved = storage.read(id),
    check = field.type === "checkbox";
  if (saved !== null) {
    if (check) field.checked = saved === "true";
    else if (
      Number.isInteger(+saved) &&
      +saved >= +field.min &&
      +saved <= +field.max
    )
      field.value = saved;
  }
  if (id === "volume") field.dispatchEvent(new Event("input"));
  field.addEventListener("change", () => {
    if (field.validity.valid && field.value)
      storage.save(id, check ? field.checked : field.value);
  });
}
for (const b of document.querySelectorAll("[data-close]"))
  b.onclick = () => b.closest("dialog").close();
get("setup").onclick = () => get("audio").showModal();
get("prefs").onclick = () => get("settings").showModal();
const wheel = installWheel({ get, storage, play, team });
installTimer({ get, ready, play });
installMixer({ get, ready });
const tabs = document.querySelectorAll("[data-view]");
for (const tab of tabs)
  tab.onclick = () => {
    for (const b of tabs) {
      b.setAttribute("aria-pressed", String(b === tab));
      get(b.dataset.view).hidden = b !== tab;
    }
    if (tab.dataset.view === "draw") wheel.refresh();
  };

if (wheel.shared) document.querySelector('[data-view="draw"]').click();
window.addEventListener("hashchange", () => location.reload());
window.addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  if (team) location.reload();
  else if (wheel.shared) wheel.refresh();
});
