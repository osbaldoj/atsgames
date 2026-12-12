export type MapData = {
  name: string[];
  layout: string[];
  profile: number;
  blue: number;
  red: number;
};
export const missions: MapData[] = [
  {
    name: ["First crossing", "Primer cruce"],
    layout: [".R.", "OFO", ".B."],
    profile: 0,
    blue: 36,
    red: 6,
  },
  {
    name: ["Twin rivers", "Dos ríos"],
    layout: ["ORO", "G.O", "OBO"],
    profile: 0,
    blue: 24,
    red: 15,
  },
  {
    name: ["Foothills", "Colinas"],
    layout: ["R.O", "GHO", "OFB"],
    profile: 0,
    blue: 26,
    red: 15,
  },
  {
    name: ["King’s road", "Camino real"],
    layout: [".OR", "OGO", "BO."],
    profile: 1,
    blue: 26,
    red: 17,
  },
  {
    name: ["Green watch", "Vigía verde"],
    layout: [".R.", "FOF", "H.G", "OBO"],
    profile: 0,
    blue: 22,
    red: 20,
  },
  {
    name: ["Sandbar", "Arenal"],
    layout: ["RFO", ".HG", "GFO", ".B."],
    profile: 1,
    blue: 25,
    red: 19,
  },
  {
    name: ["Gold rush", "Fiebre del oro"],
    layout: ["ORO", "GHG", "OFO", "B.O"],
    profile: 2,
    blue: 24,
    red: 17,
  },
  {
    name: ["Winding pass", "El desvío"],
    layout: ["R.O", "FOF", "G.O", "HOB"],
    profile: 1,
    blue: 25,
    red: 21,
  },
  {
    name: ["Pine gates", "Los pinos"],
    layout: [".RF", "FHF", "OG.", "BFO"],
    profile: 2,
    blue: 26,
    red: 18,
  },
  {
    name: ["High tide", "Marea alta"],
    layout: ["GR.", "O.O", "HHO", "FOB"],
    profile: 1,
    blue: 25,
    red: 22,
  },
  {
    name: ["Three gates", "Tres puertas"],
    layout: ["FRO", "GHO", "OOF", "OBG"],
    profile: 1,
    blue: 24,
    red: 23,
  },
  {
    name: ["Twin peaks", "Dos cimas"],
    layout: [".RG", "HOF", "FOH", "GB."],
    profile: 2,
    blue: 26,
    red: 20,
  },
  {
    name: ["Outer ring", "Anillo exterior"],
    layout: ["ORF", "G.H", "H.G", "FBO"],
    profile: 2,
    blue: 23,
    red: 21,
  },
  {
    name: ["Red cliffs", "Riscos rojos"],
    layout: ["RHG", "FOH", "HFO", "GOB"],
    profile: 1,
    blue: 25,
    red: 24,
  },
  {
    name: ["Last crown", "Última corona"],
    layout: ["FRO", "OHG", "GHO", "OBF"],
    profile: 2,
    blue: 24,
    red: 24,
  },
];
export const mapAt = (id: number, seed: number): MapData => {
  if (id < missions.length) return missions[id];
  const tile = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return "OFGH"[seed >>> 30];
  };
  const a = tile(),
    b = tile(),
    c = tile(),
    d = tile(),
    e = tile();
  return {
    name: ["Skirmish", "Escaramuza"],
    profile: 2,
    blue: 20,
    red: 20,
    layout: [a + "R" + b, c + d + e, e + d + c, b + "B" + a],
  };
};
export function terrain(map: MapData) {
  const nodes: { x: number; z: number; kind: string; links: number[] }[] = [];
  map.layout.forEach((row, i) =>
    [...row].forEach((kind, j) => {
      if (kind !== ".")
        nodes.push({
          x: j - (row.length - 1) / 2,
          z: i - (map.layout.length - 1) / 2,
          kind,
          links: [],
        });
    }),
  );
  nodes.forEach((n) =>
    nodes.forEach((b, i) => {
      if (Math.abs(n.x - b.x) + Math.abs(n.z - b.z) === 1) n.links.push(i);
    }),
  );
  return nodes;
}
