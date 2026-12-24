import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  untracked,
  viewChild,
} from '@angular/core';
import { Game } from '../game/game';
import { STATIONS } from '../game/levels';
import { AnswerSlots } from './answer-slots';
import { BalanceControls } from './balance-controls';
import { CoversView } from './covers-view';
import { PlotTray } from './plot-tray';

/** The side panel during a level: question, controls, feedback. */
@Component({
  selector: 'app-panel',
  imports: [AnswerSlots, BalanceControls, CoversView, PlotTray],
  templateUrl: './panel.html',
  styleUrl: './panel.css',
  host: { '(document:keydown)': 'key($event)' },
})
export class Panel {
  protected readonly game = inject(Game);
  protected readonly stationName = computed(() => STATIONS[this.game.level()!.station].name);
  /** Ring Flight usually asks in words; everything else is displayed maths. */
  protected readonly inWords = computed(() => {
    const q = this.game.question();
    return q?.kind === 'flight' && !q.beacon;
  });
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly noteBox = viewChild<ElementRef<HTMLElement>>('note');
  private readonly goButton = viewChild<ElementRef<HTMLButtonElement>>('go');

  constructor() {
    // On a small screen a new message can be below the fold.
    afterRenderEffect(() => {
      if (this.game.note().html)
        untracked(this.noteBox)?.nativeElement.scrollIntoView({ block: 'nearest' });
    });
    // When a question ends, bring the explanation and the Next button into reach.
    afterRenderEffect(() => {
      if (!this.game.done()) return;
      untracked(this.goButton)?.nativeElement.focus({ preventScroll: true });
      const panel = untracked(this.panel).nativeElement;
      panel.scrollTop = panel.scrollHeight;
    });
  }

  protected pip(i: number) {
    const result = this.game.results()[i];
    if (!result) return i === this.game.index() ? 'now' : '';
    return result === 'first' || result === 'miss' ? result : 'ok';
  }

  protected key(e: KeyboardEvent) {
    const { game } = this;
    if (!game.question() || game.card() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter') {
      // Let Enter press whichever button has focus, except the number slots.
      const button = e.target instanceof Element ? e.target.closest('button') : null;
      if (button && !button.closest('app-number-slot')) return;
      e.preventDefault();
      if (!e.repeat) game.go();
      return;
    }
    if (game.locked() || game.filling()) return;
    switch (e.key) {
      case 'ArrowUp':
      case 'ArrowDown':
        e.preventDefault();
        return game.bump(game.selected(), e.key === 'ArrowUp' ? 1 : -1);
      case 'ArrowLeft':
        return game.selectBeside(-1);
      case 'ArrowRight':
        return game.selectBeside(1);
      case '-':
        // on the balance, minus is a move, unless a sign is needed for × or ÷
        if (game.question()?.kind === 'balance' && !['×', '÷'].includes(game.operation() ?? ''))
          return game.setOperation('−');
        return game.flipSign();
    }
    if (game.question()?.kind === 'balance') {
      const op = ({ '+': '+', '*': '×', '/': '÷' } as const)[e.key];
      if (op) {
        e.preventDefault();
        return game.setOperation(op);
      }
    }
    if (/^\d$/.test(e.key)) game.typeDigit(e.key);
  }
}
