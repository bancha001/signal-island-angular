/** Small helpers that turn numbers into displayed maths. The strings are HTML with <i> and <sup> only. */

export const X = '<i>x</i>';
export const SQ = '<sup>2</sup>';

export const int = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = <V>(a: readonly V[]): V => a[Math.floor(Math.random() * a.length)];
/** A whole number from a to b that is not zero. */
export const nz = (a: number, b: number) => {
  let v: number;
  do v = int(a, b);
  while (!v);
  return v;
};
export const gcd = (a: number, b: number) => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
export const shuffle = <V>(list: readonly V[]): V[] => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
/** Keep trying a maker until it returns something usable. */
export function until<V>(make: () => V | null | undefined | false | 0): V {
  for (;;) {
    const made = make();
    if (made) return made;
  }
}

/** A number with a proper minus sign: −3, ½ */
export const num = (n: number) => (n === 0.5 ? '½' : n === -0.5 ? '−½' : n < 0 ? '−' + -n : '' + n);
/** Brackets around negatives: (−3) */
export const br = (n: number) => (n < 0 ? '(' + num(n) + ')' : num(n));
/** Always shows the sign: + 3 or − 3 */
export const signed = (n: number) => (n < 0 ? '− ' : '+ ') + num(Math.abs(n));

/** Coefficients from the highest power down: [1, 5, 6] gives x² + 5x + 6 */
export function poly(cs: readonly number[]): string {
  let out = '';
  cs.forEach((c, i) => {
    if (!c) return;
    const p = cs.length - 1 - i;
    const a = Math.abs(c);
    const body = p === 0 ? num(a) : (a === 1 ? '' : num(a)) + X + (p === 2 ? SQ : '');
    out += out ? (c < 0 ? ' − ' : ' + ') + body : (c < 0 ? '−' : '') + body;
  });
  return out || '0';
}
export const bracket = (a: number, b: number) => '(' + poly([a, b]) + ')';
/** The same maths without tags, for labels drawn in the 3D world. */
export const plain = (html: string) => html.replace(/<sup>2<\/sup>/g, '²').replace(/<[^>]+>/g, '');
export const clampTo = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
