// Each colour has its own voice. Frequencies are drawn from a pentatonic scale.
export const colours = [
  {
    name: "rosa",
    english: "Pink",
    light: "#ffd3ea",
    base: "#ff74b0",
    rim: "#e53993",
    shine: "#ffe075",
    note: 392,
  },
  {
    name: "lila",
    english: "Lilac",
    light: "#ebd9ff",
    base: "#bb94ff",
    rim: "#8556f4",
    shine: "#ff9ce0",
    note: 587.33,
  },
  {
    name: "amarilla",
    english: "Yellow",
    light: "#fffbc2",
    base: "#ffdb55",
    rim: "#ff922d",
    shine: "#fff994",
    note: 329.63,
  },
  {
    name: "verde",
    english: "Green",
    light: "#d6ffcd",
    base: "#74edac",
    rim: "#19bca3",
    shine: "#daff77",
    note: 493.88,
  },
  {
    name: "azul",
    english: "Blue",
    light: "#c1f8ff",
    base: "#63ccff",
    rim: "#3576ef",
    shine: "#94ffe6",
    note: 440,
  },
  {
    name: "naranja",
    english: "Orange",
    light: "#ffe6ab",
    base: "#ff9f70",
    rim: "#fa6056",
    shine: "#ffe16d",
    note: 293.66,
  },
];
export const settings = {
  hold: 2000,
  hitSlop: 18,
  reappear: 680,
  grow: 360,
  volume: 0.07,
  voices: 4,
  drift: 0.48,
};
// Coordinates are fractions of the usable water in landscape. Portrait transposes them.
export const layouts = {
  5: [
    [0.18, 0.24, 0.94],
    [0.78, 0.25, 1],
    [0.48, 0.47, 1.12],
    [0.24, 0.76, 0.89],
    [0.83, 0.75, 0.95],
  ],
  3: [
    [0.21, 0.36, 1],
    [0.5, 0.67, 1.04],
    [0.78, 0.29, 1],
  ],
};
