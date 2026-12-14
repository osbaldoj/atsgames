import { Campaign, launch, slots, cycle, outline } from "../studio/campaign";
import { landscape, poly, pine, house } from "../studio/paint";
import { shuffle } from "../quick/series";
import { random, type Touch } from "../quick/model";
import { box, dot, line, label, type Pen } from "../quick/art";
const sizes = [3, 4, 5],
  width = 320,
  top = 42;
function postcard(c: Pen, scene: number) {
  landscape(c, scene);
  if (scene === 0) {
    poly(c, "#244439", 0, 257, 86, 227, 146, 246, 168, 270, 0, 317);
    house(c, 81, 251, "#df7238", 3, 56);
    poly(c, "#5a3240", 40, 218, 81, 186, 122, 218);
    pine(c, 32, 275, 4);
    pine(c, 132, 254, 2.5);
  } else if (scene === 1) {
    for (let j = 0; j < 3; j++) {
      const x = 190 + j * 53,
        y = 79 + (j % 2) * 44;
      dot(c, x, y, 24, "#e54659");
      box(c, x - 9, y - 23, 18, 46, 9, "#ffce5c");
      line(c, x - 14, y + 18, x - 5, y + 37, "#3e2035");
      line(c, x + 14, y + 18, x + 5, y + 37, "#3e2035");
      box(c, x - 7, y + 34, 14, 10, 2, "#602942");
    }
  } else {
    for (let i = 0; i < 12; i++) {
      const x = 22 + i * 13,
        y = 92 + Math.sin(i * 2) * 35;
      dot(c, x, y, 2, "#fff");
      if (i) line(c, x - 13, 92 + Math.sin((i - 1) * 2) * 35, x, y, "#fff8", 1);
    }
  }
  const x = [245, 106, 190][scene];
  poly(c, "#9d4042", x - 49, 276, x + 49, 276, x + 35, 290, x - 36, 290);
  poly(c, "#fff3cd", x - 43, 270, x, 194, x, 270);
  poly(c, "#ffc151", x + 6, 208, x + 39, 270, x + 6, 270);
  for (let i = 0; i < 8; i++)
    box(
      c,
      x - 34 + Math.sin(i) * 9,
      294 + i * 6,
      58 - i * 4,
      3,
      1,
      "#fdb6659c",
    );
  for (let i = 0; i < 7; i++) pine(c, 358 - i * 12, 369 - i * 3, 4 - i * 0.38);
}
function tab(c: Pen, length: number, n: number) {
  c.lineTo(length * 0.35, 0);
  if (n)
    c.bezierCurveTo(
      length * 0.62,
      length * 0.025 * n,
      length * 0.12,
      length * 0.24 * n,
      length * 0.5,
      length * 0.24 * n,
    );
  if (n)
    c.bezierCurveTo(
      length * 0.88,
      length * 0.24 * n,
      length * 0.38,
      length * 0.025 * n,
      length * 0.65,
      0,
    );
  c.lineTo(length, 0);
}
function shape(c: Pen, l: number, i: number, n: number) {
  const col = i % n,
    row = Math.floor(i / n),
    sign = (col + row) % 2 ? 1 : -1;
  c.beginPath();
  c.moveTo(0, 0);
  c.save();
  for (const v of [row > 0, col < n - 1, row < n - 1, col > 0]) {
    tab(c, l, v ? sign : 0);
    c.translate(l, 0);
    c.rotate(Math.PI / 2);
  }
  c.restore();
  c.closePath();
}
export class Play extends Campaign {
  selected = -1;
  preview = false;
  image?: HTMLCanvasElement;
  imageId = -1;
  start = -1;
  drag?: number[];
  initial() {
    return {
      levelIndex: 0,
      scene: 0,
      swaps: 0,
      ...slots("p", Array(Math.max(...sizes) ** 2).fill(-1)),
      ...slots("p", this.order(sizes[0], this.seed)),
    };
  }
  order(n: number, seed: number) {
    const a = shuffle(cycle(n * n), random(seed));
    if (a.every((v, i) => v === i)) a.push(a.shift()!);
    return a;
  }
  size() {
    return sizes[this.s.levelIndex];
  }
  match() {
    return cycle(this.size() ** 2).filter((i) => this.s["p" + i] === i).length;
  }
  refresh() {
    const n = this.size();
    this.status =
      this.match() +
      " / " +
      n * n +
      " · " +
      this.s.swaps +
      this.t(" swaps", " cambios");
    this.hint = this.t(
      "Swap two pieces by tapping or dragging. Choose a picture and difficulty before you start.",
      "Toca dos piezas o arrastra para intercambiarlas. Elige imagen y dificultad antes de empezar.",
    );
    if (this.match() === n * n) this.end(true);
  }
  act(i: number) {
    const s = this.s;
    if (i === 27) {
      this.preview = !this.preview;
      this.selected = -1;
      return;
    }
    if (i >= 25) {
      if (s.swaps && !this.preview) {
        this.say(
          this.t(
            "Preview first to change puzzles",
            "Usa Vista antes de cambiar de imagen",
          ),
        );
        return;
      }
      const key = i === 25 ? "levelIndex" : "scene";
      s[key] = (s[key] + 1) % 3;
      this.order(this.size(), s.seed + s.scene).forEach(
        (v, j) => (s["p" + j] = v),
      );
      this.preview = false;
      this.selected = -1;
      s.swaps = 0;
      this.score = 0;
      this.commit();
      return;
    }
    if (this.preview) {
      this.preview = false;
      return;
    }
    if (this.selected === i) {
      this.selected = -1;
      return;
    }
    if (this.selected < 0) {
      this.selected = i;
      this.sound(400);
      return;
    }
    const a = "p" + i,
      b = "p" + this.selected;
    [s[a], s[b]] = [s[b], s[a]];
    this.selected = -1;
    s.swaps++;
    const found = this.match(),
      all = this.size() ** 2;
    this.score = found * 20;
    this.commit(found === all ? Math.max(25, all * 30 - s.swaps * 10) : 0);
  }
  cell(x: number, y: number) {
    const n = this.size(),
      l = width / n;
    return x >= 20 && x < 340 && y >= top && y < top + width
      ? Math.floor((x - 20) / l) + Math.floor((y - top) / l) * n
      : -1;
  }
  pointer(type: Touch, x: number, y: number) {
    const i = this.cell(x, y);
    if (type === "start") {
      this.start = i;
      if (i < 0) super.pointer(type, x, y);
    }
    if (type === "move" && this.start >= 0) this.drag = [x, y];
    if (type === "end" && this.start >= 0 && i >= 0) {
      if (this.start !== i) this.selected = this.start;
      this.act(i);
    }
    if (type === "cancel" || type === "end") {
      this.drag = undefined;
      this.start = -1;
    }
  }
  paint(c: Pen) {
    this.begin();
    const n = this.size(),
      l = width / n;
    if (this.imageId !== this.s.scene || !this.image) {
      this.image = document.createElement("canvas");
      this.image.width = this.image.height = 720;
      const g = this.image.getContext("2d")!;
      g.scale(2, 2);
      postcard(g, this.s.scene);
      this.imageId = this.s.scene;
    }
    box(c, 0, 0, 360, 408, 0, "#142235");
    const draw = (i: number, x: number, y: number) => {
      const v = this.s["p" + i],
        fixed = i === v;
      c.save();
      c.translate(x + l / 2, y + l / 2);
      if (!fixed) c.scale(0.68, 0.68);
      c.translate(-l / 2, -l / 2);
      shape(c, l, v, n);
      c.clip();
      c.drawImage(
        this.image!,
        -(v % n) * l,
        -Math.floor(v / n) * l,
        width,
        width,
      );
      c.strokeStyle = fixed ? "#befff870" : "#ffe4b0";
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    };
    if (this.preview)
      this.targets.push({ id: 27, x: 20, y: top, w: width, h: width });
    else
      for (let i = 0; i < n * n; i++) {
        const x = 20 + (i % n) * l,
          y = top + Math.floor(i / n) * l;
        box(c, x + 1, y + 1, l - 2, l - 2, 7, "#27364d");
        this.target(c, i, x, y, l, l);
      }
    if (this.preview) c.drawImage(this.image, 20, top, width, width);
    else {
      for (let i = 0; i < n * n; i++) {
        const x = 20 + (i % n) * l,
          y = top + Math.floor(i / n) * l;
        if (!this.drag || this.start !== i) draw(i, x, y);
        if (this.selected === i)
          outline(c, x + 1, y + 1, l - 2, l - 2, this.accent, 3);
      }
      if (this.drag)
        draw(this.start, this.drag[0] - l / 2, this.drag[1] - l / 2);
    }
    this.ribbon(
      c,
      [
        this.t("Cabin lake", "Cabaña del lago"),
        this.t("Balloon festival", "Festival de globos"),
        this.t("Midnight sail", "Viaje nocturno"),
      ][this.s.scene],
    );
    this.button(c, 25, 8, 368, 95, 36, n + " × " + n + " ↻");
    this.button(
      c,
      26,
      110,
      368,
      114,
      36,
      this.t("Picture ", "Imagen ") + (this.s.scene + 1),
    );
    this.button(
      c,
      27,
      231,
      368,
      121,
      36,
      this.preview ? this.t("Return", "Volver") : this.t("Preview", "Vista"),
      "",
      true,
    );
  }
}
export const create = launch(Play, "#ffc97c");
