import { TestBed } from '@angular/core/testing';
import { Part, nextMove, solved } from '../maths/equation';
import { Term } from '../maths/types';
import type { Island } from '../scene/island';
import { Game } from './game';
import { Progress } from './progress';

/** What the pointer is over on the scale. */
let touched: { on: 'L' | 'R'; part: Part } | null = null;

/** An island with no graphics, where every animation finishes at once. */
function flatIsland(): Island {
  const nothing = () => {};
  const soon = async () => {};
  const station = {
    group: { visible: true },
    view: { at: null },
    setup: nothing,
    clear: nothing,
    preview: nothing,
    play: soon,
    reveal: soon,
    tip: soon,
    level: soon,
    show: nothing,
    hit: () => touched,
    win: soon,
    focus: nothing,
    fillCell: soon,
    wrongCell: soon,
  };
  const world = {
    droneShell: { color: { set: nothing } },
    stopTweens: nothing,
    sunAt: nothing,
    setLighthouse: nothing,
    goTo: nothing,
    wait: soon,
  };
  const stations = [station, station, station, station, station];
  return { world, stations, balance: station, field: station, pins: [] } as unknown as Island;
}
const settle = () => new Promise((done) => setTimeout(done, 0));

describe('Game', () => {
  let game: Game;
  let progress: Progress;

  beforeEach(() => {
    localStorage.clear();
    game = TestBed.inject(Game);
    progress = TestBed.inject(Progress);
    progress.update({ sound: false });
    game.attach(flatIsland());
  });
  afterEach(() => game.detach());

  /** On the first questions the other side is a press of its own. */
  async function levelUp() {
    await settle();
    if (game.tipped()) game.go();
    await settle();
  }
  /** Answer the current question, after getting it wrong `mistakes` times. */
  async function answer(mistakes = 0) {
    const q = game.question()!;
    if (q.kind === 'balance') {
      while (!game.done()) {
        const m = nextMove(game.equation()!);
        if (m.expand) game.expandBrackets();
        else {
          game.setOperation(m.op);
          game.setIsX(!!m.isX);
          game.values.set({ n: m.v });
          game.go();
          await levelUp();
        }
        await settle();
      }
      return;
    }
    while (q.kind === 'expand' && game.filling()) {
      const { t } = q.cells[game.plot()];
      await game.plant(q.tray.findIndex((o: Term) => o.c === t.c && o.p === t.p));
    }
    for (let i = 0; i < mistakes; i++) {
      game.go();
      await settle();
    }
    if (game.done()) return;
    game.values.set(q.ans);
    game.go();
    await settle();
  }
  async function play(station: number, level: number, mistakes = 0) {
    game.begin(station, level);
    game.ask();
    for (let i = 0; i < 6; i++) {
      await answer(mistakes);
      expect(game.done()).toBe(true);
      game.go();
    }
  }

  it('starts with only the first station open', () => {
    expect([0, 1, 2, 3, 4].map((s) => progress.open(s, 0))).toEqual([
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it('can be played from start to finish, and lights the lighthouse', async () => {
    for (let level = 0; level < 3; level++)
      for (let station = 0; station < 5; station++) {
        expect(progress.open(station, level)).toBe(true);
        await play(station, level);
        expect(game.results()).toEqual(Array(6).fill('first'));
        expect(progress.save().perfect[station][level]).toBe(1);
        expect(progress.save().lit).toBe(level > 0 || station === 4);
      }
    expect(progress.next()).toBeNull();
  });

  it('gives half marks for a second try', async () => {
    await play(0, 0, 1);
    expect(game.results()).toEqual(Array(6).fill('second'));
    expect(game.xp()).toBe(300);
    expect(progress.passed(0, 0)).toBe(true);
  });

  it('shows the answer after two misses, and does not pass the level', async () => {
    await play(0, 0, 2);
    expect(game.results()).toEqual(Array(6).fill('miss'));
    expect(game.xp()).toBe(0);
    expect(progress.open(1, 0)).toBe(false);
    expect(game.card()?.title).toBe('Not quite there');
  });

  it('gives fewer points after a hint', async () => {
    game.begin(0, 0);
    game.ask();
    game.hint();
    await answer();
    expect(game.results()).toEqual(['hint']);
    expect(game.xp()).toBe(70);
  });

  it('puts the equation back with undo', async () => {
    game.begin(1, 0);
    game.ask();
    const before = game.prompt();
    game.setOperation('+');
    game.go();
    await levelUp();
    expect(game.prompt()).not.toBe(before);
    game.undo();
    expect(game.prompt()).toBe(before);
    expect(game.workings()).toEqual([]);
  });

  it('starts a new number after each move', async () => {
    game.begin(1, 0);
    game.ask();
    game.setOperation('+');
    game.typeDigit('1');
    game.go();
    await levelUp();
    game.typeDigit('2');
    expect(game.values()).toEqual({ n: 2 });
  });

  it('does nothing on the balance until a move is chosen', async () => {
    game.begin(1, 0);
    game.ask();
    const before = game.prompt();
    expect(game.canGo()).toBe(false);
    game.go();
    await settle();
    expect(game.prompt()).toBe(before);
    game.setOperation('−');
    expect(game.canGo()).toBe(true);
    game.go();
    await levelUp();
    expect(game.operation()).toBeNull();
  });

  it('leaves the scale tipped at first, until the other side gets the same move', async () => {
    game.begin(1, 0);
    game.ask();
    const before = game.prompt();
    game.setOperation('+');
    game.go();
    await settle();
    expect(game.prompt()).toContain('&gt;');
    expect(game.locked()).toBe(true);
    expect(game.goLabel()).toBe('Add 1 to the other side');
    game.go();
    await settle();
    expect(game.prompt()).toContain(' = ');
    expect(game.prompt()).not.toBe(before);
    expect(game.workings().length).toBe(1);
  });

  it('can solve every equation by touching the scale', async () => {
    for (let level = 0; level < 3; level++)
      for (let round = 0; round < 12; round++) {
        game.begin(1, level);
        game.ask();
        while (game.question()?.kind === 'balance' && game.results().length < 6) {
          const m = nextMove(game.equation()!);
          if (m.expand) {
            touched = { on: game.equation()!.L.k !== 1 ? 'L' : 'R', part: 'lot' };
            game.touch(0, 0, false);
            expect(game.note().html).toContain('Expand brackets');
            expect(game.canGo()).toBe(false);
            game.expandBrackets();
          } else {
            const offered = (['L', 'R'] as const).flatMap((on) =>
              (['x', 'c', 'lot'] as const).map((part) => {
                const side = game.equation()![on];
                if (part === 'lot' ? side.k === 1 : side.k !== 1 || !side[part][0]) return false;
                touched = { on, part };
                game.touch(0, 0, false);
                return (
                  game.operation() === m.op &&
                  game.values()['n'] === m.v &&
                  game.isX() === !!m.isX && { on, part }
                );
              }),
            );
            touched = offered.find((o) => o) || null;
            expect(touched, game.prompt()).not.toBeNull();
            game.touch(0, 0, false);
            game.go();
            await levelUp();
          }
          await settle();
          if (solved(game.equation()!)) game.go();
        }
        expect(game.results()).toEqual(Array(6).fill('first'));
      }
  });

  it('types numbers, including negatives, and stays in range', () => {
    game.begin(0, 0);
    game.ask();
    game.typeDigit('1');
    game.typeDigit('5');
    game.flipSign();
    expect(game.values()).toEqual({ v: -15 });
    game.typeDigit('9');
    expect(game.values()).toEqual({ v: -9 });
    game.typeDigit('9');
    expect(game.values()).toEqual({ v: -9 });
  });

  it('remembers progress', async () => {
    await play(0, 0);
    const saved = JSON.parse(localStorage.getItem('signal-island-v1')!);
    expect(saved.best[0][0]).toBe(6);
    expect(saved.xp).toBe(progress.save().xp);
  });
});
