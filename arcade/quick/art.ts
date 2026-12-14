import { canvasLabel } from "../kit/type";
export type Pen = CanvasRenderingContext2D;
export const colors = [
  "#42edbf",
  "#ff7848",
  "#69b8ff",
  "#ffcf54",
  "#c498ff",
  "#ff6390",
  "#ccf369",
];
export const tau = Math.PI * 2;
export function box(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | number[],
  color: string | CanvasGradient,
) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
export function dot(
  c: Pen,
  x: number,
  y: number,
  r: number,
  color: string | CanvasGradient,
) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
export function ring(
  c: Pen,
  x: number,
  y: number,
  r: number,
  color: string,
  width = 1,
) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.stroke();
}
export function line(
  c: Pen,
  x: number,
  y: number,
  X: number,
  Y: number,
  color: string,
  width = 2,
) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.stroke();
}
export function label(
  c: Pen,
  x: number,
  y: number,
  s: string | number,
  size = 14,
  color = "#fff",
) {
  c.fillStyle = color;
  c.font = canvasLabel(size);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(String(s), x, y);
}
export function halo(c: Pen, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  dot(c, x, y, r, g);
}
export function jewel(c: Pen, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(
    x - r * 0.28,
    y - r * 0.4,
    r * 0.05,
    x,
    y,
    r,
  );
  g.addColorStop(0, "#fff");
  g.addColorStop(0.19, color);
  g.addColorStop(0.8, color);
  g.addColorStop(1, "#172337");
  dot(c, x, y, r, g);
  ring(c, x, y, r - 0.6, color, 1.2);
  dot(c, x - r * 0.27, y - r * 0.42, r * 0.15, "#ffffffcf");
}
export function tile(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  r = 5,
) {
  box(c, x, y, w, h, r, color);
  box(c, x, y + h * 0.58, w, h * 0.42, [0, 0, r, r], "#06112834");
  box(c, x + 2, y + 1, w - 4, Math.max(h * 0.09, 2), 2, "#ffffff47");
}
export function hole(c: Pen, x: number, y: number, r: number, hue = "#ff863d") {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  halo(c, 0, 0, 3, hue + "80");
  dot(c, 0, 0, 1, "#05040a");
  for (let i = 0; i < 12; i++) {
    c.strokeStyle = i < 9 ? hue + "38" : "#fff4c8";
    c.lineWidth = 0.04;
    c.beginPath();
    c.arc(0, 0, 1.38 - i * 0.035, Math.PI, tau);
    c.stroke();
    c.beginPath();
    c.ellipse(0, 0.13, 2.55 - i * 0.093, 0.45 - i * 0.024, 0, 0, Math.PI);
    c.stroke();
  }
  c.restore();
}
export function ship(c: Pen, x: number, y: number, angle = 0, scale = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  halo(c, 0, 11, 15, "#50c2ffb0");
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.fillStyle = "#f5f7ff";
    c.beginPath();
    c.moveTo(0, -16);
    c.lineTo(13, 11);
    c.lineTo(0, 7);
    c.fill();
    c.fillStyle = "#ff7848";
    c.beginPath();
    c.moveTo(9, -1);
    c.lineTo(14, 12);
    c.lineTo(7, 9);
    c.fill();
    c.restore();
  }
  box(c, -3, -6, 6, 11, 3, "#1a3a62");
  box(c, -2, 9, 4, 8, 2, "#7eeaff");
  c.restore();
}
export function rock(c: Pen, x: number, y: number, r: number, a: number) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(r, r);
  c.beginPath();
  for (let i = 0; i < 11; i++) {
    const b = (i * tau) / 11,
      d = 0.91 + 0.1 * Math.sin(i * 4 + r);
    c.lineTo(Math.cos(b) * d, Math.sin(b) * d);
  }
  c.closePath();
  c.fillStyle = "#55647f";
  c.fill();
  c.lineWidth = 0.09;
  c.strokeStyle = "#9cacca";
  c.stroke();
  c.clip();
  dot(c, 0.37, 0.43, 0.96, "#354055");
  dot(c, -0.28, -0.27, 0.28, "#212943");
  dot(c, 0.42, 0.2, 0.19, "#1d293c");
  c.restore();
}
