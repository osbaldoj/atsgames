export const rock = -1;
export const slots = [3, 4, 5, 4, 3].flatMap((n, j) =>
  Array.from({ length: n }, (_, i) => ({
    x: 160 + (i - (n - 1) / 2) * 60,
    y: 160 + (j - 2) * 52,
  })),
);
export const center = slots.findIndex((p) => p.x === 160 && p.y === 160);
export const neighbors = slots.map((p) =>
  slots.flatMap((q, i) =>
    p !== q && Math.hypot(q.x - p.x, q.y - p.y) < 63 ? [i] : [],
  ),
);
export function hit(x: number, y: number) {
  return slots.findIndex((p) => {
    const a = Math.abs(p.x - x),
      b = Math.abs(p.y - y);
    return a <= 30 && b + a / Math.sqrt(3) <= 34.65;
  });
}
export function step(i: number, dir: string) {
  const p = slots[i];
  const dx = Number(dir === "right") - Number(dir === "left"),
    dy = Number(dir === "down") - Number(dir === "up");
  const choices = neighbors[i].filter((k) =>
    dx
      ? slots[k].y === p.y && (slots[k].x - p.x) * dx > 0
      : (slots[k].y - p.y) * dy > 0,
  );
  return choices[0] ?? i;
}
export function group(cells: number[], i: number) {
  const found = [i];
  for (const k of found)
    for (const j of neighbors[k])
      if (cells[k] === cells[j] && !found.includes(j)) found.push(j);
  return found;
}
export function place(board: number[], i: number, value: number) {
  const cells = board.slice(),
    waves: number[][] = [];
  let points = 2;
  cells[i] = value;
  for (;;) {
    const linked = group(cells, i);
    if (linked.length < 3) break;
    waves.push(linked);
    for (const j of linked) if (j !== i) cells[j] = 0;
    cells[i] *= 2;
    points += linked.length * cells[i];
  }
  return { cells, points, waves, i, value };
}
export type Impact = ReturnType<typeof place>;
