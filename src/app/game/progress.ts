import { Injectable, computed, signal } from '@angular/core';
import { PASS, RANKS, STATIONS } from './levels';

export interface Save {
  xp: number;
  /** Most questions solved, by station then level. */
  best: number[][];
  /** 1 where all six were right first time. */
  perfect: number[][];
  /** First-try correct and total, by skill. */
  skills: Record<string, [right: number, total: number]>;
  /** Every level unlocked from the Logbook. */
  all: boolean;
  sound: boolean;
  paint: number;
  /** The lighthouse is lit. */
  lit: boolean;
}

const KEY = 'signal-island-v1';
const blank = () => STATIONS.map(() => [0, 0, 0]);

/** What the player has done so far, kept in this browser. */
@Injectable({ providedIn: 'root' })
export class Progress {
  private readonly state = signal<Save>(this.load());
  readonly save = this.state.asReadonly();
  readonly rank = computed(() => RANKS.filter((r) => this.save().xp >= r.xp).length - 1);
  /** The level to play next, or null when everything is passed. */
  readonly next = computed(() => {
    for (let level = 0; level < 3; level++)
      for (let station = 0; station < STATIONS.length; station++)
        if (this.open(station, level) && !this.passed(station, level)) return { station, level };
    return null;
  });

  passed(station: number, level: number) {
    return this.save().best[station][level] >= PASS;
  }

  /** Level 1 of the next station opens after level 1 here; levels 2 and 3 open in order. */
  open(station: number, level: number) {
    if (this.save().all) return true;
    return level ? this.passed(station, level - 1) : !station || this.passed(station - 1, 0);
  }

  update(change: Partial<Save>) {
    this.state.update((s) => ({ ...s, ...change }));
    this.store();
  }

  /** Count one finished question. */
  record(skill: string, firstTry: boolean, xp: number) {
    const { skills, xp: before } = this.save();
    const [right, total] = skills[skill] ?? [0, 0];
    this.update({
      xp: before + xp,
      skills: { ...skills, [skill]: [right + (firstTry ? 1 : 0), total + 1] },
    });
  }

  finishLevel(station: number, level: number, solved: number, perfect: boolean) {
    const put = (grid: number[][], value: number) =>
      grid.map((row, s) =>
        row.map((old, l) => (s === station && l === level ? Math.max(old, value) : old)),
      );
    const { best, perfect: gold } = this.save();
    this.update({ best: put(best, solved), perfect: put(gold, perfect ? 1 : 0) });
  }

  private load(): Save {
    const fresh: Save = {
      xp: 0,
      best: blank(),
      perfect: blank(),
      skills: {},
      all: false,
      sound: true,
      paint: 0,
      lit: false,
    };
    try {
      return { ...fresh, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    } catch {
      return fresh;
    }
  }

  private store() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.save()));
    } catch {
      // Private windows can refuse storage. The game still works, it just forgets.
    }
  }
}
