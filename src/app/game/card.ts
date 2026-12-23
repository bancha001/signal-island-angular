import { Example } from './levels';

export interface CardAction {
  label: string;
  main?: boolean;
  /** Pressing Escape does this one. Without it, Escape just closes the card. */
  escape?: boolean;
  run?: () => void;
}

/** A message in the middle of the screen: a brief, a result, the logbook. Text may hold displayed maths. */
export interface Card {
  title: string;
  big?: string;
  text: string[];
  example?: Example;
  skills?: { name: string; right: number; total: number }[];
  actions: CardAction[];
}
