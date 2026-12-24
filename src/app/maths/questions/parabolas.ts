import { SQ, X, bracket, int, num, nz, pick, poly, signed, until } from '../text';
import { Field, FlightQuestion, Values } from '../types';

/** Station 5: parabolas on a board from −9 to 9. */
const A_VALUES = [-2, -1, -0.5, 0.5, 1, 2];
const pt = (x: number, y: number) => `(${num(x)}, ${num(y)})`;
const inBoard = (p: [number, number]) => Math.abs(p[0]) <= 9 && Math.abs(p[1]) <= 9;
// Slot H is the number written in the bracket, so the turning point is at x = -H
function vertexQ(
  skill: string,
  a: number,
  h: number,
  k: number,
  free: ('a' | 'H' | 'k')[],
  hint: string,
  live = true,
): FlightQuestion | null {
  const f = (x: number) => a * (x - h) ** 2 + k;
  const d = Math.abs(a) === 0.5 ? 2 : Math.abs(a) === 2 ? 1 : pick([1, 2]);
  const rings: [number, number][] = [
    [h, k],
    [h - d, f(h - d)],
    [h + d, f(h + d)],
  ];
  if (!rings.every(inBoard)) return null;
  const fields: Field[] = [],
    ans: Values = {};
  const aT = a === 1 ? '' : a === -1 ? '−' : num(a);
  if (free.includes('a')) {
    fields.push({ key: 'a', values: A_VALUES, min: -2, max: 2, start: 1 });
    ans.a = a;
  }
  if (free.includes('H')) {
    fields.push({ key: 'H', min: -9, max: 9, start: 0, sign: true });
    ans.H = -h;
  }
  if (free.includes('k')) {
    fields.push({ key: 'k', min: -9, max: 9, start: 0, sign: true });
    ans.k = k;
  }
  const fn = (v: Values) => (x: number) => (v.a ?? a) * (x + (v.H ?? -h)) ** 2 + (v.k ?? k);
  const eqn = `${aT}${h ? bracket(1, -h) : X}${SQ}${k ? ' ' + signed(k) : ''}`;
  return {
    kind: 'flight',
    skill,
    prompt:
      free.length === 3 ? 'Fly through all three rings' : 'Set the flight path through the rings',
    fields,
    ans,
    rings,
    fn,
    live,
    hint,
    template: `<i>y</i> = ${free.includes('a') ? '{a}' : aT}${free.includes('H') ? `(${X} {H})` : h ? bracket(1, -h) : X}${SQ}${free.includes('k') ? ' {k}' : k ? ' ' + signed(k) : ''}`,
    solution: `<i>y</i> = ${eqn} turns at ${pt(h, k)}.`,
    check: (v) => Object.keys(ans).every((key) => v[key] === ans[key]),
    feedback(v) {
      const m = { a: v.a ?? a, H: v.H ?? -h, k: v.k ?? k };
      if (m.H === h && h)
        return `Your curve moved the wrong way. (${X} − 3) moves it <b>right</b> 3, and (${X} + 3) moves it left 3.`;
      if (-m.H !== h)
        return `Your curve turns at ${X} = ${num(-m.H)}. The gold ring is at a different ${X}.`;
      if (m.k !== k)
        return `Left and right are correct. Your turning point is at height ${num(m.k)}, so shift it ${m.k < k ? 'up' : 'down'}.`;
      if (Math.sign(m.a) !== Math.sign(a))
        return 'The turning point is right, but the curve opens the wrong way. Change the sign in front.';
      return `The turning point is right. Now make the curve ${Math.abs(m.a) < Math.abs(a) ? 'steeper' : 'wider'}.`;
    },
  };
}
function rootsQ(a: number, p: number, q: number): FlightQuestion | null {
  const f = (x: number) => a * (x - p) * (x - q),
    h = (p + q) / 2;
  const rings: [number, number][] = [
    [h, f(h)],
    [p, 0],
    [q, 0],
  ];
  if (!rings.every(inBoard)) return null;
  const ans = { P: -p, Q: -q };
  return {
    kind: 'flight',
    skill: 'x-intercepts from factors',
    prompt: `Cross the ${X}-axis at both rings`,
    ans,
    rings,
    fn: (v) => (x: number) => a * (x + v.P) * (x + v.Q),
    fields: [
      { key: 'P', min: -9, max: 9, start: 0, sign: true },
      { key: 'Q', min: -9, max: 9, start: 0, sign: true },
    ],
    template: `<i>y</i> = ${a < 0 ? '−' : ''}(${X} {P})(${X} {Q})`,
    hint: `The curve crosses the axis where a bracket equals 0. (${X} − 4) is 0 when ${X} = 4.`,
    solution: `<i>y</i> = ${a < 0 ? '−' : ''}${bracket(1, -p)}${bracket(1, -q)} is 0 at ${X} = ${num(p)} and ${X} = ${num(q)}.`,
    check: (v) => (v.P === -p && v.Q === -q) || (v.P === -q && v.Q === -p),
    feedback: (v) =>
      (v.P === p && v.Q === q) || (v.P === q && v.Q === p)
        ? `The signs are flipped. The bracket has to equal 0 at the ring.`
        : `Your path crosses at ${X} = ${num(-v.P)} and ${X} = ${num(-v.Q)}.`,
  };
}
function turnQ(a: number, p: number, q: number, std: boolean): FlightQuestion | null {
  const h = (p + q) / 2,
    f = (x: number) => a * (x - p) * (x - q),
    k = f(h);
  if (!inBoard([h, k]) || (std && a < 0)) return null;
  const eqn = std
    ? poly([1, -(p + q), p * q])
    : `${a < 0 ? '−' : ''}${bracket(1, -p)}${bracket(1, -q)}`;
  return {
    kind: 'flight',
    skill: 'Finding the turning point',
    prompt: `<i>y</i> = ${eqn}`,
    sub: `Place the beacon on the ${a > 0 ? 'lowest' : 'highest'} point of this flight path.`,
    ans: { h, k },
    rings: [],
    beacon: true,
    fn: () => f,
    fields: [
      { key: 'h', min: -9, max: 9, start: 0 },
      { key: 'k', min: -9, max: 9, start: 0 },
    ],
    template: '( {h} , {k} )',
    hint: std
      ? `Factorise to find where it crosses the ${X}-axis. The turning point is halfway between.`
      : `It crosses the ${X}-axis at ${num(p)} and ${num(q)}. The turning point is halfway between.`,
    solution: `Crosses at ${num(p)} and ${num(q)}, so it turns at ${X} = ${num(h)}. Put ${num(h)} in: <i>y</i> = ${num(k)}.`,
    check: (v) => v.h === h && v.k === k,
    feedback: (v) =>
      v.h !== h
        ? `The turning point is halfway between the two places it crosses the ${X}-axis.`
        : `${X} = ${num(h)} is right. Now put ${X} = ${num(h)} into the equation to get the height.`,
  };
}
export const parabolas = {
  up: () =>
    until(() =>
      vertexQ(
        'Shifting up and down',
        pick([1, 1, -1]),
        0,
        nz(-6, 6),
        ['k'],
        'The number at the end lifts or lowers the whole curve.',
      ),
    ),
  across: () =>
    until(() =>
      vertexQ(
        'Shifting left and right',
        pick([1, -1]),
        nz(-6, 6),
        0,
        ['H'],
        `(${X} − 3)${SQ} turns where the bracket is 0, at ${X} = 3.`,
      ),
    ),
  shift: (live = true) =>
    until(() =>
      vertexQ(
        'Turning point form',
        pick([1, -1]),
        nz(-6, 6),
        nz(-6, 6),
        ['H', 'k'],
        'Read the gold ring’s coordinates. That is the turning point.',
        live,
      ),
    ),
  full: () =>
    until(() =>
      vertexQ(
        'Shape and turning point',
        pick(A_VALUES),
        nz(-5, 5),
        nz(-6, 6),
        ['a', 'H', 'k'],
        'Gold ring first: it sets the turning point. Then use a silver ring to find the number in front.',
        false,
      ),
    ),
  roots: () =>
    until(() => {
      const p = int(-7, 6),
        q = p + 2 * int(1, 3);
      return p && q && rootsQ(pick([1, -1]), p, q);
    }),
  turn: (s: boolean) =>
    until(() => {
      const p = int(-7, 6),
        q = p + 2 * int(1, 2);
      return p && q && p + q && turnQ(s ? 1 : pick([1, -1]), p, q, s);
    }),
};
