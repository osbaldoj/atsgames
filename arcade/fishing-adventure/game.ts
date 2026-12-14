import { Campaign, launch, cycle } from "../studio/campaign";
import { landscape, poly } from "../studio/paint";
import { box, dot, line, label, type Pen } from "../quick/art";

const species = [
  ["Perch", "Perca"],
  ["Trout", "Trucha"],
  ["Pike", "Lucio"],
  ["Bream", "Brema"],
  ["Carp", "Carpa"],
  ["Salmon", "Salmón"],
  ["Koi", "Koi"],
  ["Bass", "Róbalo"],
  ["Moonfin", "Luneta"],
];
const colors = [
  "#ffd56e",
  "#f99874",
  "#bde887",
  "#f5c48a",
  "#d88762",
  "#ffa999",
  "#ff7450",
  "#7bcbb8",
  "#b59bff",
];
const ids = cycle(species.length);
function fish(c: Pen, x: number, y: number, size: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  poly(c, color, -7, 0, -18, -8, -17, 7);
  poly(c, color, -4, -3, 1, -9, 6, -4);
  box(c, -11, -6, 24, 12, 6, color);
  dot(c, 7, -1, 2, "#122132");
  line(c, -6, 3, 3, 3, "#fff9", 2);
  c.restore();
}
export class Play extends Campaign {
  phase = 0;
  pull = 0;
  strain = 0;
  specimen = 0;
  start = 0;
  initial() {
    return { cash: 0, rod: 0, lake: 0, found: 0, catchCount: 0 };
  }
  name(i: number) {
    return this.t(species[i][0], species[i][1]);
  }
  count() {
    return ids.filter((i) => this.s.found & (1 << i)).length;
  }
  refresh() {
    this.status = this.count() + "/9 · $" + this.s.cash;
    this.hint = [
      this.t(
        "Cast when the float lines up with a fish. Find three species at each lake.",
        "Lanza cuando el flotador pase sobre un pez. Hay tres especies en cada lago.",
      ),
      this.t("Wait for the splash…", "Espera el chapoteo…"),
      this.t("Tap to hook it!", "¡Toca para enganchar!"),
      this.t(
        "Tap to reel in. Let the tension cool before the line snaps.",
        "Toca para recoger. Deja que baje la tensión para que el hilo no se rompa.",
      ),
    ][this.phase];
    if (this.count() === species.length) this.end(true);
  }
  x() {
    return 180 + 139 * Math.sin(this.clock * 1.35);
  }
  position(i: number) {
    return 62 + 118 * i + 16 * Math.sin(i * 3 + this.clock * 0.82);
  }
  act(i: number) {
    if (i === 1 && !this.phase) {
      this.s.lake = (this.s.lake + 1) % 3;
      this.commit();
      return;
    }
    if (i === 2 && !this.phase) {
      if (this.s.rod === 3 || !this.pay(25 * (this.s.rod + 1))) return;
      this.s.rod++;
      this.commit();
      return;
    }
    if (i !== 0) return;
    if (this.phase === 0) {
      let slot = 0;
      for (let j = 1; j < 3; j++)
        if (
          Math.abs(this.x() - this.position(j)) <
          Math.abs(this.x() - this.position(slot))
        )
          slot = j;
      this.specimen = this.s.lake * 3 + slot;
      this.phase = 1;
      this.start = this.clock;
      this.sound(295);
    } else if (this.phase === 1) {
      this.escape();
      return;
    } else if (this.phase === 2) {
      this.phase = 3;
      this.pull = 0.14;
      this.strain = 0.12;
      this.sound(770);
    } else {
      this.strain += 0.25 - this.s.rod * 0.02;
      if (this.strain >= 1) {
        this.escape();
        return;
      }
      this.pull += 0.19 + this.s.rod * 0.035 - (this.specimen % 3) * 0.025;
      if (this.pull >= 1) {
        const reward = 12 + (this.specimen % 3) * 8;
        this.s.found |= 1 << this.specimen;
        this.s.cash += reward;
        this.s.catchCount++;
        this.phase = 0;
        this.say(this.name(this.specimen) + "   +$" + reward);
        this.commit(reward * 5, 186, 218);
        return;
      }
      this.sound(410 + this.pull * 200);
    }
    this.refresh();
  }
  escape() {
    this.phase = 0;
    this.sound(150);
    this.say(this.t("It slipped away", "Se escapó"));
    this.refresh();
  }
  step(dt: number) {
    super.step(dt);
    if (this.phase === 1 && this.clock - this.start > 1 + this.roll() * 1.6) {
      this.phase = 2;
      this.start = this.clock;
      this.sound(899);
      this.refresh();
    }
    if (this.phase === 2 && this.clock - this.start > 1.8) this.escape();
    if (this.phase === 3) {
      this.strain = Math.max(0, this.strain - dt * 0.5);
      this.pull -= dt * 0.065;
      if (this.pull < 0) this.escape();
    }
  }
  key(k: string) {
    if (k === "boost" || k === "ok")
      this.act(this.phase ? 0 : Math.max(0, this.focusId));
    else if (k === "secondary") this.act(1);
    else if (k === "use") this.act(2);
    else super.key(k);
  }
  paint(c: Pen) {
    this.begin();
    const s = this.s;
    landscape(c, s.lake, this.clock);
    const x = this.phase ? this.position(this.specimen % 3) : this.x();
    const y = 207 + 3 * Math.sin(this.clock * 5);
    for (let j = 0; j < 3; j++) {
      const i = s.lake * 3 + j,
        u = this.position(j);
      fish(c, u, 247 + Math.sin(this.clock * 2 + j) * 5, 1.4, colors[i]);
      box(c, 8 + j * 117, 266, 110, 23, 8, "#101f34cd");
      label(
        c,
        63 + j * 117,
        278,
        (s.found & (1 << i) ? "✓ " : "") + this.name(i),
        12,
        colors[i],
      );
    }
    line(c, 0, 309, 92, 129, "#231b36", 6);
    line(c, 0, 307, 91, 130, "#dd9045", 3);
    line(c, 92, 129, x, y, "#fff9", 1.4);
    dot(c, x, y, 7, "white");
    dot(c, x, y - 3, 5, "#db4935");
    if (this.phase === 2) {
      dot(c, x, y - 36, 19, "#ffb542");
      label(c, x, y - 35, "!", 28, "#082033");
    }
    if (this.phase === 3) {
      for (const [i, n] of [this.pull, this.strain].entries()) {
        box(c, 14, 300 + i * 19, 330, 13, 6, "#172038");
        box(c, 14, 300 + i * 19, n * 330, 13, 6, i ? "#ff765e" : "#66efca");
      }
    } else {
      this.button(
        c,
        1,
        8,
        296,
        164,
        46,
        this.t("Lake ", "Lago ") + (s.lake + 1) + " / 3  ↻",
      );
      this.button(
        c,
        2,
        178,
        296,
        174,
        46,
        this.t("Rod ", "Caña ") + (s.rod + 1),
        s.rod === 3 ? "MAX" : "+  $" + 25 * (s.rod + 1),
      );
    }
    this.button(
      c,
      0,
      8,
      350,
      344,
      50,
      [
        this.t("Cast", "Lanzar"),
        this.t("Wait…", "Espera…"),
        this.t("Hook!", "¡Enganchar!"),
        this.t("Reel in", "Recoger"),
      ][this.phase],
      "",
      true,
      this.phase === 2 ? "#ffc65c" : this.accent,
    );
    this.targets.push({ id: 0, x: 0, y: 32, w: 360, h: 260 });
    this.ribbon(
      c,
      this.t("Fish caught  ", "Capturas  ") +
        s.catchCount +
        "   •   " +
        [
          this.t("Alpine", "Alpino"),
          this.t("Sunset", "Ocaso"),
          this.t("Aurora", "Aurora"),
        ][s.lake],
    );
  }
}
export const create = launch(Play, "#69e9d7");
