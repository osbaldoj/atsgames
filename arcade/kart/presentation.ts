import { q, type Copy } from "../kit/core";
import { driftBurst, type Race } from "./sim";
import { laps, pilots } from "./content";

export const panel = `<div class="krScore"><strong></strong><span></span><div></div></div>
 <div class="krCall"></div>
 <div class="krGrid" hidden><div class="krTrack"></div><div class="krSignals"><i></i><i></i><i></i></div><b></b></div>
 <div class="krFinish" hidden><span></span><strong></strong><b></b><small></small></div>`;

// Derive all presentation from the local pilot in the authoritative race snapshot.
export class RaceHUD {
  private grid = q(".krGrid");
  private signs = q(".krSignals");
  private pilot = q(".krGrid b");
  private track = q(".krTrack");
  private score = q(".krScore");
  private position = q(".krScore strong");
  private lap = q(".krScore span");
  private clock = q(".krScore div");
  private flag = q(".krCall");
  private ribbon = q(".krFinish");
  private title = q(".krFinish span");
  private finishRank = q(".krFinish strong");
  private driverName = q(".krFinish b");
  private time = q(".krFinish small");
  private lastRank = 0;
  private lastLap = -1;
  private lastCount = 4;
  constructor(
    private t: Copy,
    private seat: number,
  ) {
    this.score.hidden = true;
  }
  update(r: Race) {
    const k = r.drivers[this.seat],
      { t } = this;
    const count = Math.max(0, Math.ceil(-r.elapsed));
    if (this.lastCount !== count) {
      this.lastCount = count;
      this.track.textContent = r.course.name;
      this.signs.dataset.count = String(count);
      this.pilot.textContent = count
        ? pilots[k.pilot].name + " · " + t("You", "Tú")
        : t("GO!", "¡YA!");
    }
    this.grid.hidden = r.elapsed > 0.58;
    this.score.hidden = !!k.finish && r.ended;
    if (this.lastRank !== k.rank) {
      this.lastRank = k.rank;
      this.position.textContent = k.rank + "/" + r.drivers.length;
    }
    if (this.lastLap !== k.lap) {
      this.lastLap = k.lap;
      this.lap.textContent =
        t("Lap ", "Vuelta ") + Math.min(k.lap + 1, laps) + "/" + laps;
    }
    this.clock.textContent =
      Math.max(0, k.finish || r.elapsed - k.lapStart).toFixed(2) +
      " s · " +
      Math.round(k.speed * 3.6) +
      " km/h";
    if (k.finish && r.ended && k.active >= 2) {
      if (this.ribbon.hidden) {
        this.title.textContent =
          k.rank === 1 ? t("Winner", "Victoria") : t("Finish", "Meta");
        this.finishRank.textContent = "#" + k.rank;
        this.driverName.textContent =
          pilots[k.pilot].name + " · " + k.finish.toFixed(2) + " s";
        this.time.textContent =
          t("Best lap", "Mejor vuelta") + " " + k.best.toFixed(2) + " s";
        this.ribbon.dataset.rank = String(k.rank);
        this.ribbon.hidden = false;
      }
      this.flag.textContent = "";
      return;
    }
    let message = "";
    if (k.finish)
      message =
        "#" + k.rank + (!r.ended ? " · " + t("Waiting", "Esperando") : "");
    else if (r.elapsed > 0.58) {
      if (k.lap > 0 && r.elapsed - k.lapStart < 1.5)
        message =
          (k.lap === laps - 1
            ? t("Final lap", "Última vuelta")
            : t("Lap ", "Vuelta ") + (k.lap + 1)) +
          " · ★ " +
          k.best.toFixed(2) +
          " s";
      else if (k.slow) message = t("Slow", "Lento");
      else if (k.jump) message = t("Air", "Aire");
      else if (k.inside) message = t("Shortcut", "Atajo");
      else if (k.boost) message = "Turbo";
      else if (k.drift >= driftBurst.charged)
        message = t("Release · Turbo+", "¡Suelta! · Turbo+");
      else if (k.drift > driftBurst.min) message = t("Release!", "¡Suelta!");
    }
    if (this.flag.textContent !== message) this.flag.textContent = message;
  }
}
