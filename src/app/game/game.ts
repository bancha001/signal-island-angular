import { Injectable, computed, inject, signal } from '@angular/core';
import {
  applyOp,
  doMove,
  moveFor,
  movesLeft,
  nextMove,
  sideTxt,
  solved,
  story,
  tooMessy,
  weigh,
  workingTxt,
} from '../maths/equation';
import { mission } from '../maths/missions';
import { termTxt } from '../maths/questions/expanding';
import { X, br, clampTo, num, plain, poly, signed } from '../maths/text';
import {
  AnswerQuestion,
  BalanceQuestion,
  Equation,
  ExpandQuestion,
  Field,
  Operation,
  Question,
  Values,
} from '../maths/types';
import type { Island } from '../scene/island';
import type { AnswerStation } from '../scene/stations/station';
import { Card, CardAction } from './card';
import { BRIEFS, PAINTS, PASS, STATIONS, TIPS } from './levels';
import { Progress } from './progress';
import { Sound } from './sound';

/** How a question went: right first time, with a hint, on a second go, or not at all. */
export type Result = 'first' | 'hint' | 'second' | 'miss';
export interface Level {
  station: number;
  level: number;
  questions: Question[];
}
export interface Note {
  html: string;
  tone: '' | 'good' | 'bad';
  title?: string;
}

interface Tipped {
  /** The two sides as they are, with < or > between them. */
  html: string;
  button: string;
  finish: () => void;
}

/** The number the player picks for a move on the balance. */
const AMOUNT: Field = { key: 'n', min: -20, max: 20, start: 1, nonzero: true };
const SILENT: Note = { html: '', tone: '' };
const PRAISE = ['Correct', 'Spot on', 'Exactly right', 'Nailed it'];
const eqTxt = (eq: Equation) => `${sideTxt(eq.L)} = ${sideTxt(eq.R)}`;

/** The flow of the game: hub, levels, questions and scoring. The 3D island follows along. */
@Injectable({ providedIn: 'root' })
export class Game {
  private readonly progress = inject(Progress);
  private readonly sound = inject(Sound);
  private island: Island | null = null;

  /** The island is built and the hub can be shown. */
  readonly ready = signal(false);
  readonly card = signal<Card | null>(null);

  /* ---- the level ---- */
  /** Null on the hub. */
  readonly level = signal<Level | null>(null);
  readonly index = signal(0);
  readonly results = signal<Result[]>([]);
  readonly streak = signal(0);
  readonly xp = signal(0);

  /* ---- the question ---- */
  /** Null while the brief is showing. */
  readonly question = signal<Question | null>(null);
  readonly values = signal<Values>({});
  readonly selected = signal('');
  readonly note = signal<Note>(SILENT);
  /** An animation is playing, so controls wait. */
  readonly busy = signal(false);
  readonly done = signal(false);
  private tries = 0;
  private wrongPlots = 0;
  private hinted = false;
  private typed = '';

  /* ---- the balance ---- */
  readonly equation = signal<Equation | null>(null);
  /** Null until the player chooses a move. */
  readonly operation = signal<Operation | null>(null);
  readonly isX = signal(false);
  /** The side the player touched, which changes first. */
  private readonly first = signal<'L' | 'R'>('L');
  /** Early on the player levels the scale by hand, to see why both sides need the move. */
  private readonly byHand = computed(() => this.level()?.level === 0 && this.index() < 2);
  /** Only one side has changed so far, and the scale is tipped until the player does the other. */
  readonly tipped = signal<Tipped | null>(null);
  /** On level 1, what has been done to x. That is what the player has to undo. */
  readonly story = computed(() => {
    const eq = this.equation();
    return eq && !this.locked() && this.level()?.level === 0 ? story(eq) : '';
  });
  /** The chosen move written on both sides, before it is worked out. */
  readonly working = computed(() => {
    const eq = this.equation();
    const op = this.operation();
    const n = this.values()['n'];
    if (!eq || !op || !n || this.locked()) return '';
    const written = (on: 'L' | 'R') => workingTxt(eq[on], op, n, this.isX());
    // by hand, one side changes before the other, so there is no = to write yet
    return this.byHand() ? written(this.first()) : `${written('L')} = ${written('R')}`;
  });
  readonly workings = signal<{ eq: Equation; html: string; move: string }[]>([]);
  private moves = 0;

