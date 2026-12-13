// Center to edge, mirrored horizontally. Each digit is the height of a stack.
const patterns = [
  ["Dawn", "Alba", "110 111 211 211 111 110"],
  ["Gate", "Umbral", "111 212 101 101 111"],
  ["Raindrop", "Gota", "100 110 210 211 221 111 110"],
  ["Valley", "Valle", "001 011 111 121 111 011 001"],
  ["Spring", "Manantial", "110 111 121 211 121 111 110"],
  ["Lake", "Lago", "110 111 011 012 011 111 110"],
  ["Kite", "Cometa", "1000 1100 2110 2211 2110 1100 1000"],
  ["Isles", "Islas", "011 021 011 111 011 121 011"],
  ["Fern", "Helecho", "100 111 210 211 210 111 100"],
  ["Bridge", "Puente", "1100 1110 2211 2122 1001 1001"],
  ["Maple", "Arce", "1000 1110 2111 3221 2110 1100 1000"],
  ["Dunes", "Dunas", "0110 1121 2211 1221 1121 1110"],
  ["Arch", "Arco", "1110 2111 1221 0122 0011 0011"],
  ["Bamboo", "Bambú", "101 202 111 212 111 202 101"],
  ["Dusk", "Ocaso", "1000 2110 3111 2211 1111 1100"],
  ["Crown", "Corona", "1001 2101 2212 2111 1111 1110"],
  ["Orchid", "Orquídea", "1000 2111 2121 3210 2121 1111 1000"],
  ["Shell", "Concha", "1100 2110 3221 3321 3221 2110 1100"],
  ["Grove", "Arboleda", "0101 1212 2321 1111 1212 0101"],
  ["Fan", "Abanico", "1111 1222 2121 2210 3100 2100 1000"],
  ["Cascade", "Cascada", "2210 3121 2111 1210 1121 2111"],
  ["Shrine", "Santuario", "2100 3210 2221 1110 1211 1011 1111"],
  ["Lantern", "Farol", "1100 2221 3131 3131 2221 1100"],
  ["Butterfly", "Mariposa", "0011 1122 1231 2110 1231 1122 0011"],
  ["Terrace", "Terraza", "1111 2111 2211 3221 3322 3332"],
  ["Moon", "Luna", "1110 2221 1231 0132 1231 2221 1110"],
  ["Sail", "Vela", "1000 2100 3210 3321 1111 2221 1100"],
  ["Lotus", "Loto", "1000 2111 3221 3312 2221 1110 1100"],
  ["Peaks", "Cumbres", "1001 2102 3213 2212 1121 1111 1110"],
  ["Palace", "Palacio", "1111 2112 3222 3321 3222 2112 1111"],
] as const;
export type Cell = {
  x: number;
  y: number;
  z: number;
  above: number;
  left: number;
  right: number;
  mirror: number;
};
function layout([en, es, shape]: (typeof patterns)[number]) {
  const rows = shape.split(" "),
    width = rows[0].length * 2;
  const slots: Cell[] = [];
  for (const [y, row] of rows.entries()) {
    const heights = row.split("").reverse().join("") + row;
    for (let x = 0; x < width; x++) {
      for (let z = 0; z < Number(heights[x]); z++)
        slots.push({ x, y, z, left: -1, right: -1, above: -1, mirror: -1 });
    }
  }
  for (const s of slots) {
    const find = (x: number, z: number) =>
      slots.findIndex((c) => c.x === x && c.y === s.y && c.z === z);
    s.left = find(s.x - 1, s.z);
    s.right = find(s.x + 1, s.z);
    s.above = find(s.x, s.z + 1);
    s.mirror = find(width - s.x - 1, s.z);
  }
  return { en, es, width, height: rows.length, slots };
}
export const gardens = patterns.map(layout);
export type Layout = ReturnType<typeof layout>;
