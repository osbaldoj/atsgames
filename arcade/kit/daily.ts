import { browsingPath } from "../metadata.mjs";
import config from "../daily.json";
import type { Listing } from "./library";
import type { Profile } from "./profile";
import type { Copy, RaceSetup } from "./core";
export const today = (now = Date.now()) => Math.floor(now / 86400000);
export const rank = (level: number) =>
  config.ranks.filter(([min]) => level >= Number(min)).at(-1)![1];
export const schedule = (day: number) =>
  config.groups.map((group, i) => ({
    ...group[day % group.length],
    day,
    seed: Math.imul(day * config.groups.length + i + 1, 2654435761) >>> 0,
  }));
export const streak = (p: Profile, day = today()) =>
  p.streakDay >= day - 1 ? p.streak : 0;
type Task = {
  id: string;
  day: number;
  seed: number;
  xp: number;
  target?: number;
  level?: number;
  race?: RaceSetup;
  goal?: string[];
};
export const extras = (day: number): Task[] =>
  config.extras.map((entry) => {
    const seed = entry.calendarSeed
      ? day
      : entry.seeds[day % entry.seeds.length];
    return {
      id: entry.id,
      day,
      seed,
      xp: entry.xp,
      target: entry.target,
      goal: entry.goal,
      level: entry.level,
      race: entry.race ? { track: seed - 1, vehicle: 0 } : undefined,
    };
  });
export const boardTasks = (day = today()) =>
  config.boards.map((b) => ({
    ...b,
    day,
    seed: b.seeds[day % b.seeds.length],
  }));
