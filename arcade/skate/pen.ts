export const ink = "#211d3a",
  cream = "#fff5cd";
export class Pen {
  constructor(public c: CanvasRenderingContext2D) {}
  rect(col: string, x: number, y: number, w: number, h: number) {
    this.c.fillStyle = col;
    this.c.fillRect(x, y, w, h);
  }
  dot(col: string, x: number, y: number, w: number, h = w) {
    const c = this.c;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, 6.2832);
    c.fillStyle = col;
    c.fill();
  }
  path(a: number[]) {
    const c = this.c;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
  }
  poly(col: string, ...a: number[]) {
    this.path(a);
    this.c.fillStyle = col;
    this.c.fill();
  }
  stroke(col: string, size: number, ...a: number[]) {
    this.path(a);
    this.c.lineJoin = "round";
    this.c.lineCap = "round";
    this.c.strokeStyle = col;
    this.c.lineWidth = size;
    this.c.stroke();
  }
}
