declare const __QA__: boolean;
export type EventName =
  | "board_match"
  | "game_impression"
  | "game_open"
  | "game_start"
  | "game_end"
  | "game_completed"
  | "game_abandoned"
  | "game_restart"
  | "game_resume"
  | "game_pause"
  | "game_exit"
  | "session_duration"
  | "score"
  | "level_reached"
  | "player_death"
  | "achievement_unlocked"
  | "control_method"
  | "performance_category"
  | "multiplayer_invitation"
  | "multiplayer_match_completed"
  | "favorite_added"
  | "fps"
  | "game_error";
type Event = {
  name: EventName;
  at: number;
  fields: Record<string, string | number | boolean>;
};
export function telemetry(
  report?: (name: EventName, fields: Event["fields"]) => void,
) {
  const ring: Event[] = [];
  if (__QA__) Object.assign(window, { atsEvents: () => ring.slice() });
  return (name: EventName, fields: Event["fields"] = {}) => {
    if (!__QA__) return report?.(name, fields);
    if (ring.length >= 256) ring.shift();
    ring.push({ name, at: performance.now(), fields });
  };
}
