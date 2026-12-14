import type { Copy } from "../kit/core";
export const worlds = [
  ["Windmill Bay", "Bahía Molino"],
  ["Amber Isles", "Islas Ámbar"],
  ["Frost Gate", "Portal Polar"],
  ["Coral Key", "Cayo Coral"],
  ["Blue Glacier", "Glaciar Azul"],
  ["Lantern Garden", "Jardín de Faroles"],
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
  ["Sandbar", "Banco de arena"],
  ["Beach road", "Costanera"],
  ["Dogleg", "Curva cerrada"],
  ["The lagoon", "La laguna"],
  ["High season", "Temporada alta"],
  ["Sea breeze", "Brisa marina"],
  ["First glide", "Primer desliz"],
  ["Fjord", "Fiordo"],
  ["Icebreaker", "Rompehielos"],
  ["Blizzard", "Ventisca"],
  ["Thin ice", "Hielo fino"],
  ["Ice tunnel", "Túnel de hielo"],
  ["Fork in the road", "Bifurcación"],
  ["Twin seasons", "Dos estaciones"],
  ["Needle’s eye", "Ojo de aguja"],
  ["Moon gate", "Puerta lunar"],
  ["River dance", "Danza del río"],
  ["Last lantern", "Último farol"],
];
export const courseName = (index: number, t: Copy) => {
  const name = worlds[theme(index)],
    title = titles[index];
  return t(name[0], name[1]) + " · " + t(title[0], title[1]);
};
