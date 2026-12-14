import type { Kind } from "./optics";
export const chapters = [
  [
    "Awakening",
    "Despertar",
    "Turn silver mirrors. Reach the gold ring.",
    "Gira los espejos plateados hasta llegar al aro dorado.",
    "#367bcc",
  ],
  [
    "Reflection",
    "Reflejo",
    "Bolted mirrors stay fixed. Chain marks turn together.",
    "Los espejos con pernos son fijos. Los enlazados giran juntos.",
    "#8096f8",
  ],
  [
    "Dual Signal",
    "Señal doble",
    "Light both targets at once. Beams can cross.",
    "Activa ambos receptores a la vez. Los haces pueden cruzarse.",
    "#19aaa8",
  ],
  [
    "Division",
    "División",
    "Enter the fork from the left. Route both branches.",
    "Entra por la izquierda y dirige las dos ramas del divisor.",
    "#ff8646",
  ],
  [
    "Spectrum",
    "Espectro",
    "Match each beam to its symbol and color.",
    "Lleva cada haz al símbolo y color correspondientes.",
    "#ff56b5",
  ],
  [
    "Chromatic",
    "Cromático",
    "A prism splits violet. A mixer reunites red and blue.",
    "El prisma separa el violeta. El mezclador une rojo y azul.",
    "#a174f5",
  ],
  [
    "Portal",
    "Portal",
    "Enter one spiral and exit the other in the same direction.",
    "Entra por una espiral y sal por la otra en la misma dirección.",
    "#5369dd",
  ],
  [
    "Polarity",
    "Polaridad",
    "Diamonds swap red and blue. Filters pass only their symbol.",
    "El rombo cambia rojo por azul y viceversa. El filtro exige su símbolo.",
    "#ef5580",
  ],
  [
    "Transmission",
    "Transmisión",
    "Power the switch to lift the striped gate.",
    "Ilumina el interruptor para abrir la barrera rayada.",
    "#25c697",
  ],
  [
    "Synchronization",
    "Sincronización",
    "Feed red and blue from different sides of the double socket.",
    "Conecta rojo y azul por lados distintos del conector doble.",
    "#4da4ff",
  ],
  [
    "Overload",
    "Sobrecarga",
    "Each cell costs 1. Recharge at + or double at ×2.",
    "Cada casilla cuesta 1. Recarga en + o duplica en ×2.",
    "#ff7040",
  ],
  [
    "Singularity",
    "Singularidad",
    "Combine the mechanisms. Every receiver must stay lit.",
    "Combina los mecanismos. Mantén todos los receptores activos.",
    "#c967ff",
  ],
];
export const span = 10;
export const total = chapters.length * span;
export const difficulties = [
  ["Beginner", "Inicial"],
  ["Easy", "Fácil"],
  ["Medium", "Media"],
  ["Hard", "Difícil"],
  ["Expert", "Experto"],
  ["Master", "Maestro"],
];

export const explain: Record<Kind, [string, string]> = {
  fixed: ["This gold mirror cannot turn.", "Este espejo dorado es fijo."],
  split: [
    "Enter from the left to light both branches.",
    "Entra por la izquierda para encender las dos ramas.",
  ],
  prism: [
    "Violet enters from the left. Red exits straight, blue turns.",
    "El violeta entra por la izquierda. El rojo sigue y el azul gira.",
  ],
  mix: [
    "Red and blue combine into violet toward the right.",
    "Une rojo y azul para enviar violeta a la derecha.",
  ],
  sync: [
    "Bring red and blue here from different sides.",
    "Trae rojo y azul desde dos lados distintos.",
  ],
  portal: [
    "Portals preserve direction and color.",
    "Los portales conservan la dirección y el color.",
  ],
  flip: [
    "This diamond swaps red and blue.",
    "El rombo intercambia rojo y azul.",
  ],
  filter: [
    "Only the matching color passes through.",
    "Solo atraviesa el filtro el color indicado.",
  ],
  gate: [
    "Keep the switch lit to open this gate.",
    "Mantén el interruptor iluminado para abrir la barrera.",
  ],
  switch: [
    "Send light here to open the striped gate.",
    "Ilumina este interruptor para abrir la barrera rayada.",
  ],
  stop: ["This absorber stops the beam.", "El absorbedor detiene el haz."],
  diode: [
    "Light passes only in the arrow’s direction.",
    "El haz solo pasa en la dirección de la flecha.",
  ],
  amp: [
    "Double the remaining charge once.",
    "Duplica una vez la energía restante.",
  ],
  battery: [
    "Add the indicated charge once.",
    "Suma una vez la carga indicada.",
  ],
};
