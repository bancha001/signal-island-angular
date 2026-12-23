import { Component, ElementRef, afterRenderEffect, inject, viewChild } from '@angular/core';
import { Game } from '../game/game';

/** Briefs, results and the logbook, in the browser's own dialog. */
@Component({
  selector: 'app-message-card',
  templateUrl: './message-card.html',
  styleUrl: './message-card.css',
})
export class MessageCard {
  protected readonly game = inject(Game);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterRenderEffect(() => {
      const dialog = this.dialog().nativeElement;
      if (!this.game.card()) return dialog.close();
      if (!dialog.open) dialog.showModal();
      dialog.querySelector<HTMLElement>('.main')?.focus();
    });
  }

  protected escape(e: Event) {
    e.preventDefault();
    this.game.act(this.game.card()?.actions.find((a) => a.escape));
  }

  /** The browser can close a dialog by itself. Keep the game in step. */
  protected closed() {
    if (this.game.card() && !this.dialog().nativeElement.open) this.game.act();
  }
}
