import * as T from 'three';
import { std } from './build';

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
export function canvasTex(
  w: number,
  h: number,
  draw: Draw,
  opts: { data?: boolean; repeat?: [number, number] } = {},
) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const x = new T.CanvasTexture(c);
  x.colorSpace = opts.data ? T.NoColorSpace : T.SRGBColorSpace;
  x.anisotropy = 8;
  if (opts.repeat) {
    x.wrapS = x.wrapT = T.RepeatWrapping;
    x.repeat.set(...opts.repeat);
  }
  return x;
}
export const grain =
  (base: number, spread: number, n = 9000): Draw =>
  (g, w, h) => {
    g.fillStyle = `rgb(${base},${base},${base})`;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const v = base + (Math.random() - 0.5) * spread,
        s = Math.random() * 3 + 0.5;
      g.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},.5)`;
      g.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
  };

const mathFont = '"STIX Two Text",Georgia,serif',
  signFont = '"Barlow Condensed","Arial Narrow",sans-serif';
export interface LabelOptions {
  size?: number;
  color?: string;
  /** Fill a rounded plate behind the text. */
  bg?: string;
  halo?: string;
  /** Use the sign-writing font instead of the maths font. */
  sign?: boolean;
  /** Draw on top of everything else. */
  front?: boolean;
}
/** Text that always faces the camera. */
export function label(text: string, o: LabelOptions = {}) {
  const size = 96,
    pad = o.bg ? 30 : 12,
    italicX = !o.sign;
  const c = document.createElement('canvas'),
    g = c.getContext('2d')!;
  const parts = italicX ? text.split(/(x)/) : [text],
    font = (p: string) =>
      o.sign
        ? `700 ${size}px ${signFont}`
        : `${p === 'x' ? 'italic ' : ''}500 ${size}px ${mathFont}`;
  let w = 0;
  parts.forEach((p) => {
    g.font = font(p);
    w += g.measureText(p).width;
  });
  c.width = Math.ceil(w + pad * 2);
  c.height = size * 1.3 + (o.bg ? 12 : 0);
  if (o.bg) {
    g.fillStyle = o.bg;
    g.beginPath();
    g.roundRect(0, 0, c.width, c.height, 22);
    g.fill();
  }
  g.textBaseline = 'middle';
  let x = pad;
  parts.forEach((p) => {
    g.font = font(p);
    if (!o.bg) {
      g.lineWidth = 12;
      g.lineJoin = 'round';
      g.strokeStyle = o.halo || 'rgba(4,38,46,.75)';
      g.strokeText(p, x, c.height / 2 + 4);
    }
    g.fillStyle = o.color || '#fff';
    g.fillText(p, x, c.height / 2 + 4);
    x += g.measureText(p).width;
  });
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: !o.front,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  const H = o.size || 1.4;
  s.scale.set((H * c.width) / c.height, H, 1);
  s.renderOrder = o.front ? 20 : 10;
  return s;
}

export type Materials = ReturnType<typeof makeMaterials>;
/** Materials shared by the lighthouse, drone and stations. */
export const makeMaterials = () => ({
  steel: std('#9aa5a8', 0.32, 0.95),
  dark: std('#1e2a2e', 0.5, 0.6),
  brass: std('#d9a441', 0.28, 0.95),
  orange: std('#f0541e', 0.38, 0.1),
  white: std('#f1efe6', 0.55),
  red: std('#c8321f', 0.5),
  wood: std('#a9793f', 0.75, 0, {
    map: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#d9c3a0';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        g.strokeStyle = `rgba(90,55,20,${Math.random() * 0.28})`;
        g.beginPath();
        const y = Math.random() * h;
        g.moveTo(0, y);
        g.bezierCurveTo(80, y + 5, 160, y - 5, w, y + 2);
        g.stroke();
      }
      g.strokeStyle = 'rgba(50,28,8,.8)';
      g.lineWidth = 12;
      g.strokeRect(0, 0, w, h);
      g.lineWidth = 4;
      g.strokeRect(24, 24, w - 48, h - 48);
    }),
  }),
  concrete: std('#b4aea0', 0.92, 0, {
    map: canvasTex(
      512,
      512,
      (g, w, h) => {
        grain(222, 60, 9000)(g, w, h);
        g.strokeStyle = 'rgba(60,55,45,.35)';
        g.lineWidth = 3;
        for (let i = 1; i < 4; i++) {
          g.beginPath();
          g.moveTo(0, i * 128);
          g.lineTo(w, i * 128);
          g.stroke();
        }
        for (let i = 0; i < 40; i++) {
          g.fillStyle = 'rgba(70,60,45,.06)';
          g.fillRect(
            Math.random() * w,
            Math.random() * h,
            6 + Math.random() * 16,
            60 + Math.random() * 160,
          );
        }
      },
      { repeat: [0.12, 0.12] },
    ),
  }),
  glow: new T.MeshStandardMaterial({
    color: '#ffd98a',
    emissive: '#ffb347',
    emissiveIntensity: 2.2,
  }),
  glass: new T.MeshPhysicalMaterial({
    color: '#cfeef0',
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.3,
  }),
});