  /* ---- the fields ---- */
  readonly filling = signal(false);
  readonly plot = signal(0);
  readonly filled = signal<boolean[]>([]);

  readonly fields = computed<Field[]>(() => {
    const q = this.question();
    return !q ? [] : q.kind === 'balance' ? [AMOUNT] : q.fields;
  });
  readonly locked = computed(() => this.busy() || this.done() || !!this.tipped());
  readonly lastQuestion = computed(() => this.index() === 5);

  readonly prompt = computed(() => {
    const eq = this.equation();
    const tipped = this.tipped();
    if (tipped) return tipped.html;
    return eq ? eqTxt(eq) : (this.question()?.prompt ?? '');
  });
  readonly lead = computed(() => {
    const q = this.question();
    switch (q?.kind) {
      case 'dive':
        return `Pip starts at ${num(q.path[0])}. Where does Pip end up?`;
      case 'balance':
        return `Get one ${X} alone on a side`;
      case 'factor':
        return 'Factorise: which brackets multiply to this?';
      case 'flight':
        return q.sub ?? '';
      case 'expand': {
        if (!this.filling())
          return q.cells.length > 2
            ? 'Now collect the plots into one answer'
            : 'Now write the answer';
        const { i, j } = q.cells[this.plot()];
        const across = termTxt(q.cols[j]);
        return `Glowing plot: ${termTxt(q.rows[i])} × ${q.cols[j].c < 0 ? `(${across})` : across} = ?`;
      }
      default:
        return '';
    }
  });
  /** The words on the main button. */
  readonly goLabel = computed(() => {
    if (this.done()) return this.lastQuestion() ? 'Finish level' : 'Next';
    const kind = this.question()?.kind;
    const tipped = this.tipped();
    if (tipped) return tipped.button;
    if (kind === 'balance')
      return this.moveText(this.byHand() ? '' : ' both sides') || 'Choose a move';
    return kind === 'flight' && !this.beacon() ? 'Fly' : 'Check';
  });
  /** The main button can be pressed. */
  readonly canGo = computed(
    () =>
      !this.busy() &&
      (this.done() ||
        this.question()?.kind !== 'balance' ||
        this.operation() !== null ||
        !!this.tipped()),
  );
  private readonly beacon = computed(() => {
    const q = this.question();
    return q?.kind === 'flight' && !!q.beacon;
  });
  readonly canExpand = computed(() => {
    const eq = this.equation();
    return !!eq && (eq.L.k !== 1 || eq.R.k !== 1);
  });

  /** Changes whenever the player leaves or restarts, so old animations know to stop. */
  private run = 0;

  /** Called once the 3D island is built. */
  attach(island: Island) {
    this.island = island;
    island.world.onRing = (n) => this.sound.ring(n);
    this.paint(this.progress.save().paint);
    this.ready.set(true);
    this.hub();
  }
  detach() {
    this.run++;
    this.island = null;
    this.ready.set(false);
  }

  /** Run something after every drawn frame. Returns a way to stop. */
  eachFrame(draw: (island: Island) => void) {
    const { island } = this;
    if (island) island.world.onFrame = () => draw(island);
    return () => {
      if (island) island.world.onFrame = null;
    };
  }

  /* ================ hub ================ */

  hub() {
    const { world, stations } = this.scene;
    this.leaveStation();
    this.level.set(null);
    this.question.set(null);
    stations.forEach((s, i) => (s.group.visible = i !== 0)); // the dive board would block the view
    world.sliced = false;
    world.sunAt();
    world.setLighthouse(this.progress.save().lit);
    world.goTo(null, 2);
  }