export const mateTask = (day = today()) => ({
  id: "chess",
  day,
  seed: day,
  xp: config.mateXP,
});
export function objective(task: Task, t: Copy) {
  if (task.goal)
    return (
      t(task.goal[0], task.goal[1]) +
      (task.level === undefined ? "" : " " + task.seed)
    );
  return task.target !== undefined
    ? t("Score " + task.target + "+", "Logra " + task.target + " puntos")
    : t("Solve the puzzle", "Resuelve el tablero");
}
export function daily(
  p: Profile,
  catalog: Listing[],
  t: Copy,
  optional: boolean | "boards" = false,
) {
  const day = today(),
    tasks =
      optional === "boards"
        ? boardTasks(day)
        : optional
          ? extras(day)
          : schedule(day);
  const done =
    day === p.challengeDay
      ? p.completed.filter((id) => tasks.some((task) => task.id === id))
      : [];
  return `<section class="daily ${optional === "boards" ? "board-games" : optional ? "extra-games" : "daily-main"}" aria-label="${optional === "boards" ? t("Board challenges", "Retos de mesa") : optional ? t("Extra challenges", "Retos extra") : "ATS Daily"}"><div class="day-title"><h2>${optional === "boards" ? t("Board challenges", "Retos de mesa") : optional ? t("Extra games", "Retos extra") : "ATS Daily"}<b>.</b></h2><span>${done.length}/${tasks.length} · ${optional ? t("Optional", "Opcionales") : t("All three", "Los tres") + " · +" + config.bonus + " XP"}</span><small>${t("Resets at", "Se renueva a las")} 00:00 UTC</small></div>
 ${tasks
   .map((task) => {
     const g = catalog.find((g) => g.id === task.id)!;
     return `<a href="${browsingPath(g.id)}?daily=${day}"><img alt="" loading="lazy" src="/games/art/${g.thumbnail}"><div><b>${g.title}</b><small>${objective(task, t)}</small></div><strong>${done.includes(g.id) ? "✓" : "+" + task.xp + " XP"}</strong></a>`;
   })
   .join("")}</section>`;
}
export function calendar(p: Profile, days = 7) {
  const day = today();
  return `<div class="calendar">${Array.from(
    { length: days },
    (_, j) => day - days + 1 + j,
  )
    .map((d) => {
      const date = new Date(d * 86400000);
      const done = p.calendar.includes(d);
      return `<span class="${done ? "active" : ""}" ${d === day ? 'aria-current="date"' : ""} title="${date.toISOString().slice(0, 10)}">${date.getUTCDate()}${done ? " ✓" : ""}</span>`;
    })
    .join("")}</div>`;
}
export function dailyPage(p: Profile, catalog: Listing[], t: Copy) {
  return `<section class="daily-page"><div class="daily-intro"><div><div class="eyebrow"><i></i>${new Date().toLocaleDateString(p.language, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</div><h1>ATS Daily<b>.</b></h1>
 <p>${t("Earn XP across three games. One completed challenge keeps your streak going.", "Gana XP en tres juegos. Completa un reto para mantener tu racha.")}</p></div>
 <div class="daily-log"><strong>${t("Streak", "Racha")} · ${streak(p)} ${streak(p) === 1 ? t("day", "día") : t("days", "días")}</strong>${calendar(p, 14)}<small>${t("Days you completed a challenge · UTC", "Días en que superaste un reto · UTC")}</small></div></div>
 ${daily(p, catalog, t)}${daily(p, catalog, t, true)}<section id="tactics"></section>${daily(p, catalog, t, "boards")}<h2>${t("Practice games", "Juegos para practicar")}</h2></section>`;
}
export function awardDaily(
  p: Profile,
  task: Task,
  score: number,
  victory: boolean,
  day = today(),
) {
  if (
    day !== task.day ||
    p.challengeDay > day ||
    (task.target !== undefined ? score < task.target : !victory)
  )
    return 0;
  if (day !== p.challengeDay) {
    p.challengeDay = day;
    p.completed = [];
  }
  if (p.completed.includes(task.id)) return 0;
  p.completed.push(task.id);
  const main = schedule(day);
  const earnsBonus =
    main.some((m) => m.id === task.id) &&
    main.every((m) => p.completed.includes(m.id));
  const xp = task.xp + (earnsBonus ? config.bonus : 0);
  p.xp += xp;
  if (day > p.streakDay) {
    p.streak = streak(p, day) + 1;
    p.streakDay = day;
    p.calendar = [...p.calendar.filter((n) => n > day - 31), day];
  }
  return xp;
}
export function challenge(g: Listing, url: URL, day = today()) {
  if (!g.seeded && !g.opponent) return;
  if (url.searchParams.get("daily") === String(day)) {
    const task: Task | undefined = [
      ...schedule(day),
      ...extras(day),
      ...boardTasks(day),
    ].find((task) => task.id === g.id);
    if (task)
      return {
        task,
        seed: task.seed,
        race: task.race,
        level: task.level,
        kind: "daily" as const,
      };
  }
  if (!g.seeded) return;
  const [payload, encoded, ...extra] = url.hash.split("~");
  if (extra.length) return;
  let name = "";
  if (encoded) {
    if (encoded.length > 216) return;
    try {
      name = playerName(decodeURIComponent(encoded));
    } catch {
      return;
    }
  }
  const options = g.raceOptions;
  const match = options
    ? /^#duel=2\.(\d{1,10})\.(\d{1,9})\.(\d)\.(\d{1,2})\.(\d{1,2})$/.exec(
        payload,
      )
    : /^#duel=1\.(\d{1,10})\.(\d{1,9})\.([012])$/.exec(payload);
  if (
    options &&
    match &&
    (+match[3] >= options.levels ||
      +match[4] >= options.tracks ||
      +match[5] >= options.vehicles)
  )
    return;
  if (match && +match[1] <= 4294967295 && +match[2] > 0)
    return {
      seed: +match[1],
      score: +match[2],
      level: +match[3],
      name,
      race: options ? { track: +match[4], vehicle: +match[5] } : undefined,
      kind: "friend" as const,
    };
}
function playerName(name: string) {
  return Array.from(
    name
      .normalize("NFC")
      .replace(/[^\p{L}\p{N}_ .-]/gu, "")
      .trim(),
  )
    .slice(0, 18)
    .join("");
}
export function invitation(
  g: Listing,
  seed: number,
  score: number,
  level: number,
  nickname = "",
  race?: RaceSetup,
) {
  const name = playerName(nickname);
  const query = g.modes?.find((m) => m.id === g.id);
  return (
    browsingPath(g.modes?.[0].id ?? g.id) +
    (query ? "?mode=" + query.key : "") +
    (race ? "#duel=2." : "#duel=1.") +
    (seed >>> 0) +
    "." +
    score +
    "." +
    level +
    (race ? "." + race.track + "." + race.vehicle : "") +
    (name ? "~" + encodeURIComponent(name) : "")
  );
}
