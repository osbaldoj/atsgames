// Byte-mode QR version 5-L. One Reed–Solomon block, 108 data octets,
// 26 parity octets and seven remainder bits. Only public invitation URLs fit.
const width = 37,
  dataBytes = 108,
  parity = 26;
function multiply(a: number, b: number) {
  let value = 0;
  for (let bit = 0; bit < 8; bit++) {
    if ((b >> bit) & 1) value ^= a;
    a = (a << 1) ^ (a & 128 ? 0x11d : 0);
  }
  return value;
}
function codewords(text: string) {
  const data = new TextEncoder().encode(text);
  if (data.length > dataBytes - 2) return;
  const words = [0x40 | (data.length >> 4)];
  let low = data.length << 4;
  for (const octet of data) {
    words.push((low & 255) | (octet >> 4));
    low = octet << 4;
  }
  words.push(low & 255);
  for (let n = 0; words.length < dataBytes; n++)
    words.push(n % 2 ? 0x11 : 0xec);
  let divisor = [1],
    root = 1;
  for (let i = 0; i < parity; i++) {
    const next = [...divisor, 0];
    for (let j = 0; j < divisor.length; j++)
      next[j + 1] ^= multiply(divisor[j], root);
    divisor = next;
    root = multiply(root, 2);
  }
  const remainder = [...words, ...Array(parity).fill(0)];
  for (let k = 0; k < dataBytes; k++) {
    const factor = remainder[k];
    for (let n = 0; n < divisor.length; n++)
      remainder[k + n] ^= multiply(divisor[n], factor);
  }
  return [...words, ...remainder.slice(dataBytes)];
}
export function matrix(text: string) {
  const words = codewords(text);
  if (!words) return;
  const cells = Array.from({ length: width }, () =>
    Array<number>(width).fill(-1),
  );
  const set = (x: number, y: number, ink: boolean) => {
    if (cells[y] && x >= 0 && x < width) cells[y][x] = +ink;
  };
  for (let n = 0; n < width; n++) {
    set(n, 6, n % 2 === 0);
    set(6, n, n % 2 === 0);
  }
  for (const [x, y] of [
    [3, 3],
    [width - 4, 3],
    [3, width - 4],
    [width - 7, width - 7],
  ]) {
    const alignment = x === width - 7;
    const radius = alignment ? 2 : 4;
    for (let dy = -radius; dy <= radius; dy++)
      for (let dx = -radius; dx <= radius; dx++) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        set(
          x + dx,
          y + dy,
          alignment ? distance !== 1 : distance !== 2 && distance !== 4,
        );
      }
  }
  // Format bits for error correction L and mask 0.
  const format = 0x77c4;
  const bit = (n: number) => !!((format >> n) & 1);
  for (let n = 0; n < 15; n++) {
    if (n < 8) set(8, n < 6 ? n : n + 1, bit(n));
    else set(n === 8 ? 7 : 14 - n, 8, bit(n));
    if (n < 8) set(width - n - 1, 8, bit(n));
    else set(8, width + n - 15, bit(n));
  }
  set(8, width - 8, true);
  let p = 0,
    up = true;
  for (let right = width - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let n = 0; n < width; n++) {
      const y = up ? width - n - 1 : n;
      for (let x = right; x > right - 2; x--) {
        if (cells[y][x] !== -1) continue;
        const data = (words[p >> 3] >> (7 - (p & 7))) & 1;
        set(x, y, !!data !== ((x + y) % 2 === 0));
        p++;
      }
    }
    up = !up;
  }
  return cells;
}
export function qr(link: string) {
  const cells = matrix(link);
  if (!cells) return "";
  let path = "";
  for (const [y, row] of cells.entries())
    for (const [x, n] of row.entries())
      if (n) path += "M" + x + " " + y + "h1v1h-1z";
  return `<svg viewBox="-4 -4 ${width + 8} ${width + 8}" aria-hidden="true" width="135" height="135" shape-rendering="crispEdges"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path d="${path}" fill="black"/></svg>`;
}
