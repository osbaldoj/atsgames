import { Ride, colors } from "./sim";
import { Pen, ink, cream } from "./pen";
const skin = "#f8b27a",
  blue = "#424176";
export function skater(p: Pen, g: Ride, unit: number) {
  const c = p.c,
    t = g.time;
  const shirt = colors[g.skin],
    flip = g.spin > 0 ? Math.PI * 2 * (1 - g.spin / g.cfg.flip) : 0;
  const crouch = g.on
    ? Math.max(g.approaching?.ready ? 0.47 : 0, g.flash * 5)
    : Math.min(1, g.air * 8, 0.62 + g.y * 0.43);
  const hip = -83 + 22 * crouch + 3 * Math.sin(t * 8),
    chest = hip - 61 + 8 * crouch;
  const x = 7 + 14 * crouch;
  const reach = g.grind ? 1 : g.on ? 0.35 : 0.73;
  const foot = -24 - 19 * Math.sin(flip * 0.5);
  const push = g.on && !g.grind ? Math.max(0, Math.sin(g.x * 1.28)) ** 2 : 0;
  const rear = -33 - 45 * push;
  c.save();
  c.scale(unit / 100, unit / 100);
  c.rotate(g.surface ? -0.25 : g.recover > 1.09 ? -0.42 : 0);
  // The deck rotates around its center while the rider keeps a stable silhouette.
  c.save();
  c.translate(0, -12);
  c.rotate(g.on ? 0 : Math.min(0.21, -g.vel * 0.035));
  if (g.trick === 2) c.scale(Math.cos(flip), 1);
  if (g.trick === 1) c.scale(1, Math.cos(flip));
  if (g.trick === 3) c.rotate(flip);
  for (const s of [-1, 1]) {
    p.dot(ink, 41 * s, 5, 8);
    p.dot(cream, 41 * s, 5, 5);
    p.dot(ink, 41 * s, 5, 2);
  }
  p.stroke(ink, 11, -67, -11, -53, -4, 53, -4, 67, -11);
  p.stroke(
    g.awards >= 3 ? "#ffdc36" : shirt,
    5,
    -67,
    -10,
    -53,
    -3,
    53,
    -3,
    67,
    -10,
  );
  p.stroke(cream, 2, -28, -5, 37, -5);
  c.restore();
  function limb(col: string, width: number, ...joints: number[]) {
    p.stroke(ink, width + 6, ...joints);
    p.stroke(col, width, ...joints);
  }
  // Far arm, legs, shoes.
  limb(
    skin,
    13,
    x,
    chest + 10,
    44,
    chest + 25 - 27 * reach,
    47 + 43 * reach,
    chest + 55 - reach * 78,
  );
  p.dot(ink, 46 + 43 * reach, chest + 55 - reach * 78, 10);
  p.dot(skin, 46 + 43 * reach, chest + 55 - reach * 78, 7);
  limb(
    blue,
    20,
    0,
    hip,
    29 + 26 * crouch,
    hip + 22 - 18 * crouch,
    34,
    foot - 6,
  );
  limb(
    "#58568f",
    21,
    -13,
    hip,
    -10 - 23 * crouch - 22 * push,
    hip + 21 - 27 * crouch,
    rear,
    foot - 3 + 11 * push,
  );
  p.stroke(
    "#9b91bf",
    4,
    -15,
    hip - 2,
    -16 - 23 * crouch - 22 * push,
    hip + 22 - 27 * crouch,
    rear - 5,
    foot - 7 + 11 * push,
  );
  for (const s of [34, rear]) {
    const y = foot + (s === rear ? 11 * push : 0);
    p.stroke(ink, 15, s - 7, y - 3, s + 13, y);
    p.stroke(cream, 5, s - 10, y + 2, s + 14, y + 3);
    p.stroke(shirt, 4, s - 5, y - 7, s + 4, y - 5);
  }
  // Windblown hood, jacket and scarf.
  p.poly(
    ink,
    -31,
    hip + 3,
    -25,
    chest + 14,
    x - 7,
    chest - 8,
    x + 25,
    chest + 12,
    18,
    hip + 4,
  );
  p.poly(
    shirt,
    -27,
    hip - 1,
    -21,
    chest + 15,
    x - 6,
    chest - 3,
    x + 20,
    chest + 11,
    14,
    hip - 1,
  );
  p.poly(
    "#311c504d",
    -25,
    hip - 1,
    x - 13,
    chest + 21,
    11,
    hip - 15,
    14,
    hip - 1,
  );
  p.stroke(cream, 4, -16, hip - 9, 9, hip - 9);
  limb(shirt, 21, x - 13, chest + 14, -42, chest + 28 - 22 * reach);
  limb(
    skin,
    13,
    -42,
    chest + 28 - 22 * reach,
    -57 - 38 * reach,
    chest + 52 - 63 * reach,
  );
  p.dot(ink, -57 - 38 * reach, chest + 52 - 63 * reach, 10);
  p.dot(skin, -57 - 38 * reach, chest + 52 - 63 * reach, 7);
  p.dot(shirt, x - 14, chest + 13, 10);
  p.stroke(
    ink,
    12,
    x,
    chest + 5,
    x - 33,
    chest - 1,
    x - 69,
    chest + Math.sin(t * 10) * 6,
  );
  p.stroke(
    "#ffcf44",
    7,
    x,
    chest + 5,
    x - 33,
    chest - 1,
    x - 69,
    chest + Math.sin(t * 10) * 6,
  );
  // Helmet, face and tinted visor.
  c.translate(x + 6, chest - 24);
  c.rotate(0.09 + g.vel * 0.016);
  p.dot(ink, 0, 0, 32, 33);
  p.dot(skin, 7, 4, 23, 24);
  p.dot(ink, -24, -2, 16);
  p.dot(ink, -19, 13, 13);
  p.dot(ink, 0, -10, 35, 27);
  p.dot(shirt, 0, -12, 31, 22);
  p.poly(ink, -29, 3, 0, -10, 39, -7, 43, 2, 0, 5);
  p.stroke(cream, 4, -22, -21, -9, -28, 0, -28);
  p.dot(ink, 13, 6, 6, 9);
  p.dot("#9ff8ff", 15, 3, 2, 3);
  p.dot(ink, 28, 5, 4, 7);
  p.stroke(ink, 3, 14, 19, 19, 21, 24, 18);
  p.dot(ink, -12, 7, 10);
  p.dot(cream, -12, 7, 7);
  p.dot(shirt, -12, 7, 4);
  if (g.awards >= 6) {
    p.poly(
      g.awards === 12 ? "#fff3a2" : "#ffe03f",
      -22,
      -27,
      -26,
      -44,
      -15,
      -39,
      -8,
      -52,
      -1,
      -37,
      11,
      -41,
      5,
      -26,
    );
    p.dot(g.awards === 12 ? "#ff4452" : ink, -8, -35, 3);
  }
  c.restore();
}
