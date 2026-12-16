export function notify(label: string, kind?: "achievement") {
  const el = document.createElement("div");
  el.className = kind ? "reward " + kind : "reward";
  el.setAttribute("role", "status");
  el.textContent = label;
  document.body.append(el);
  setTimeout(() => el.remove(), 2400);
}
export class Burst {
  private pool: {
    x: number;
    y: number;
    dx: number;
    dy: number;
    life: number;
    color: string;
  }[] = [];
  private next = 0;
  constructor(public capacity = 64) {}
  emit(x: number, y: number, color: string, n: number, force = 70) {
    for (let j = 0; j < n; j++) {
      const a = j * 2.399,
        s = force * (0.35 + Math.random() * 0.65);
      const p = (this.pool[this.next] ??= {
        x: 0,
        y: 0,
        dx: 0,
        dy: 0,
        life: 0,
        color,
      });
      p.x = x;
      p.y = y;
      p.dx = Math.cos(a) * s;
      p.dy = Math.sin(a) * s;
      p.color = color;
      p.life = 0.26 + Math.random() * 0.32;
      this.next = (this.next + 1) % this.capacity;
    }
  }
  draw(c: CanvasRenderingContext2D, dt: number) {
    for (const p of this.pool)
      if (p.life > 0) {
        p.x += p.dx * dt;
        p.y += p.dy * dt;
        p.life -= dt;
        c.fillStyle = p.color;
        c.globalAlpha = Math.min(1, Math.max(0, p.life * 3));
        c.fillRect(p.x, p.y, 3, 3);
      }
    c.globalAlpha = 1;
  }
}
