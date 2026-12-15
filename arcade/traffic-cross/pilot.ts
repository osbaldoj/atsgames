// QA only. Plan each crossing from a safe curb, then use ordinary key presses.
// A route must be solvable at a human rhythm, with margins around the moves.
import { Play } from "./game";
import { tuning as cfg, type Route } from "./city";
export function pilot(route: Route, start = 0, spacing = 18, collect = true) {
  const g = new Play(42, (s) => s, "#ffcf54");
  g.select(route);
  const inputs: string[] = [];
  const step = (key = "", ticks = spacing) => {
    if (key) g.key(key);
    for (let i = 0; i < ticks; i++) {
      g.step(1 / 60);
      inputs.push(i ? "" : key);
    }
    if (g.lives !== cfg.lives)
      throw Error("Collision on route " + route.id + " row " + g.row);
  };
  step("", start);
  while (g.row < g.goal) {
    const stamp = route.stamps.find(([r]) => r === g.row);
    const target = collect && stamp ? stamp[1] : cfg.start;
    const align = (column: number) => {
      for (let j = 0; j < cfg.columns && column !== g.column; j++)
        step(column > g.column ? "right" : "left");
      if (column !== g.column) throw Error("Unreachable stamp on " + route.id);
    };
    align(target);
    let length = 1;
    while (g.lanes[g.row + length].kind !== "park") length++;
    const detour =
      collect && route.stamps.find(([r]) => r > g.row && r < g.row + length);
    const column = detour ? detour[1] : cfg.start;
    align(column);
    function clear(wait: number, interval: number) {
      let x = g.x;
      for (let i = 1; i <= length; i++) {
        const row = g.row + i,
          l = g.lanes[row];
        const when = g.clock + (wait + (i - 1) * interval + cfg.hop) / 60;
        if (l.kind === "park") {
          const col = Math.floor(x / cfg.cell);
          if (
            col !== column ||
            route.blocks.some(([r, c]) => r === row && c === col)
          )
            return false;
          continue;
        }
        for (let j = -4; j <= interval - cfg.hop + 5; j++) {
          if (
            g.hazard(
              row,
              x + (l.kind === "raft" ? (l.speed * Math.max(0, j)) / 60 : 0),
              when + j / 60,
            )
          )
            return false;
        }
        if (l.kind === "raft") x += (l.speed * (interval - cfg.hop)) / 60;
      }
      return true;
    }
    let wait = 0,
      interval = spacing;
    while (wait < 1200 && !clear(wait, interval)) {
      interval += 3;
      if (interval > spacing + 6) {
        interval = spacing;
        wait += 3;
      }
    }
    if (wait >= 1200)
      throw Error("No gap on route " + route.id + " at " + g.row);
    step("", wait);
    for (let k = 0; k < length; k++) step("up", interval);
  }
  for (let i = 0; i < cfg.columns && !g.won; i++) step("boost");
  return { g, inputs };
}
