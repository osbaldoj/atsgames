import dawn from "./dawn.webp";
import bridge from "./bridge.webp";
import moon from "./moon.webp";

export const landscapes = [dawn, bridge, moon].map(
  (file) => `url("${new URL(file, import.meta.url).href}")`,
);