  paint(i: number) {
    this.scene.world.droneShell.color.set(PAINTS[i].color);
    this.progress.update({ paint: i });
  }

  toggleSound() {
    this.progress.update({ sound: !this.progress.save().sound });
    this.sound.good();
  }

  logbook() {
    const { skills, all } = this.progress.save();
    const rows = Object.entries(skills)
      .map(([name, [right, total]]) => ({ name, right, total }))
      .sort((a, b) => a.right / a.total - b.right / b.total);
    this.card.set({
      title: 'Logbook',
      text: [
        rows.length
          ? 'How often each skill was correct on the first try, without a hint. Lowest first.'
          : 'Nothing here yet. Finish a few questions and each skill will be listed with its score.',
      ],
      skills: rows,
      actions: [
        { label: 'Close', main: true },
        {
          label: all ? 'Lock levels again' : 'Unlock every level',
          run: () => this.progress.update({ all: !all }),
        },
      ],
    });
  }

  /** Close the card and do what its button says. */
  act(action?: CardAction) {
    this.card.set(null);
    action?.run?.();
  }

  /* ================ a level ================ */

  begin(station: number, level: number) {
    const { world, stations } = this.scene;
    const id = this.leaveStation();
    const questions = mission(station, level);
    this.question.set(null);
    this.note.set(SILENT);
    this.level.set({ station, level, questions });
    this.index.set(0);
    this.results.set([]);
    this.streak.set(0);
    this.xp.set(0);

    const place = stations[station];
    stations.forEach((s, i) => (s.group.visible = i === station));
    world.sliced = !!place.sliced;
    if (station) world.sunAt(place.view.at, station === 4 ? 40 : 24);
    this.setUp(questions[0]);
    world.goTo(place.view, 2.6);

    const { text, example } = BRIEFS[station][level];
    setTimeout(() => {
      if (id !== this.run) return;
      this.card.set({
        title: STATIONS[station].levels[level],
        text: [text],
        example,
        actions: [
          { label: 'Start', main: true, run: () => this.ask() },
          { label: 'Back to the island', escape: true, run: () => this.hub() },
        ],
      });
    }, 900);
  }

  leave() {
    if (!this.results().length) return this.hub();
    this.card.set({
      title: 'Leave this level?',
      text: ['You keep the XP, but the level starts again next time.'],
      actions: [
        { label: 'Keep playing', main: true },
        { label: 'Leave', run: () => this.hub() },
      ],
    });
  }

  /** Show the current question. */
  ask() {
    const { questions } = this.level()!;
    const q = questions[this.index()];
    this.tries = this.wrongPlots = this.moves = 0;
    this.hinted = false;
    this.busy.set(false);
    this.done.set(false);
    this.note.set(this.index() ? SILENT : { html: TIPS[this.level()!.station], tone: '' });
    this.equation.set(q.kind === 'balance' ? q.eq : null);
    this.clearMove();
    this.workings.set([]);
    this.filling.set(q.kind === 'expand');
    this.plot.set(0);
    this.filled.set(q.kind === 'expand' ? q.cells.map(() => false) : []);
    this.question.set(q);
    this.setUp(q);
    this.resetValues();
  }

  /** The main button. */
  go() {
    const q = this.question();
    if (!q || !this.canGo()) return;
    if (this.done()) return this.next();
    const tipped = this.tipped();
    if (tipped) return void tipped.finish();
    if (q.kind === 'balance') return this.applyMove(q);
    if (!this.filling()) void this.check(q);
  }

  hint() {
    const q = this.question();
    if (!q || this.locked()) return;
    this.hinted = true;
    let html = q.hint;
    if (q.kind === 'balance') html = nextMove(this.equation()!).why;
    if (q.kind === 'expand' && !this.filling())
      html = `Add up the plots: ${q.cells.map((c) => termTxt(c.t)).join(', ')}.`;
    this.note.set({ html, tone: '' });
  }

