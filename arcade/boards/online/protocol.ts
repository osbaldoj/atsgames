// Shared by the private-room client and the local-only Durable Object.
const hour = 3600000;
export const day = 24 * hour;
export const controls = [
  {
    id: "blitz",
    bank: 300000,
    increment: 3000,
    perMove: 0,
    en: "Blitz · 5+3",
    es: "Blitz · 5+3",
  },
  {
    id: "rapid",
    bank: 600000,
    increment: 0,
    perMove: 0,
    en: "Rapid · 10+0",
    es: "Rápida · 10+0",
  },
  ...[12, 24, 72, 168].map((hours) => ({
    id: "move-" + hours,
    bank: 0,
    increment: 0,
    perMove: hours * hour,
    en: (hours >= 72 ? hours / 24 + " days" : hours + " h") + " per move",
    es: (hours >= 72 ? hours / 24 + " días" : hours + " h") + " por turno",
  })),
  {
    id: "open",
    bank: 0,
    increment: 0,
    perMove: 0,
    en: "Untimed",
    es: "Sin reloj",
  },
];
export const codePattern = /^[A-HJ-NP-Z2-9]{16}$/;
export function inviteCode() {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(16)),
    (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n & 31],
  ).join("");
}
export const endpoint = "/games/board-rooms/";
// Shared protocol bounds. An action may contain selections, followed by
// one rules commitment. A session key is an independent 192-bit secret.
export const maxTaps = 8;
export const keyBytes = 24;
export const keyPattern = new RegExp("^[0-9a-f]{" + 2 * keyBytes + "}$");
export const inactivity = 30 * day;
