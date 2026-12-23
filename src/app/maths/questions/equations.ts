import { doMove, frac, nextMove, side, sideTxt, solved } from '../equation';
import { X, int, num, nz } from '../text';
import { BalanceQuestion, Side } from '../types';

/** Station 2: solving equations. Hints come from nextMove, so they always fit the current line. */
function eqQ(skill: string, L: Side, R: Side, x: number): BalanceQuestion {
  const eq = { L, R };
  let par = 0,
    e = eq;
  while (!solved(e) && par < 12) {
    e = doMove(e, nextMove(e));
    par++;
  }
  return {
    kind: 'balance',
    skill,
    prompt: `${sideTxt(L)} = ${sideTxt(R)}`,
    eq,
    ans: { x },
    par,
    hint: '',
    solution: `${X} = ${num(x)}`,
  };
}
export const equations: Record<string, () => BalanceQuestion> = {
  plus: () => {
    const x = int(2, 12),
      a = nz(-9, 9);
    return x + a < 1 ? equations.plus() : eqQ('One-step equations', side(1, a), side(0, x + a), x);
  },
  times: () => {
    const x = int(2, 7),
      a = int(2, 5);
    return eqQ('One-step equations', side(a, 0), side(0, a * x), x);
  },
  two: () => {
    const x = int(2, 7),
      a = int(2, 5),
      b = nz(-9, 9);
    return a * x + b < 1
      ? equations.two()
      : eqQ('Two-step equations', side(a, b), side(0, a * x + b), x);
  },
  twoNeg: () => {
    const x = -int(1, 6),
      a = int(2, 5),
      b = nz(-9, 12);
    return eqQ('Negative solutions', side(a, b), side(0, a * x + b), x);
  },
  both: () => {
    const x = nz(-4, 7),
      c = int(1, 4),
      a = c + int(2, 4),
      b = nz(-9, 9),
      d = a * x + b - c * x;
    return !d || Math.abs(d) > 25
      ? equations.both()
      : eqQ('x on both sides', side(a, b), side(c, d), x);
  },
  brk: () => {
    const x = nz(-3, 7),
      k = int(2, 5),
      b = nz(-6, 6),
      r = k * (x + b);
    return !r || Math.abs(r) > 36
      ? equations.brk()
      : eqQ('Equations with brackets', side(1, b, k), side(0, r), x);
  },
  brkBoth: () => {
    const x = nz(-3, 6),
      k = int(3, 5),
      c = int(1, k - 2),
      b = nz(-5, 5),
      d = k * (x + b) - c * x;
    return !d || Math.abs(d) > 25
      ? equations.brkBoth()
      : eqQ('Equations with brackets', side(1, b, k), side(c, d), x);
  },
  frac: () => {
    const n = int(2, 5),
      q = nz(-3, 5),
      b = nz(-8, 8),
      r = q + b;
    return !r
      ? equations.frac()
      : eqQ('Equations with fractions', side(frac(1, n), b), side(0, r), n * q);
  },
};
