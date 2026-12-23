import { Component, computed, inject, input } from '@angular/core';
import { Game } from '../game/game';
import { NumberSlot } from './number-slot';

/** Displayed maths with number slots in it, such as (x {p})(x {q}). */
@Component({
  selector: 'app-answer-slots',
  imports: [NumberSlot],
  template: `
    @for (part of parts(); track $index) {
      @if (part.field; as field) {
        <app-number-slot
          [text]="game.slotText(field)"
          [selected]="game.selected() === field.key"
          [disabled]="game.locked()"
          [wide]="wide()"
          (chosen)="game.select(field.key)"
          (step)="game.bump(field.key, $event)"
        />
      } @else {
        <span [innerHTML]="part.html"></span>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      font: 500 30px/1.2 var(--math);
    }
    @media (max-width: 860px) {
      :host {
        font-size: 25px;
      }
    }
  `,
})
export class AnswerSlots {
  protected readonly game = inject(Game);
  readonly template = input.required<string>();
  readonly wide = input(false);

  /** Splitting on {key} leaves text at even places and keys at odd ones. */
  protected readonly parts = computed(() => {
    const fields = this.game.fields();
    return this.template()
      .split(/\{(\w+)\}/)
      .map((piece, i) =>
        i % 2
          ? { field: fields.find((f) => f.key === piece), html: '' }
          : { field: undefined, html: piece },
      )
      .filter((part) => part.field || part.html);
  });
}
