import { Component, inject, input } from '@angular/core';
import { Game } from '../game/game';
import { termTxt } from '../maths/questions/expanding';
import { Term } from '../maths/types';

/** The products to choose from when filling a plot. */
@Component({
  selector: 'app-plot-tray',
  template: `
    @for (term of terms(); track $index) {
      <button
        [disabled]="game.locked()"
        [innerHTML]="termTxt(term)"
        (click)="game.plant($index)"
      ></button>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }
    button {
      font: 500 25px/1 var(--math);
      min-height: 54px;
    }
  `,
})
export class PlotTray {
  protected readonly game = inject(Game);
  protected readonly termTxt = termTxt;
  readonly terms = input.required<Term[]>();
}
