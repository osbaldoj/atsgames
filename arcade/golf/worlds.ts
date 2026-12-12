import type { Copy } from "../kit/core";
export const worlds = [
  ["Windmill Bay", "Bahía Molino"],
  ["Amber Isles", "Islas Ámbar"],
  ["Frost Gate", "Portal Polar"],
];
export const theme = (index: number) => Math.floor(index / 6);
export const titles = [
  ["First flight", "Primer vuelo"],
  ["Bank shot", "Rebote"],
  ["Pendulum", "Péndulo"],
  ["Uphill", "Cuesta arriba"],
  ["Turnstile", "Torniquete"],
  ["The inlet", "La ensenada"],
  ["Switchback", "Zigzag"],
  ["High tide", "Marea alta"],
  ["Whirlpool", "Remolino"],
  ["Ferry crossing", "Transbordador"],
  ["Crosswind", "Viento lateral"],
  ["Drifting deck", "Cubierta a la deriva"],
  ["Purple to gold", "Morado a dorado"],
  ["Relay", "Relevo"],
  ["Twin trails", "Dos sendas"],
  ["The strait", "El estrecho"],
  ["Vortex", "Vórtice"],
  ["Polar crown", "Corona polar"],
];
export const courseName = (index: number, t: Copy) => {
  const name = worlds[theme(index)],
    title = titles[index];
  return t(name[0], name[1]) + " · " + t(title[0], title[1]);
};