  private async check(q: AnswerQuestion) {
    const id = this.run;
    this.typed = '';
    const v = this.values();
    const place = this.answerStation;
    const ok = q.check(v);
    this.busy.set(true);
    this.note.set(SILENT);
    this.tries++;
    if (ok) this.sound.fill();
    await place.play(v, ok, q);
    if (id !== this.run) return;
    if (ok) {
      const clean = this.tries === 1 && !this.wrongPlots;
      return this.finish(!clean ? 'second' : this.hinted ? 'hint' : 'first');
    }
    this.sound.bad();
    const html = q.feedback(v);
    if (this.tries < 2) {
      this.note.set({ html: html + ' You have one more try.', tone: 'bad' });
      this.busy.set(false);
      return;
    }
    this.note.set({ html, tone: 'bad' });
    await this.scene.world.wait(0.8);
    if (id !== this.run) return;
    await place.reveal(q);
    if (id === this.run) this.finish('miss');
  }

  private finish(result: Result, solution = this.question()!.solution) {
    const streak = result === 'miss' ? 0 : this.streak() + 1;
    const gain = {
      first: 100 + 10 * Math.min(5, streak - 1),
      hint: 70,
      second: 50,
      miss: 0,
    }[result];
    this.streak.set(streak);
    this.xp.update((xp) => xp + gain);
    this.results.update((r) => [...r, result]);
    this.progress.record(this.question()!.skill, result === 'first', gain);
    if (result === 'miss')
      this.note.set({ title: 'Here’s how it works', html: solution, tone: '' });
    else {
      this.sound.good();
      const praise = { first: PRAISE[this.index() % 4], hint: 'Correct', second: 'Got it' }[result];
      this.note.set({ title: `${praise}, +${gain} XP`, html: solution, tone: 'good' });
    }
    this.busy.set(false);
    this.done.set(true);
  }

  private next() {
    if (this.lastQuestion()) return this.summary();
    this.index.update((i) => i + 1);
    this.ask();
  }

  private summary() {
    const { station, level, questions } = this.level()!;
    const { progress } = this;
    const results = this.results();
    const solvedCount = results.filter((r) => r !== 'miss').length;
    const firsts = results.filter((r) => r === 'first').length;
    const before = progress.passed(station, level);
    const ok = solvedCount >= PASS;
    progress.finishLevel(station, level, solvedCount, firsts === 6);

    if (!progress.save().lit && STATIONS.every((_, s) => progress.passed(s, 0))) {
      progress.update({ lit: true });
      this.sound.good();
      this.hub();
      this.card.set({
        title: 'The lighthouse is lit',
        text: [
          'All five stations are running. You went from negative numbers to parabolas. Levels 2 and 3 are waiting on every station.',
        ],
        actions: [{ label: 'See the island', main: true }],
      });
      return;
    }

    const text = [
      `${firsts} on the first try. You earned ${this.xp()} XP.` +
        (ok ? '' : ` You need ${PASS} to pass, and the next run has new questions.`),
    ];
    const missed = new Set(questions.filter((_, i) => results[i] === 'miss').map((q) => q.skill));
    if (missed.size) text.push(`Worth another look: ${[...missed].join(', ')}.`);
    const actions: CardAction[] = [
      { label: 'Play again', run: () => this.begin(station, level) },
      { label: 'Back to the island', escape: true, run: () => this.hub() },
    ];
    const onward = ok ? this.after(station, level) : null;
    if (onward)
      actions.unshift({
        label:
          onward.station === station
            ? `Go to level ${onward.level + 1}`
            : `Next station: ${STATIONS[onward.station].name}`,
        run: () => this.begin(onward.station, onward.level),
      });
    actions[0].main = true;
    this.card.set({
      title:
        firsts === 6
          ? 'Perfect run'
          : !ok
            ? 'Not quite there'
            : before
              ? 'Level complete'
              : 'Station level working',
      big: `${solvedCount} of 6`,
      text,
      actions,
    });
  }

