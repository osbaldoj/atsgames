import weights from "./type.json";

// Canvas ignores inherited CSS. Share the UI scale with the DOM at draw time.
export const canvasLabel = (size: number, weight = weights.emphasis) =>
  `${weight} ${size}px Space, system-ui, sans-serif`;
