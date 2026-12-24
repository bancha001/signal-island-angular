/** The numbers a player has set, by field key. */
export type Values = Record<string, number>;

export interface Field {
  key: string;
  start: number;
  min: number;
  max: number;
  /** When set, the field steps through these instead of every whole number. */
  values?: readonly number[];
  /** Show + or − in front of the number. */
  sign?: boolean;
  nonzero?: boolean;
}

interface QuestionBase {
  skill: string;
  prompt: string;
  hint: string;
  solution: string;
  ans: Values;
}

/** A question answered by setting numbers in the slots of `template`. */
interface SlotQuestion extends QuestionBase {
  fields: Field[];
  /** Displayed maths, with {key} where each field goes. */
  template: string;
  check(v: Values): boolean;
  feedback(v: Values): string;
}

export interface DiveQuestion extends SlotQuestion {
  kind: 'dive';
  /** Positions Pip passes through, ending at the answer. */
  path: number[];
}

/** A reduced fraction [top, bottom]. */
export type Fraction = readonly [number, number];
/** k(x·X + c). k is 1 unless there is a bracket. */
export interface Side {
  k: number;
  x: Fraction;
  c: Fraction;
}
export interface Equation {
  L: Side;
  R: Side;
}
export type Operation = '+' | '−' | '×' | '÷';

export interface BalanceQuestion extends QuestionBase {
  kind: 'balance';
  eq: Equation;
  /** Fewest sensible moves. */
  par: number;
}

/** A coefficient c and a power p of x. */
export interface Term {
  c: number;
  p: number;
}
export interface Plot {
  i: number;
  j: number;
  t: Term;
}
export interface FieldLayout {
  rows: Term[];
  cols: Term[];
}
export interface ExpandQuestion extends SlotQuestion, FieldLayout {
  kind: 'expand';
  cells: Plot[];
  tray: Term[];
  cellFeedback(cell: Plot, t: Term): string;
}

export interface FactorQuestion extends SlotQuestion {
  kind: 'factor';
}

export interface FlightQuestion extends SlotQuestion {
  kind: 'flight';
  /** Points the path must pass through. The first is the turning point. */
  rings: [number, number][];
  fn(v: Values): (x: number) => number;
  /** Draw the curve while the player changes the numbers. */
  live?: boolean;
  /** The player marks the turning point instead of setting the path. */
  beacon?: boolean;
  sub?: string;
}

export type AnswerQuestion = DiveQuestion | ExpandQuestion | FactorQuestion | FlightQuestion;
export type Question = AnswerQuestion | BalanceQuestion;