  /** Visit every station once before going deeper into one. */
  private after(station: number, level: number) {
    if (level === 0 && station < 4 && !this.progress.passed(station + 1, 0))
      return { station: station + 1, level: 0 };
    return level < 2 ? { station, level: level + 1 } : null;
  }

  /* ================ setting numbers ================ */

  select(key: string) {
    this.selected.set(key);
    this.typed = '';
  }

  /** Move the selection left or right. */
  selectBeside(step: number) {
    const keys = this.fields().map((f) => f.key);
    const at = keys.indexOf(this.selected()) + step;
    this.select(keys[clampTo(at, 0, keys.length - 1)]);
  }

  /** One step up or down. */
  bump(key: string, step: number) {
    const f = this.field(key);
    if (!f || !this.canSet) return;
    this.typed = '';
    const now = this.values()[key];
    if (f.values) {
      const to = f.values[f.values.indexOf(now) + step];
      if (to !== undefined) this.set(f, to);
    } else this.set(f, now + step || (f.nonzero ? step : 0));
  }

  typeDigit(digit: string) {
    const f = this.field(this.selected());
    if (!f || f.values || !this.canSet) return;
    const sign = this.values()[f.key] < 0 ? -1 : 1;
    const fits = (text: string) => sign * +text >= f.min && sign * +text <= f.max;
    this.typed = fits(this.typed + digit) ? this.typed + digit : digit;
    this.set(f, sign * +this.typed);
  }

  flipSign() {
    const f = this.field(this.selected());
    if (!f || f.values || !this.canSet) return;
    this.typed = '';
    this.set(f, -this.values()[f.key] || 0);
  }

  /** How a field's number is written in its slot. */
  slotText(f: Field) {
    const v = this.values()[f.key];
    return f.sign ? signed(v) : num(v);
  }

  /** The player pressed or dragged on the 3D view. */
  touch(clientX: number, clientY: number, dragging: boolean) {
    const q = this.question();
    if (!q || this.locked()) return;
    if (q.kind === 'balance') {
      if (!dragging) this.touchScale(clientX, clientY);
      return;
    }
    if (q.kind === 'expand') {
      if (dragging || !this.filling()) return;
      const n = this.scene.field.hit(clientX, clientY);
      if (n < 0 || this.filled()[n]) return;
      this.selectPlot(n);
      this.sound.tick();
      return;
    }
    const now = this.values();
    const place = this.answerStation;
    const key = !dragging && place.pick?.(clientX, clientY, q);
    if (key) this.select(key);
    const to = place.drag?.(clientX, clientY, q, now, dragging);
    if (!to || Object.keys(to).every((k) => to[k] === now[k])) return;
    this.values.set({ ...now, ...to });
    this.typed = '';
    this.preview();
    this.sound.tick();
  }

  /** Something under the pointer can be pressed or dragged. */
  touchable(clientX: number, clientY: number) {
    const q = this.question();
    if (!q || this.locked()) return false;
    if (q.kind === 'balance') return !!this.scene.balance.hit(clientX, clientY);
    if (q.kind === 'expand') {
      const n = this.filling() ? this.scene.field.hit(clientX, clientY) : -1;
      return n >= 0 && !this.filled()[n];
    }
    const place = this.answerStation;
    if (place.pick) return !!place.pick(clientX, clientY, q);
    return !!place.drag?.(clientX, clientY, q, this.values(), false);
  }

