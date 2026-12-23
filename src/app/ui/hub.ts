import { Component, computed, inject } from '@angular/core';
import { Game } from '../game/game';
import { PAINTS, RANKS, STATIONS } from '../game/levels';
import { Progress } from '../game/progress';
import { CoversView } from './covers-view';

/** The home panel: stations, rank, drone paint, logbook. */
@Component({
  selector: 'app-hub',
  imports: [CoversView],
  templateUrl: './hub.html',
  styleUrl: './hub.css',
})
export class Hub {
  protected readonly game = inject(Game);
  protected readonly progress = inject(Progress);
  protected readonly stations = STATIONS;
  protected readonly paints = PAINTS;
  protected readonly ranks = RANKS;

  protected readonly rank = computed(() => {
    const at = this.progress.rank();
    const { xp } = this.progress.save();
    const now = RANKS[at];
    const up = RANKS.at(at + 1);
    return {
      name: now.name,
      text: `${xp} XP` + (up ? `, ${up.xp - xp} to ${up.name}` : ''),
      percent: up ? ((xp - now.xp) / (up.xp - now.xp)) * 100 : 100,
    };
  });

  protected look(s: number, l: number) {
    if (this.progress.save().perfect[s][l]) return 'perfect';
    if (this.progress.passed(s, l)) return 'done';
    const next = this.progress.next();
    return next?.station === s && next.level === l ? 'next' : '';
  }
}
