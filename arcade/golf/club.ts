import type { GameContext, Copy } from "../kit/core";
import {
  isPar,
  classic,
  expert,
  dayUTC,
  courses,
  personalKey,
  route,
  totalPar,
  type Mode,
} from "./tours";
import { courseName, worlds } from "./worlds";

export const launches = new WeakMap<
  GameContext["saved"],
  { mode: Mode; id: number }
>();
export function modeName(mode: Mode, t: Copy) {
  switch (mode) {
    case "classic":
      return t("Classic", "Clásico");
    case "masters":
      return t("Masters", "Maestros");
    case "practice":
      return t("Practice", "Práctica");
    case "trio":
      return t("Daily trio", "Trío del día");
  }
}

export function clubhouse(
  ctx: GameContext,
  choose: (mode: Mode, id: number, resume: boolean) => void,
) {
  const { saved: s, t, input } = ctx;
  const panel = document.createElement("dialog");
  panel.id = "golfClub";
  panel.setAttribute("aria-labelledby", "clubTitle");
  ctx.hud.append(panel);
  const close = () => {
    panel.close();
    ctx.hud.querySelector<HTMLElement>("#courses")?.blur();
    input.reset();
  };
  panel.onclick = (e) => {
    const button = (e.target as HTMLElement).closest("button");
    if (!button) return;
    const { mode, hole, continueTour } = button.dataset;
    close();
    if (mode) choose(mode as Mode, Number(hole || 0), !!continueTour);
  };
  panel.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  function open() {
    input.reset();
    const today = dayUTC(),
      trio = route("trio", 0, today);
    const cards = (
      [
        ["classic", classic, s.resume],
        ["masters", expert, s.expertResume],
        ["trio", trio, 0],
      ] as const
    )
      .map(([mode, list, resume]) => {
        const record =
          mode === "trio"
            ? s.trioDay === today
              ? s.trioScore
              : 0
            : s[mode === "classic" ? "best" : "mastersBest"];
        return `<div class="tourLine"><button data-mode="${mode}">${modeName(mode, t)}<small>${list.length} ${t("holes", "hoyos")} · Par ${totalPar(list)} ${record ? " · ★ " + record : ""}</small></button>${Number.isInteger(resume) && resume > 0 && resume < list.length ? `<button data-mode="${mode}" data-continue-tour="1">${t("Resume", "Seguir")} ${resume + 1}</button>` : ""}</div>`;
      })
      .join("");
    panel.innerHTML = `<header><h2 id="clubTitle">${t("Courses", "Campos")}</h2><button autofocus>${t("Back", "Volver")}</button></header>
    ${cards}
    <p>${t("Masters adds sand, ice and lanterns. Beat par or tie in the trio before it changes at 00:00 UTC.", "Maestros añade arena, hielo y faroles. Iguala o mejora el par del trío. Cambia a las 00:00 UTC.")}</p>
    <p>${t("New balls at par or better in 6 and 18 Masters holes", "Bolas nuevas al igualar o mejorar el par en 6 y 18 hoyos de Maestros")} · ${expert.filter((i) => isPar(s, i)).length}/${expert.length}</p>
    <h3>${modeName("practice", t)} · ${courses.filter((_, i) => isPar(s, i)).length}/${courses.length} ${t("at par or better", "en par o mejor")}</h3>
    <p>${t("Choose a hole. Numbers below show your best in competition. Practice does not change records.", "Elige un hoyo. Debajo verás tu mejor marca en competición. Practicar conserva tus récords.")}</p>
    ${worlds
      .map(
        ([en, es], world) =>
          `<div class="golfRegion">${t(en, es)}<div>${courses
            .slice(world * 6, world * 6 + 6)
            .map((h, j) => {
              const id = world * 6 + j,
                n = s[personalKey(id)];
              return `<button data-mode="practice" data-hole="${id}" aria-label="${courseName(id, t)} · Par ${h.par}">${(id % classic.length) + 1}<small>${n && n <= h.par ? "★ " : ""}${n || "–"}</small></button>`;
            })
            .join("")}</div></div>`,
      )
      .join("")}`;
    panel.showModal();
    panel.scrollTop = 0;
  }
  function navigate() {
    if (input.tap("back") || input.tap("use")) return close();
    if (input.method !== "pad") return;
    const all = Array.from(panel.querySelectorAll("button"));
    const here = all.indexOf(document.activeElement as HTMLButtonElement);
    const step =
      here >= all.length - courses.length ? (innerWidth <= 370 ? 3 : 6) : 1;
    const delta =
      +input.tap("right") -
      +input.tap("left") +
      step * (+input.tap("down") - +input.tap("up"));
    if (delta) all[(here + delta + all.length) % all.length].focus();
    if (input.tap("boost")) all[here]?.click();
  }
  return { panel, open, close, navigate };
}
