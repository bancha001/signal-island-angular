import { SQ, X, bracket, gcd, int, num, nz, pick, poly } from '../text';
import { FactorQuestion, Field, Values } from '../types';

/** Station 4: factorising. Any answer that expands to the target and is fully factorised is accepted. */
/** (ax + b)(cx + d) */
const mulB = (a: number, b: number, c: number, d: number) => [a * c, a * d + b * c, b * d];
function facQ(
  skill: string,
  target: number[],
  fields: Field[],
  template: string,
  ans: Values,
  expand: (v: Values) => number[],
  hint: string,
  solution: string,
  /** A reason to reject an answer that expands correctly but is not finished. */
  extra: (v: Values) => string = () => '',
): FactorQuestion {
  return {
    kind: 'factor',
    skill,
    prompt: poly(target),
    fields,
    template,
    ans,
    hint,
    solution,
    check: (v) => {
      const e = expand(v);
      return e.every((c, i) => c === target[i]) && !extra(v);
    },
    feedback(v) {
      const e = expand(v),
        same = e.every((c, i) => c === target[i]);
      if (same) return extra(v);
      let m = `Yours expands to ${poly(e)}.`;
      if (target.length === 3 && fields.length === 2) {
        if (e[2] === target[2])
          m += ' The numbers multiply correctly, but they need a different total.';
        else if (e[1] === target[1])
          m += ' The total is right, but the numbers need a different product.';
      }
      return m;
    },
  };
}
export const factorising = {
  common: (): FactorQuestion => {
    const k = int(2, 6),
      a = int(1, 5),
      b = nz(-7, 7);
    if (gcd(a, b) > 1) return factorising.common();
    return facQ(
      'Common factors',
      [k * a, k * b],
      [
        { key: 'k', min: 1, max: 12, start: 1 },
        { key: 'a', min: 1, max: 12, start: 1 },
        { key: 'b', min: -20, max: 20, start: 0, sign: true },
      ],
      `{k}({a}${X} {b})`,
      { k, a, b },
      (v) => [v.k * v.a, v.k * v.b],
      `What is the biggest number that divides into both ${k * a} and ${Math.abs(k * b)}?`,
      `${poly([k * a, k * b])} = ${k}${bracket(a, b)}`,
      (v) =>
        gcd(v.a, v.b) > 1
          ? `True, but ${v.a} and ${Math.abs(v.b)} still share a factor. Take out a bigger number.`
          : '',
    );
  },
  commonX: (): FactorQuestion => {
    const k = int(1, 5),
      a = pick([1, 1, 2, 3]),
      b = nz(-7, 7);
    if (gcd(a, b) > 1) return factorising.commonX();
    return facQ(
      'Common factor of x',
      [k * a, k * b, 0],
      [
        { key: 'k', min: 1, max: 12, start: 1 },
        { key: 'a', min: 1, max: 12, start: 1 },
        { key: 'b', min: -20, max: 20, start: 0, sign: true },
      ],
      `{k}${X}({a}${X} {b})`,
      { k, a, b },
      (v) => [v.k * v.a, v.k * v.b, 0],
      `Both terms contain ${X}. Is there a number they share too?`,
      `${poly([k * a, k * b, 0])} = ${k === 1 ? '' : k}${X}${bracket(a, b)}`,
      (v) =>
        gcd(v.a, v.b) > 1
          ? `True, but ${v.a} and ${Math.abs(v.b)} still share a factor. Take out a bigger number.`
          : '',
    );
  },
  two: (p: number, q: number, skill: string, hint?: string) =>
    facQ(
      skill,
      mulB(1, p, 1, q),
      [
        { key: 'p', min: -15, max: 15, start: 0, sign: true },
        { key: 'q', min: -15, max: 15, start: 0, sign: true },
      ],
      `(${X} {p})(${X} {q})`,
      { p, q },
      (v) => mulB(1, v.p, 1, v.q),
      hint || `Find two numbers that multiply to ${num(p * q)} and add to ${num(p + q)}.`,
      `${poly(mulB(1, p, 1, q))} = ${p === q ? bracket(1, p) + SQ : bracket(1, p) + bracket(1, q)}`,
    ),
  pos: (): FactorQuestion => {
    const p = int(1, 7),
      q = int(1, 7);
    return p === q ? factorising.pos() : factorising.two(p, q, 'Quadratics, all positive');
  },
  mix: (): FactorQuestion => {
    const p = nz(-8, 8),
      q = nz(-8, 8);
    return p === -q || p === q || (p > 0 && q > 0)
      ? factorising.mix()
      : factorising.two(p, q, 'Quadratics with negatives');
  },
  dots: () => {
    const p = int(2, 10);
    return factorising.two(
      p,
      -p,
      'Difference of two squares',
      `There is no ${X} term, so the two numbers add to 0. ${p * p} is a square number.`,
    );
  },
  sq: (): FactorQuestion => {
    const p = nz(-9, 9);
    return Math.abs(p) < 2 ? factorising.sq() : factorising.two(p, p, 'Perfect squares');
  },
  lead: (): FactorQuestion => {
    const a = pick([2, 3, 5]),
      p = nz(-5, 5),
      q = nz(-5, 5);
    if (gcd(a, p) > 1 || a * q + p === 0) return factorising.lead();
    const t = mulB(a, p, 1, q);
    return facQ(
      'Quadratics with a number in front',
      t,
      [
        { key: 'p', min: -15, max: 15, start: 0, sign: true },
        { key: 'q', min: -15, max: 15, start: 0, sign: true },
      ],
      `(${a}${X} {p})(${X} {q})`,
      { p, q },
      (v) => mulB(a, v.p, 1, v.q),
      `The two numbers multiply to ${num(t[2])}. Then check the middle: ${a} × the second number + the first = ${num(t[1])}.`,
      `${poly(t)} = ${bracket(a, p)}${bracket(1, q)}`,
    );
  },
};
