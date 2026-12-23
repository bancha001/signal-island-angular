import { SQ, X, bracket, int, num, nz, pick, poly, shuffle } from '../text';
import { ExpandQuestion, Field, Plot, Term, Values } from '../types';

/** Station 3: expanding brackets, one plot of the field at a time. */
const T = (c: number, p: number): Term => ({ c, p });
export const termTxt = (t: Term) => poly(t.p === 2 ? [t.c, 0, 0] : t.p === 1 ? [t.c, 0] : [t.c]);
function expQ(
  skill: string,
  prompt: string,
  rows: Term[],
  cols: Term[],
  hint: string,
  traps: [test: (v: Values) => boolean, message: string][] = [],
): ExpandQuestion {
  const cells: Plot[] = [],
    total = [0, 0, 0];
  rows.forEach((r, i) =>
    cols.forEach((c, j) => {
      const t = T(r.c * c.c, r.p + c.p);
      cells.push({ i, j, t });
      total[2 - t.p] += t.c;
    }),
  );
  const key = (t: Term) => t.c + '|' + t.p,
    tray = new Map(cells.map((c) => [key(c.t), c.t]));
  const decoys: Term[] = [];
  cells.forEach(({ i, j, t }) => {
    decoys.push(T(-t.c, t.p));
    if (t.p === 1) decoys.push(T(rows[i].c + cols[j].c, 0));
    if (t.p === 0) decoys.push(T(rows[i].c + cols[j].c, 0));
    if (t.p === 2) decoys.push(T(t.c * 2, 1));
    if (t.p === 1) decoys.push(T(t.c, 2));
  });
  for (const d of shuffle(decoys)) {
    if (tray.size >= cells.length + 3 && tray.size >= 5) break;
    if (d.c && !tray.has(key(d))) tray.set(key(d), d);
  }
  const quad = total[0] !== 0,
    fields: Field[] = [];
  if (quad) fields.push({ key: 'a', min: -12, max: 12, start: 1 });
  fields.push(
    { key: 'b', min: -30, max: 30, start: 0, sign: quad },
    { key: 'c', min: -99, max: 99, start: 0, sign: true },
  );
  const ans: Values = { b: total[1], c: total[2] };
  if (quad) ans.a = total[0];
  return {
    kind: 'expand',
    skill,
    prompt,
    rows,
    cols,
    cells,
    hint,
    fields,
    ans,
    tray: shuffle([...tray.values()]),
    template: (quad ? `{a}${X}${SQ} ` : '') + `{b}${X} {c}`,
    solution: `${prompt} = ${poly(total)}`,
    check: (v) => Object.keys(ans).every((k) => v[k] === ans[k]),
    feedback(v) {
      for (const [f, msg] of traps) if (f(v)) return msg;
      if (quad && v.b !== ans.b) return `Add the two ${X} plots together, signs included.`;
      if (v.b !== ans.b) return `Look at the ${X} plot again.`;
      return v.c !== ans.c
        ? 'Look at the plain number plot again.'
        : `Look at the ${X}${SQ} plot again.`;
    },
    cellFeedback(cell, t) {
      const r = rows[cell.i],
        c = cols[cell.j],
        q = `${termTxt(r)} × ${termTxt(c).replace(/^−.*/, (m) => `(${m})`)}`;
      if (t.p === cell.t.p && t.c === -cell.t.c) return `Right size, check the sign: ${q}.`;
      return `This plot is ${q}.`;
    },
  };
}
export const expanding = {
  single: () => {
    const a = int(2, 6),
      b = nz(-7, 7),
      m = pick([1, 1, 2, 3]);
    return expQ(
      'Single brackets',
      `${a}${bracket(m, b)}`,
      [T(a, 0)],
      [T(m, 1), T(b, 0)],
      `The ${a} multiplies <b>both</b> terms inside.`,
    );
  },
  singleNeg: () => {
    const a = -int(2, 5),
      b = nz(-6, 6),
      m = pick([1, 2]);
    return expQ(
      'Negative outside a bracket',
      `${num(a)}${bracket(m, b)}`,
      [T(a, 0)],
      [T(m, 1), T(b, 0)],
      `The ${num(a)} multiplies both terms, sign included.`,
    );
  },
  singleX: () => {
    const m = int(1, 4),
      b = nz(-7, 7);
    const q = expQ(
      'Multiplying by x',
      `${poly([m, 0])}${bracket(1, b)}`,
      [T(m, 1)],
      [T(1, 1), T(b, 0)],
      `${X} × ${X} = ${X}${SQ}`,
    );
    q.fields = q.fields.filter((f) => f.key !== 'c');
    delete q.ans.c;
    q.template = `{a}${X}${SQ} {b}${X}`;
    return q;
  },
  dbl: (s?: 'pos'): ExpandQuestion => {
    const a = s === 'pos' ? int(1, 6) : nz(-7, 7),
      b = s === 'pos' ? int(1, 6) : nz(-7, 7);
    return a === -b || a === b || (s !== 'pos' && a > 0 && b > 0)
      ? expanding.dbl(s)
      : expQ(
          'Double brackets',
          `${bracket(1, a)}${bracket(1, b)}`,
          [T(1, 1), T(b, 0)],
          [T(1, 1), T(a, 0)],
          'Every term in one bracket multiplies every term in the other. Four plots, four products.',
          [
            [
              (v) => v.c === a + b && a + b !== a * b,
              'The last term is the two numbers multiplied, not added.',
            ],
          ],
        );
  },
  sq: (): ExpandQuestion => {
    const a = nz(-7, 7);
    return Math.abs(a) < 2
      ? expanding.sq()
      : expQ(
          'Perfect squares',
          `${bracket(1, a)}${SQ}`,
          [T(1, 1), T(a, 0)],
          [T(1, 1), T(a, 0)],
          `${bracket(1, a)}${SQ} means ${bracket(1, a)} × ${bracket(1, a)}.`,
          [[(v) => v.b === 0, `Don’t lose the middle: there are two ${X} plots.`]],
        );
  },
  dots: () => {
    const a = int(2, 8);
    return expQ(
      'Difference of two squares',
      `${bracket(1, a)}${bracket(1, -a)}`,
      [T(1, 1), T(-a, 0)],
      [T(1, 1), T(a, 0)],
      `Watch what happens to the two ${X} plots.`,
    );
  },
  lead: (): ExpandQuestion => {
    const m = int(2, 3),
      a = nz(-5, 5),
      b = nz(-5, 5);
    return m * b + a === 0
      ? expanding.lead()
      : expQ(
          'Harder double brackets',
          `${bracket(m, a)}${bracket(1, b)}`,
          [T(1, 1), T(b, 0)],
          [T(m, 1), T(a, 0)],
          `${m}${X} multiplies both terms in the second bracket.`,
        );
  },
};
