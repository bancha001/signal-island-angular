import * as T from 'three';
import type { Part } from '../../maths/equation';
import {
  AnswerQuestion,
  BalanceQuestion,
  Equation,
  ExpandQuestion,
  Question,
  Term,
  Values,
} from '../../maths/types';
import type { View, World } from '../world';

/** One place on the island. */
export interface Station<Q extends Question = Question> {
  group: T.Group;
  view: View;
  /** True when the sea should be cut open to see underwater. */
  sliced?: boolean;
  setup(q: Q): void;
  clear(): void;
}

/** A station where the player sets numbers and checks them. The game waits for its animations. */
export interface AnswerStation<Q extends AnswerQuestion = AnswerQuestion> extends Station<Q> {
  /** Follow the numbers as the player changes them. */
  preview(v: Values, q: Q): void;
  play(v: Values, ok: boolean, q: Q): Promise<void>;
  /** Show the right answer after two misses. */
  reveal(q: Q): Promise<void>;
  /** The numbers for a point on screen, when the player can drag in the 3D view. */
  drag?(
    clientX: number,
    clientY: number,
    q: Q,
    now: Values,
    /** False on the first touch, true while the pointer moves. */
    moving: boolean,
  ): Values | null;
  /** The key of the number at a point on screen, where numbers can be picked in the 3D view. */
  pick?(clientX: number, clientY: number, q: Q): string | null;
}

export interface BalanceStation extends Station<BalanceQuestion> {
  show(eq: Equation): void;
  /** Hang the chosen move over both pans or only one, or clear it with ''. */
  preview(move: string, only?: 'L' | 'R'): void;
  /** Change one side only and let the scale tip. x sets how far. */
  tip(from: Equation, to: Equation, x: number, first: 'L' | 'R'): Promise<void>;
  /** Change the other side to match, and settle level. */
  level(to: Equation): Promise<void>;
  /** Open the last crate and show the number inside. */
  win(x: number): Promise<void>;
  /** What is at a point on screen. */
  hit(clientX: number, clientY: number): { on: 'L' | 'R'; part: Part } | null;
}

export interface FieldStation extends AnswerStation<ExpandQuestion> {
  /** Outline a plot, or none with -1. */
  focus(n: number): void;
  fillCell(n: number, t: Term): Promise<void>;
  wrongCell(n: number): Promise<void>;
  /** Which plot is at a point on screen, or -1. */
  hit(clientX: number, clientY: number): number;
}

export function makeGroup(world: World, x: number, y: number, z: number, ry = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  world.scene.add(g);
  return g;
}
/** Turn to face a direction. */
export const yaw = (d: T.Vector3) => Math.atan2(d.x, d.z);
