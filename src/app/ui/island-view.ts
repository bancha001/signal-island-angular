import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Game } from '../game/game';
import type { Island } from '../scene/island';
import { ViewCover } from './view-cover';

declare const ngDevMode: unknown;

/** Labels in the 3D world are drawn with these, so they must be ready first. */
const FONTS = [
  '700 40px "Barlow Condensed"',
  '500 40px "STIX Two Text"',
  'italic 500 40px "STIX Two Text"',
  '400 16px Barlow',
];

/** The full-screen 3D view, and the loading screen in front of it. */
@Component({
  selector: 'app-island-view',
  template: `
    <canvas
      #view
      aria-label="3D view of the island"
      (pointerdown)="press($event)"
      (pointermove)="drag($event)"
    ></canvas>
    @if (!game.ready()) {
      <div class="loading" animate.leave="fade">
        <h1>Signal Island</h1>
        <p>{{ message() }}</p>
      </div>
    }
  `,
  styles: `
    canvas {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
      touch-action: none;
    }
    .loading {
      position: fixed;
      inset: 0;
      display: grid;
      place-content: center;
      text-align: center;
      background: var(--deep);
      z-index: 9;
    }
    .fade {
      opacity: 0;
      transition: opacity 0.8s;
      @starting-style {
        opacity: 1;
      }
    }
  `,
  host: { '(window:pointerup)': 'dragging = false', '(window:pointercancel)': 'dragging = false' },
})
export class IslandView {
  protected readonly game = inject(Game);
  protected readonly message = signal('Building the island…');
  protected dragging = false;
  private readonly cover = inject(ViewCover);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('view');

  constructor() {
    let island: Island | null = null;
    let gone = false;
    inject(DestroyRef).onDestroy(() => {
      gone = true;
      this.game.detach();
      island?.world.dispose();
    });
    afterNextRender(async () => {
      try {
        const [{ createIsland }] = await Promise.all([
          import('../scene/island'),
          Promise.allSettled(FONTS.map((f) => document.fonts.load(f))),
        ]);
        if (gone) return;
        island = createIsland(this.canvas().nativeElement);
      } catch (e) {
        console.error(e);
        this.message.set(
          'This game needs 3D graphics (WebGL). Try Chrome, Edge or Safari with hardware acceleration switched on.',
        );
        return;
      }
      const { world } = island;
      world.updaters.push(() => (world.inset = this.cover.inset));
      this.game.attach(island);
      world.run();
      if (typeof ngDevMode !== 'undefined' && ngDevMode) {
        const { autoplay } = await import('../dev/autoplay');
        Object.assign(window, { autoplay: autoplay(this.game, island) });
      }
    });
  }

  protected press(e: PointerEvent) {
    this.dragging = true;
    this.game.touch(e.clientX, e.clientY, false);
  }
  protected drag(e: PointerEvent) {
    if (this.dragging) this.game.touch(e.clientX, e.clientY, true);
    else if (e.pointerType === 'mouse')
      this.canvas().nativeElement.style.cursor = this.game.touchable(e.clientX, e.clientY)
        ? 'pointer'
        : '';
  }
}
