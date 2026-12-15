// Purely visual chapters. Keep the simulation's zone and seed independent.
export const worlds = [
  {
    first: 1,
    id: "orchard",
    title: ["Honey Orchard", "Huerto de miel"],
    vine: [
      "#42202b",
      "#82382b",
      "#b95935",
      "#f69351",
      "#68802c",
      "#acc038",
      "#dce969",
    ],
    scarf: "#eb3e37",
    glint: "#fff5ad",
  },
  {
    first: 6,
    id: "strawberry",
    title: ["Strawberry Skies", "Nubes de fresa"],
    vine: [
      "#372c25",
      "#53612c",
      "#80a13a",
      "#c0d550",
      "#83aa37",
      "#bad248",
      "#e4ee73",
    ],
    scarf: "",
    glint: "#fffeef",
  },
  {
    first: 11,
    id: "forest",
    title: ["Lantern Woods", "Bosque de faroles"],
    vine: [
      "#1d122d",
      "#46203f",
      "#792753",
      "#c34f77",
      "#27666a",
      "#45a09b",
      "#91d5ac",
    ],
    scarf: "#c6488d",
    glint: "#ffed88",
  },
] as const;
export type World = (typeof worlds)[number];
export const gatesPerWorld = 8;
export function worldFor(routeId?: number, passed = 0): World {
  if (routeId === undefined)
    return worlds[Math.floor(passed / gatesPerWorld) % worlds.length];
  let world: World = worlds[0];
  for (const chapter of worlds) if (routeId >= chapter.first) world = chapter;
  return world;
}