  private get canSet() {
    return !this.locked() && !this.filling();
  }
  private field(key: string) {
    return this.fields().find((f) => f.key === key);
  }
  private set(f: Field, v: number) {
    if (v < f.min || v > f.max) return;
    this.values.update((all) => ({ ...all, [f.key]: v }));
    this.preview();
    this.sound.tick();
  }
  private resetValues() {
    const fields = this.fields();
    this.values.set(Object.fromEntries(fields.map((f) => [f.key, f.start])));
    this.select(fields[0].key);
    if (!this.filling()) this.preview();
  }
  private preview() {
    const q = this.question();
    if (q?.kind === 'balance') {
      const [op, n] = [this.operation(), this.values()['n']];
      const amount = this.isX() ? poly([n, 0]) : num(n);
      const text = op === '+' || op === '−' ? (n < 0 ? `(${amount})` : amount) : br(n);
      this.scene.balance.preview(
        op && n ? plain(`${op} ${text}`) : '',
        this.byHand() ? this.first() : undefined,
      );
    } else if (q) this.answerStation.preview(this.values(), q);
  }

  /* ================ equations ================ */

  setOperation(op: Operation) {
    this.operation.set(op);
    this.typed = '';
    if (op === '×' || op === '÷') this.isX.set(false);
    this.preview();
    this.sound.tick();
  }
  setIsX(isX: boolean) {
    this.isX.set(isX);
    this.preview();
    this.sound.tick();
  }
  private clearMove() {
    this.tipped.set(null);
    this.first.set('L');
    this.operation.set(null);
    this.isX.set(false);
  }

  /** Touching a piece on the scale fills in the move that clears it. The player still confirms. */
  private touchScale(clientX: number, clientY: number) {
    const hit = this.scene.balance.hit(clientX, clientY);
    if (!hit) return;
    this.typed = '';
    const move = moveFor(this.equation()!, hit.on, hit.part);
    if ('say' in move) {
      this.clearMove();
      this.note.set({ html: move.say, tone: '' });
    } else if (!move.expand) {
      this.note.set({ html: move.why, tone: '' });
      this.first.set(hit.on);
      this.operation.set(move.op);
      this.isX.set(!!move.isX);
      this.values.set({ n: move.v });
    }
    this.preview();
    this.sound.tick();
  }

  expandBrackets() {
    if (this.locked()) return;
    this.clearMove();
    void this.moveTo(doMove(this.equation()!, { expand: true, why: '' }), 'expand brackets');
  }

  undo() {
    const last = this.workings().at(-1);
    if (!last || this.locked()) return;
    this.equation.set(last.eq);
    this.workings.update((w) => w.slice(0, -1));
    this.clearMove();
    this.scene.balance.show(last.eq);
  }

  private applyMove(q: BalanceQuestion) {
    const op = this.operation();
    const n = this.values()['n'];
    if (!op) return;
    if (!n) return this.note.set({ html: 'Pick a number other than 0.', tone: 'bad' });
    const eq = applyOp(this.equation()!, op, n, this.isX());
    if (tooMessy(eq)) {
      this.sound.bad();
      const html = 'That is allowed, but it makes the numbers very messy. Try another move.';
      return this.note.set({ html, tone: 'bad' });
    }
    const words = this.moveText('').toLowerCase();
    const both = this.byHand() ? this.moveText(' the other side') : '';
    const first = this.first();
    this.clearMove();
    void this.moveTo(eq, words, q, first, both);
  }

