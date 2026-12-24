import { equations } from './questions/equations';
import { expanding } from './questions/expanding';
import { factorising } from './questions/factorising';
import { negatives } from './questions/negatives';
import { parabolas } from './questions/parabolas';
import { Question } from './types';

/** 5 stations, 3 levels each, 6 questions a level, easier first. */
const PLAN: (() => Question)[][][] = [
  [
    [
      negatives.addUp,
      negatives.sub,
      negatives.add,
      negatives.subNeg,
      negatives.add,
      negatives.subNeg,
    ],
    [negatives.subNeg, negatives.mul, negatives.mul, negatives.div, negatives.div, negatives.mul],
    [
      negatives.order,
      negatives.square,
      negatives.orderSub,
      negatives.square,
      negatives.order,
      negatives.orderSub,
    ],
  ],
  [
    [equations.plus, equations.times, equations.plus, equations.two, equations.two, equations.two],
    [
      equations.two,
      equations.twoNeg,
      equations.twoNeg,
      equations.both,
      equations.both,
      equations.both,
    ],
    [
      equations.brk,
      equations.frac,
      equations.brk,
      equations.frac,
      equations.brkBoth,
      equations.brkBoth,
    ],
  ],
  [
    [
      expanding.single,
      expanding.single,
      expanding.single,
      expanding.singleNeg,
      expanding.singleNeg,
      expanding.singleX,
    ],
    [
      () => expanding.dbl('pos'),
      () => expanding.dbl('pos'),
      () => expanding.dbl(),
      () => expanding.dbl(),
      () => expanding.dbl(),
      () => expanding.dbl(),
    ],
    [expanding.sq, expanding.dots, expanding.sq, expanding.lead, expanding.dots, expanding.lead],
  ],
  [
    [
      factorising.common,
      factorising.common,
      factorising.common,
      factorising.commonX,
      factorising.commonX,
      factorising.commonX,
    ],
    [
      factorising.pos,
      factorising.pos,
      factorising.mix,
      factorising.mix,
      factorising.mix,
      factorising.mix,
    ],
    [
      factorising.dots,
      factorising.sq,
      factorising.dots,
      factorising.lead,
      factorising.lead,
      factorising.lead,
    ],
  ],
  [
    [
      parabolas.up,
      parabolas.up,
      parabolas.across,
      parabolas.across,
      () => parabolas.shift(),
      () => parabolas.shift(),
    ],
    [
      () => parabolas.shift(false),
      parabolas.full,
      parabolas.full,
      parabolas.full,
      parabolas.full,
      parabolas.full,
    ],
    [
      parabolas.roots,
      parabolas.roots,
      () => parabolas.turn(false),
      parabolas.roots,
      () => parabolas.turn(true),
      () => parabolas.turn(true),
    ],
  ],
];

/** A fresh set of questions for one level, avoiding repeats. */
export function mission(station: number, level: number): Question[] {
  const seen = new Set<string>();
  return PLAN[station][level].map((make) => {
    let q = make();
    const id = () => q.prompt + JSON.stringify(q.ans);
    for (let n = 0; seen.has(id()) && n < 30; n++) q = make();
    seen.add(id());
    return q;
  });
}
