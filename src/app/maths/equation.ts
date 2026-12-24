import { X, br, gcd, num, poly } from './text';
import { Equation, Fraction, Operation, Side } from './types';

/** The equation engine behind the balance: exact fractions, one move at a time. */

// Fractions [n, d], always reduced, d > 0
export const frac = (n: number, d = 1): Fraction => {
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d) || 1;
  return [n / g || 0, d / g];
};
const fadd = (a: Fraction, b: Fraction) => frac(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const fmul = (a: Fraction, b: Fraction) => frac(a[0] * b[0], a[1] * b[1]);
export const fval = (a: Fraction) => a[0] / a[1];
export const ftxt = (a: Fraction) => num(a[0]) + (a[1] > 1 ? '/' + a[1] : '');
// side = { k, x, c } meaning k(x·X + c). k is 1 unless there is a bracket
export const side = (x: Fraction | number, c: Fraction | number, k = 1): Side => ({
  k,
  x: typeof x === 'number' ? frac(x) : x,
  c: typeof c === 'number' ? frac(c) : c,
});
export function sideTxt(s: Side): string {
  let t = '';
  const n = s.x[0],
    a = Math.abs(n);
  if (n) t = (n < 0 ? '−' : '') + (a === 1 ? '' : a) + X + (s.x[1] > 1 ? '/' + s.x[1] : '');
  if (s.c[0] || !t)
    t = t ? `${t} ${s.c[0] < 0 ? '−' : '+'} ${ftxt([Math.abs(s.c[0]), s.c[1]])}` : ftxt(s.c);
  return s.k !== 1 ? `${num(s.k)}(${t})` : t;
}
const expandSide = (s: Side) => side(fmul(s.x, frac(s.k)), fmul(s.c, frac(s.k)));
export function applyOp(eq: Equation, op: Operation, v: number, isX = false): Equation {
  const one = (s: Side): Side => {
    if (op === '÷' && s.k !== 1 && s.k === v) return side(s.x, s.c);
    if (s.k !== 1) s = expandSide(s);
    if (op === '+' || op === '−') {
      const d = frac(op === '+' ? v : -v);
      return isX ? side(fadd(s.x, d), s.c) : side(s.x, fadd(s.c, d));
    }
    const m = op === '×' ? frac(v) : frac(1, v);
    return side(fmul(s.x, m), fmul(s.c, m));
  };
  return { L: one(eq.L), R: one(eq.R) };
}
/** One side with a move written on it but not worked out yet: 2x + 3 − 3 */
export function workingTxt(s: Side, op: Operation, v: number, isX = false): string {
  const t = sideTxt(s);
  const amount = isX ? poly([v, 0]) : num(v);
  if (op === '+' || op === '−') return `${t} ${op} ${v < 0 ? `(${amount})` : amount}`;
  const terms = s.k === 1 && s.x[0] && s.c[0];
  return `${terms ? `(${t})` : t} ${op} ${br(v)}`;
}
/** What a side weighs once x is known. */
export const weigh = (s: Side, x: number) => s.k * (fval(s.x) * x + fval(s.c));
export const expandEq = (eq: Equation): Equation => ({ L: expandSide(eq.L), R: expandSide(eq.R) });
export const tooMessy = (eq: Equation) =>
  [eq.L, eq.R].some((s) => [s.x, s.c].some((f) => f[1] > 12 || Math.abs(fval(f)) > 60));
export const isOne = (f: Fraction) => f[0] === 1 && f[1] === 1;
export const solved = (eq: Equation) =>
  [eq.L, eq.R].some((s, i) => {
    const o = i ? eq.L : eq.R;
    return s.k === 1 && isOne(s.x) && !s.c[0] && !o.x[0];
  });
export type Move =
  | { expand: true; why: string }
  | { expand?: false; op: Operation; v: number; isX?: boolean; why: string };
/** Do one move to both sides. */
export const doMove = (eq: Equation, m: Move) =>
  m.expand ? expandEq(eq) : applyOp(eq, m.op, m.v, m.isX);
// The next sensible move. Used for the hint and by the tests.
export function nextMove(eq: Equation): Move {
  const { L, R } = eq;
  for (const [s, o] of [
    [L, R],
    [R, L],
  ])
    if (s.k !== 1) {
      if (!o.x[0] && o.c[0] % s.k === 0 && o.k === 1)
        return {
          op: '÷',
          v: s.k,
          why: `Everything on one side is multiplied by ${num(s.k)}. Divide both sides by ${num(s.k)}.`,
        };
      return { expand: true, why: 'Expand the brackets first.' };
    }
  if (L.x[0] && R.x[0]) {
    const s = fval(L.x) >= fval(R.x) ? R : L,
      neg = s.x[0] < 0,
      v = Math.abs(s.x[0]);
    if (s.x[1] > 1)
      return { op: '×', v: s.x[1], why: `Clear the fraction. Multiply both sides by ${s.x[1]}.` };
    return {
      op: neg ? '+' : '−',
      v,
      isX: true,
      why: `Get the ${X} terms onto one side. ${neg ? 'Add' : 'Subtract'} ${v === 1 ? '' : v}${X} ${neg ? 'to' : 'from'} both sides.`,
    };
  }
  const s = L.x[0] ? L : R;
  if (s.c[0]) {
    if (s.c[1] > 1)
      return { op: '×', v: s.c[1], why: `Clear the fraction. Multiply both sides by ${s.c[1]}.` };
    const v = Math.abs(s.c[0]),
      neg = s.c[0] < 0;
    return {
      op: neg ? '+' : '−',
      v,
      why: `Undo the ${neg ? '−' : '+'} ${v}. ${neg ? 'Add' : 'Subtract'} ${v} ${neg ? 'to' : 'from'} both sides.`,
    };
  }
  if (s.x[1] > 1)
    return {
      op: '×',
      v: s.x[1],
      why: `${X} is divided by ${s.x[1]}. Multiply both sides by ${s.x[1]}.`,
    };
  return {
    op: '÷',
    v: s.x[0],
    why: `${num(s.x[0])}${X} means ${num(s.x[0])} × ${X}. Divide both sides by ${num(s.x[0])}.`,
  };
}

/** What the player can touch on one side: the x part, the plain number, or a bracket's lots. */
export type Part = 'x' | 'c' | 'lot';
/**
 * The move that clears a touched piece, or a few words when touching it leads nowhere.
 * It never says which piece to clear first. That choice is the maths.
 */
export function moveFor(eq: Equation, on: 'L' | 'R', part: Part): Move | { say: string } {
  const s = eq[on],
    o = eq[on === 'L' ? 'R' : 'L'];
  if (part === 'lot') {
    const next = nextMove(eq);
    return next.expand
      ? { say: `There are ${s.k} equal lots here. Use <b>Expand brackets</b> to unpack them.` }
      : { op: '÷', v: s.k, why: `There are ${s.k} equal lots. Dividing by ${s.k} leaves one lot.` };
  }
  const [n, d] = s[part];
  const amount = part === 'x' ? poly([Math.abs(n), 0]) : num(Math.abs(n));
  const whole: Move = {
    op: '×',
    v: d,
    why: `This is divided by ${d}. Multiplying by ${d} undoes that.`,
  };
  const off: Move = {
    op: n < 0 ? '+' : '−',
    v: Math.abs(n),
    isX: part === 'x',
    why:
      n < 0
        ? `${amount} is taken away here. The opposite is to add ${amount}.`
        : `${amount} is added here. The opposite is to subtract ${amount}.`,
  };
  if (part === 'c') {
    if (d > 1) return whole;
    return s.x[0] || !o.x[0]
      ? off
      : { say: `This side is already just a number. Work on the side with ${X}.` };
  }
  if (d > 1) return whole;
  if (o.x[0]) return off;
  if (s.c[0])
    return {
      say:
        n === 1
          ? `${X} is what you want on its own. Clear what is with it.`
          : `Clear the plain number off this side first. Then you can share out the ${X}s.`,
    };
  return {
    op: '÷',
    v: n,
    why: `${poly([n, 0])} means ${X} multiplied by ${num(n)}. The opposite is to divide by ${num(n)}.`,
  };
}

/** What has been done to x, in the order it happened: "x is multiplied by 2, then 3 is added." */
export function story({ L, R }: Equation): string {
  const s = L.x[0] ? L : R;
  if (s.k !== 1 || (L.x[0] && R.x[0])) return '';
  const done: string[] = [];
  if (s.x[0] !== 1) done.push(`${X} is multiplied by ${num(s.x[0])}`);
  if (s.x[1] > 1) done.push(done.length ? `divided by ${s.x[1]}` : `${X} is divided by ${s.x[1]}`);
  if (s.c[0]) {
    const c = ftxt([Math.abs(s.c[0]), s.c[1]]);
    const what = `${c} is ${s.c[0] < 0 ? 'taken away' : 'added'}`;
    done.push(done.length ? what : `${what} ${s.c[0] < 0 ? 'from' : 'to'} ${X}`);
  }
  return done.length ? `${done.join(', then ')}.` : '';
}
/** Moves left when every move is a sensible one. */
export function movesLeft(eq: Equation): number {
  let n = 0;
  for (; !solved(eq) && n < 12; n++) eq = doMove(eq, nextMove(eq));
  return n;
}