  private async moveTo(
    eq: Equation,
    move: string,
    q = this.question() as BalanceQuestion,
    first: 'L' | 'R' = 'L',
    button = '',
  ) {
    const id = this.run;
    this.typed = ''; // the next digit starts a new number
    const before = this.equation()!;
    const { balance } = this.scene;
    this.note.set(SILENT);
    this.moves++;
    this.busy.set(true);
    this.sound.fill();
    const x = q.ans['x'];
    await balance.tip(before, eq, x, first);
    if (id !== this.run) return;
    if (button) {
      const [l, r] = first === 'L' ? [eq.L, before.R] : [before.L, eq.R];
      const leftHeavy = weigh(l, x) > weigh(r, x);
      await new Promise<void>((finish) => {
        this.tipped.set({
          html: `${sideTxt(l)} ${leftHeavy ? '&gt;' : '&lt;'} ${sideTxt(r)}`,
          button,
          finish,
        });
        this.note.set({
          title: 'The scale tipped',
          html: `You changed only one side, so the ${leftHeavy ? 'left' : 'right'} is heavier now and the sides are not equal. Do the same to the other side.`,
          tone: '',
        });
        this.busy.set(false);
      });
      if (id !== this.run) return;
      this.tipped.set(null);
      this.note.set(SILENT);
      this.busy.set(true);
      this.sound.fill();
    }
    this.workings.update((w) => [...w, { eq: before, html: eqTxt(before), move }]);
    this.equation.set(eq);
    await balance.level(eq);
    if (id !== this.run) return;
    if (!solved(eq)) {
      if (movesLeft(eq) >= movesLeft(before))
        this.note.set({
          html: `Still level, but ${X} is no closer to being alone. Look at what is with ${X}, and do the opposite.`,
          tone: '',
        });
      this.busy.set(false);
      return;
    }
    await balance.win(q.ans['x']);
    if (id !== this.run) return;
    const { moves } = this;
    this.finish(
      this.hinted ? 'hint' : moves <= q.par + 1 ? 'first' : 'second',
      moves > q.par
        ? `Solved in ${moves} moves. It can be done in ${q.par}.`
        : `Solved in ${moves} ${moves === 1 ? 'move' : 'moves'}, the fewest possible.`,
    );
  }

  /** The chosen move in words: "Subtract 3 from both sides", or just "Subtract 3". */
  private moveText(sides: string) {
    const n = this.values()['n'] ?? 1;
    const amount = poly(this.isX() ? [n, 0] : [n]);
    switch (this.operation()) {
      case '+':
        return `Add ${amount}${sides && ' to' + sides}`;
      case '−':
        return `Subtract ${amount}${sides && ' from' + sides}`;
      case '×':
        return `Multiply${sides} by ${amount}`;
      case '÷':
        return `Divide${sides} by ${amount}`;
      case null:
        return '';
    }
  }

  /* ================ expanding ================ */

  /** Put term number n from the tray into the glowing plot. */
  async plant(n: number) {
    const q = this.question() as ExpandQuestion;
    if (this.locked() || !this.filling()) return;
    const id = this.run;
    const { field } = this.scene;
    const at = this.plot();
    const cell = q.cells[at];
    const term = q.tray[n];
    this.busy.set(true);
    if (term.c !== cell.t.c || term.p !== cell.t.p) {
      this.wrongPlots++;
      this.sound.bad();
      this.note.set({ html: q.cellFeedback(cell, term), tone: 'bad' });
      await field.wrongCell(at);
      if (id === this.run) this.busy.set(false);
      return;
    }
    this.sound.fill();
    this.note.set(SILENT);
    this.filled.update((f) => f.map((was, i) => was || i === at));
    await field.fillCell(at, term);
    if (id !== this.run) return;
    const empty = this.filled().indexOf(false);
    if (empty >= 0) this.selectPlot(empty);
    else {
      field.focus(-1);
      this.filling.set(false);
      this.resetValues();
    }
    this.busy.set(false);
  }

  private selectPlot(n: number) {
    this.plot.set(n);
    this.scene.field.focus(n);
  }

  /* ================ the island ================ */

  private get scene() {
    if (!this.island) throw new Error('The island is not ready yet');
    return this.island;
  }
  /** The station for the current level. Only the balance is not one of these. */
  private get answerStation() {
    return this.scene.stations[this.level()!.station] as AnswerStation;
  }
  private setUp(q: Question) {
    const { balance } = this.scene;
    if (q.kind === 'balance') balance.setup(q);
    else this.answerStation.setup(q);
  }
  /** Stop whatever is moving and tidy the station the player was at. */
  private leaveStation() {
    const { world, stations } = this.scene;
    world.stopTweens();
    const at = this.level();
    if (at) stations[at.station].clear();
    return ++this.run;
  }
}
