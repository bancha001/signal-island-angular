import { SQ, br, int, num, nz, pick, signed, until } from '../text';
import { DiveQuestion } from '../types';

/** Station 1: negative numbers. Every answer is a position between −20 and 20. */
function depthQ(
  skill: string,
  prompt: string,
  ans: number,
  path: number[],
  hint: string,
  why: string,
  traps: [wrong: number, message: string][] = [],
): DiveQuestion {
  return {
    kind: 'dive',
    skill,
    prompt,
    ans: { v: ans },
    path,
    hint,
    solution: why,
    fields: [{ key: 'v', min: -20, max: 20, start: 0 }],
    template: 'Pip ends at {v}',
    check: (v) => v.v === ans,
    feedback(v) {
      for (const [val, msg] of traps) if (v.v === val && val !== ans) return msg;
      if (v.v === -ans && ans) return 'Right distance, wrong side of sea level. Check the sign.';
      if (Math.abs(v.v - ans) <= 1) return 'Very close. Count the steps again.';
      return 'Nothing at that depth.';
    },
  };
}
const inR = (...v: number[]) => v[0] !== 0 && v.every((n) => Math.abs(n) <= 20); // the gauge starts at 0, so 0 is never the answer
export const negatives = {
  add: () =>
    until(() => {
      const a = nz(-12, 12),
        b = -int(2, 12),
        r = a + b;
      if (!inR(r)) return;
      return depthQ(
        'Adding a negative',
        `${num(a)} + ${br(b)}`,
        r,
        [a, r],
        `Start at ${num(a)}. Adding a negative moves you <b>down</b>.`,
        `Start at ${num(a)} and go down ${-b}: you land on ${num(r)}.`,
        [[a - b, `You went up. Adding ${num(b)} means going down ${-b}.`]],
      );
    }),
  addUp: () =>
    until(() => {
      const a = -int(3, 14),
        b = int(2, 18),
        r = a + b;
      if (!inR(r)) return;
      return depthQ(
        'Adding from below zero',
        `${num(a)} + ${b}`,
        r,
        [a, r],
        `Start at ${num(a)}. Adding a positive moves you <b>up</b>.`,
        `Start at ${num(a)} and rise ${b}: you land on ${num(r)}.`,
        [
          [a - b, 'You went down. Adding a positive number goes up.'],
          [-(-a + b), 'You added the sizes. Start below zero and climb instead.'],
        ],
      );
    }),
  sub: () =>
    until(() => {
      const a = int(-9, 9),
        b = int(3, 14),
        r = a - b;
      if (!inR(r) || r >= 0) return;
      return depthQ(
        'Subtracting past zero',
        `${num(a)} − ${b}`,
        r,
        [a, r],
        `Start at ${num(a)}. Subtracting a positive moves you <b>down</b>.`,
        `Start at ${num(a)} and go down ${b}: you land on ${num(r)}.`,
        [[a + b, 'You went up. Taking away a positive goes down.']],
      );
    }),
  subNeg: () =>
    until(() => {
      const a = nz(-14, 9),
        b = -int(2, 12),
        r = a - b;
      if (!inR(r)) return;
      return depthQ(
        'Subtracting a negative',
        `${num(a)} − ${br(b)}`,
        r,
        [a, r],
        'Two minus signs side by side: taking away a negative is the same as <b>adding</b>.',
        `${num(a)} − ${br(b)} = ${num(a)} + ${-b} = ${num(r)}.`,
        [[a + b, `You went down. Taking away ${num(b)} means going <b>up</b> ${-b}.`]],
      );
    }),
  mul: () =>
    until(() => {
      const a = pick([-1, 1]) * int(2, 9),
        b = pick([-1, 1]) * int(2, 9),
        r = a * b;
      if (!inR(r) || (a > 0 && b > 0)) return;
      const both = a < 0 && b < 0;
      return depthQ(
        'Multiplying signs',
        `${num(a)} × ${br(b)}`,
        r,
        both ? [0, -r, r] : [0, r],
        both
          ? 'Negative × negative = positive.'
          : 'One negative and one positive multiply to a negative.',
        `${Math.abs(a)} × ${Math.abs(b)} = ${Math.abs(r)}, and ${both ? 'two negatives make a positive' : 'one negative makes it negative'}: ${num(r)}.`,
        [[a + b, 'That is the sum. This one is multiplication.']],
      );
    }),
  div: () =>
    until(() => {
      const r = nz(-9, 9),
        b = nz(-9, 9),
        a = r * b;
      if (Math.abs(b) < 2 || Math.abs(a) > 60 || (a > 0 && b > 0)) return;
      const both = a < 0 && b < 0;
      return depthQ(
        'Dividing signs',
        `${num(a)} ÷ ${br(b)}`,
        r,
        [0, r],
        'Division follows the same sign rules as multiplication.',
        `${Math.abs(a)} ÷ ${Math.abs(b)} = ${Math.abs(r)}, and ${both ? 'two negatives make a positive' : 'one negative makes it negative'}: ${num(r)}.`,
      );
    }),
  order: () =>
    until(() => {
      const a = nz(-10, 10),
        b = nz(-5, 5),
        c = nz(-5, 5),
        r = a + b * c;
      if (!inR(r, b * c) || (b > 0 && c > 0) || Math.abs(b) < 2 || Math.abs(c) < 2) return;
      return depthQ(
        'Order of operations',
        `${num(a)} + ${br(b)} × ${br(c)}`,
        r,
        [a, r],
        `Multiply first: ${br(b)} × ${br(c)}.`,
        `${br(b)} × ${br(c)} = ${num(b * c)}, then ${num(a)} + ${br(b * c)} = ${num(r)}.`,
        [
          [(a + b) * c, 'You added first. Multiplication comes before addition.'],
          [a - b * c, 'Check the sign of the multiplication.'],
        ],
      );
    }),
  orderSub: () =>
    until(() => {
      const a = nz(-8, 10),
        b = int(2, 5),
        c = -int(2, 5),
        r = a - b * c;
      if (!inR(r)) return;
      return depthQ(
        'Order of operations',
        `${num(a)} − ${b} × ${br(c)}`,
        r,
        [a, r],
        `Multiply first: ${b} × ${br(c)} = ${num(b * c)}. Then take that away.`,
        `${num(a)} − ${br(b * c)} = ${num(a)} + ${-b * c} = ${num(r)}.`,
        [
          [a + b * c, 'Nearly. Taking away a negative goes up.'],
          [(a - b) * c, 'You subtracted first. Multiplication comes first.'],
        ],
      );
    }),
  square: () =>
    until(() => {
      const a = int(2, 5),
        c = nz(-12, 12),
        inside = Math.random() < 0.5,
        s = inside ? a * a : -a * a,
        r = s + c;
      if (!inR(r, s)) return;
      return depthQ(
        'Squares of negatives',
        (inside ? `(−${a})${SQ}` : `−${a}${SQ}`) + ` ${signed(c)}`,
        r,
        [0, s, r], // starting at s would give the square away
        inside
          ? `The brackets mean −${a} × −${a}.`
          : `No brackets, so only the ${a} is squared. The minus stays outside.`,
        `${inside ? `(−${a})${SQ}` : `−${a}${SQ}`} = ${num(s)}, then ${num(s)} ${signed(c)} = ${num(r)}.`,
        [
          [
            -s + c,
            inside
              ? 'Negative × negative is positive, so the square is positive.'
              : `Without brackets, −${a}${SQ} means −(${a} × ${a}).`,
          ],
        ],
      );
    }),
};
