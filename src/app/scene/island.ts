import { v3 } from './build';
import { makeBalance } from './stations/balance';
import { makeDive } from './stations/dive';
import { makeField } from './stations/field';
import { makeFlight } from './stations/flight';
import { makeVault } from './stations/vault';
import { World } from './world';

/** Everything 3D. Loaded on its own, so the page appears before three.js arrives. */
export function createIsland(canvas: HTMLCanvasElement) {
  const world = new World(canvas);
  const balance = makeBalance(world);
  const field = makeField(world);
  const stations = [makeDive(world), balance, field, makeVault(world), makeFlight(world)] as const;
  /** Where each station's name floats on the hub view. */
  const pins = [v3(0, 1, 74), v3(-31, 14, 14), v3(29, 6, 17), v3(0, 17, 10), v3(112, 32, -6)];
  return { world, stations, balance, field, pins };
}
export type Island = ReturnType<typeof createIsland>;
