import { Component, DestroyRef, ElementRef, inject, viewChildren } from '@angular/core';
import { Game } from '../game/game';
import { STATIONS } from '../game/levels';
import { Progress } from '../game/progress';

/** Station names floating over the island. They follow the camera, so they move outside Angular's rendering. */
@Component({
  selector: 'app-station-pins',
  template: `
    @for (station of stations; track station.name; let s = $index) {
      <button
        #pin
        [class.next]="progress.next()?.station === s"
        [disabled]="!progress.open(s, 0)"
        (click)="game.begin(s, levelFor(s))"
      >
        {{ station.name }}
      </button>
    }
  `,
  styles: `
    button {
      position: fixed;
      transform: translate(-50%, -100%);
      visibility: hidden;
      background: var(--deep);
      border-color: var(--deep);
      white-space: nowrap;
      font-size: 15px;
    }
    button::after {
      content: '';
      position: absolute;
      left: 50%;
      top: 100%;
      height: 22px;
      border-left: 2px solid var(--deep);
    }
    .next {
      background: var(--orange);
      border-color: var(--orange);
    }
    .next::after {
      border-color: var(--orange);
    }
    @media (max-width: 860px) {
      :host {
        display: none;
      }
    }
  `,
})
export class StationPins {
  protected readonly game = inject(Game);
  protected readonly progress = inject(Progress);
  protected readonly stations = STATIONS;
  private readonly pins = viewChildren<ElementRef<HTMLElement>>('pin');

  constructor() {
    const stop = this.game.eachFrame(({ world, pins }) =>
      this.pins().forEach(({ nativeElement: { style } }, i) => {
        const p = world.project(pins[i]);
        const seen = p.front && p.x > world.inset.left + 60 && p.x < innerWidth - 60 && p.y > 50;
        style.visibility = seen ? 'visible' : 'hidden';
        style.left = p.x + 'px';
        style.top = p.y - 22 + 'px';
      }),
    );
    inject(DestroyRef).onDestroy(stop);
  }

  /** The first level here that is open and not passed yet. */
  protected levelFor(s: number) {
    const level = [0, 1, 2].findIndex(
      (l) => this.progress.open(s, l) && !this.progress.passed(s, l),
    );
    return Math.max(0, level);
  }
}
