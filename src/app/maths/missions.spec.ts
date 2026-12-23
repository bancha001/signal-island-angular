import { doMove, fval, isOne, nextMove, solved, tooMessy } from './equation';
import { mission } from './missions';
import { plain } from './text';
import { Question, Values } from './types';

/** Works out displayed maths without using any of the generator's own arithmetic. */
function work(html: string, x = 0): number {
  const s = html
    .replace(/<sup>2<\/sup>/g, '**2')
    .replace(/<[^>]+>/g, '')
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/½/g, '0.5')
    .replace(/\s/g, '')
    .replace(/(\d|x|\))(?=\(|x)/g, '$1*')
    // -4**2 is a syntax error in JavaScript, and means -(4**2)
    .replace(/(^|[^\w)])-(\d+|x|\(x[-+]\d+\))\*\*2/g, '$1-1*($2)**2')
    .replace(/x/g, `(${x})`);
  return Function(`return ${s}`)();
}
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** Everything wrong with a question, as text. */
function problems(q: Question): string[] {
  const out: string[] = [];
  const need = (ok: boolean, why: string) => ok || out.push(why);
  need(!/undefined|NaN|\[object/.test(q.prompt + q.solution + q.hint), 'broken text');

  if (q.kind === 'balance') {
    const x = q.ans['x'];
    const [L, R] = q.prompt.replace(/<i>x<\/i>\/(\d)/, '<i>x</i>*(1/$1)').split(' = ');
    need(near(work(L, x), work(R, x)), 'x does not satisfy the equation');
    need(!near(work(L, x + 1), work(R, x + 1)), 'more than one solution');
    let e = q.eq;
    for (let k = 0; !solved(e) && k < 9; k++) {
      e = doMove(e, nextMove(e));
      need(!tooMessy(e), 'following the hints gets messy');
    }
    need(solved(e) && fval(isOne(e.L.x) ? e.R.c : e.L.c) === x, 'following the hints fails');
    need(q.par >= 1 && q.par <= 5, `par is ${q.par}`);
    return out;
  }

  for (const f of q.fields) {
    const a = q.ans[f.key];
    const inside = f.values
      ? f.values.includes(a)
      : Number.isInteger(a) && a >= f.min && a <= f.max;
    need(inside, `answer out of range: ${f.key}`);
  }
  need(q.check(q.ans), 'its own answer is rejected');
  const start: Values = Object.fromEntries(q.fields.map((f) => [f.key, f.start]));
  need(q.check(start) || !/^$|undefined|NaN/.test(q.feedback(start)), 'bad feedback');

  const xs = [-3, 2, 5];
  if (q.kind === 'dive') need(near(work(q.prompt), q.ans['v']), 'wrong answer');
  if (q.kind === 'expand') {
    const { a = 0, b, c = 0 } = q.ans;
    need(
      xs.every((x) => near(work(q.prompt, x), a * x * x + b * x + c)),
      'wrong expansion',
    );
    const inTray = q.cells.every(({ t }) => q.tray.some((o) => o.c === t.c && o.p === t.p));
    need(inTray, 'the tray misses a term');
  }
  if (q.kind === 'factor') {
    const factors = q.solution.split(' = ')[1];
    need(
      xs.every((x) => near(work(q.prompt, x), work(factors, x))),
      'wrong factors',
    );
  }
  if (q.kind === 'flight') {
    const f = q.fn(q.ans);
    need(
      q.rings.every(([x, y]) => near(f(x), y)),
      'misses a ring',
    );
    if (q.beacon) {
      const { h, k } = q.ans;
      need(near(work(q.prompt.split(' = ')[1], h), k), 'the turning point is not on the curve');
      need(near(f(h - 1), f(h + 1)), 'the turning point is not in the middle');
    } else {
      const shown = q.solution.split(' = ')[1].split(/ turns| is 0/)[0];
      need(
        xs.every((x) => near(work(shown, x), f(x))),
        'the equation shown is not the path',
      );
    }
  }
  return out;
}

describe('missions', () => {
  for (let station = 0; station < 5; station++)
    for (let level = 0; level < 3; level++)
      it(`station ${station + 1} level ${level + 1} only makes correct questions`, () => {
        const bad = new Set<string>();
        for (let round = 0; round < 500; round++) {
          const questions = mission(station, level);
          expect(questions.length).toBe(6);
          for (const q of questions)
            for (const why of problems(q)) bad.add(`${plain(q.prompt)}: ${why}`);
        }
        expect([...bad].slice(0, 5)).toEqual([]);
      });
});
