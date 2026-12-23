import { Component, DestroyRef, effect, inject, input, output } from '@angular/core';

/** One number the player can change: arrows, press and hold, or select it and type. */
@Component({
  selector: 'app-number-slot',
  template: `
    <button
      [disabled]="disabled()"
      aria-label="Increase"
      (pointerdown)="press(1)"
      (click)="click($event, 1)"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 11l6 -6 6 6" /></svg>
    </button>
    <button class="value" [disabled]="disabled()" (click)="chosen.emit()">{{ text() }}</button>
    <button
      [disabled]="disabled()"
      aria-label="Decrease"
      (pointerdown)="press(-1)"
      (click)="click($event, -1)"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5l6 6 6 -6" /></svg>
    </button>
  `,
  styles: `
    :host {
      display: inline-grid;
      vertical-align: middle;
      margin: 3px 4px;
      border-radius: 8px;
      background: var(--deep2);
      border: 2px solid var(--line);
      overflow: hidden;
    }
    :host(.on) {
      border-color: var(--hot);
    }
    :host(:focus-within) {
      outline: 3px solid var(--gold);
      outline-offset: 2px;
    }
    :host(.wide) {
      grid-template-columns: 62px 104px 62px;
    }
    :host(.wide) button:first-child {
      order: 1;
    }
    :host(.wide) button:last-child {
      order: -1;
    }
    button {
      border: 0;
      border-radius: 0;
      background: transparent;
      padding: 0 10px;
      min-width: 62px;
    }
    .value {
      font: 500 28px/1 var(--math);
      background: #041f27;
      font-variant-numeric: tabular-nums;
    }
    .value:disabled {
      opacity: 1;
    }
    svg {
      width: 16px;
      height: 16px;
      fill: none;
      stroke: currentColor;
      stroke-width: 3;
      pointer-events: none;
    }
  `,
  host: {
    '[class.on]': 'selected()',
    '[class.wide]': 'wide()',
    '(window:pointerup)': 'stop()',
    '(window:pointercancel)': 'stop()',
    '(window:blur)': 'stop()',
  },
})
export class NumberSlot {
  readonly text = input.required<string>();
  readonly selected = input(false);
  readonly disabled = input(false);
  /** Arrows beside the number instead of above and below. */
  readonly wide = input(false);
  readonly step = output<1 | -1>();
  readonly chosen = output();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => this.disabled() && this.stop());
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected press(step: 1 | -1) {
    this.chosen.emit();
    this.step.emit(step);
    this.stop();
    const again = () => {
      this.step.emit(step);
      this.timer = setTimeout(again, 80);
    };
    this.timer = setTimeout(again, 460);
  }

  /** Pointer presses were handled on the way down. This is for keyboards and screen readers. */
  protected click(e: MouseEvent, step: 1 | -1) {
    if (e.detail !== 0) return;
    this.chosen.emit();
    this.step.emit(step);
  }

  protected stop() {
    clearTimeout(this.timer);
  }
}
