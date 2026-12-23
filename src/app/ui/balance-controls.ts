import { Component, computed, inject } from '@angular/core';
import { Game } from '../game/game';
import { Operation } from '../maths/types';
import { NumberSlot } from './number-slot';

/** Pick an operation and an amount to do to both sides. */
@Component({
  selector: 'app-balance-controls',
  imports: [NumberSlot],
  templateUrl: './balance-controls.html',
  styles: `
    :host {
      display: grid;
      gap: 12px;
    }
    .choice {
      display: flex;
    }
    .choice button {
      flex: 1;
      border-radius: 0;
      margin-left: -1px;
      font-size: 22px;
    }
    .choice button:first-child {
      border-radius: 8px 0 0 8px;
      margin: 0;
    }
    .choice button:last-child {
      border-radius: 0 8px 8px 0;
    }
    .choice [aria-pressed='true'] {
      background: var(--foam);
      color: var(--deep);
    }
    .unit {
      flex: 1;
    }
    .unit.away {
      visibility: hidden;
    }
  `,
})
export class BalanceControls {
  protected readonly game = inject(Game);
  protected readonly operations: { op: Operation; name: string }[] = [
    { op: '+', name: 'Add' },
    { op: '−', name: 'Subtract' },
    { op: '×', name: 'Multiply by' },
    { op: '÷', name: 'Divide by' },
  ];
  protected readonly amount = computed(() => this.game.slotText(this.game.fields()[0]));
  protected readonly plainOnly = computed(() => ['×', '÷'].includes(this.game.operation()));
}
