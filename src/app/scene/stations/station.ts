import * as T from 'three';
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
  drag?(clientX: number, clientY: number, q: Q): Values | null;
}

export interface BalanceStation extends Station<BalanceQuestion> {
  /** Show the equation after a move, with a wobble. */
  move(eq: Equation): Promise<void>;
  win(): Promise<void>;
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
