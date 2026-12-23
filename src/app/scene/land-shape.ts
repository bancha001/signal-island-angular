import { lerp, smooth } from './build';

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const noise = (x: number, y: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
export const fbm = (x: number, y: number, o = 5) => {
  let s = 0,
    a = 0.5;
  for (let i = 0; i < o; i++) {
    s += a * noise(x, y);
    x = x * 2.03 + 11;
    y = y * 2.03 + 7;
    a *= 0.5;
  }
  return s;
};
/** Flat ground for the three stations on the island. */
export const PADS = {
  balance: { x: -31, z: 14, r: 9, h: 3.4 },
  field: { x: 29, z: 17, r: 13, h: 3 },
  vault: { x: 0, z: 16, r: 9, h: 4 },
};
/** Height of the island at a point. */
export function land(x: number, z: number) {
  const ang = Math.atan2(z, x),
    r =
      Math.hypot(x, z) +
      (fbm(x * 0.05 + 9, z * 0.05 + 4, 4) - 0.5) * 22 +
      Math.sin(ang * 3 + 1) * 3;
  let h = -9 + 12.5 * (1 - smooth(34, 62, r)) + 1.6 * (1 - smooth(20, 40, r));
  const d = Math.hypot(x, (z + 12) * 1.1);
  const ridge = 1 - Math.abs(fbm(x * 0.07, z * 0.07) * 2 - 1);
  h +=
    26 * Math.exp(-(d * d) / 300) * (0.55 + 0.6 * ridge) +
    (fbm(x * 0.16, z * 0.16) - 0.5) * 2.4 * smooth(-1, 5, h);
  for (const p of Object.values(PADS)) {
    const q = Math.hypot(x - p.x, z - p.z);
    h = lerp(p.h, h, smooth(p.r, p.r + 7, q));
  }
  const top = Math.hypot(x, z + 12);
  return lerp(TOP, h, smooth(3.5, 7, top));
}
export const TOP = 24.5;
