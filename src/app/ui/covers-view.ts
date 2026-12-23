import { DestroyRef, Directive, ElementRef, inject, input, effect } from '@angular/core';
import { ViewCover } from './view-cover';

/** Marks a panel docked over the 3D view, so the camera can keep the action beside it. */
@Directive({ selector: '[appCoversView]' })
export class CoversView {
  /** Which side it docks to on a wide screen. On a small one it is always at the bottom. */
  readonly side = input.required<'left' | 'right'>({ alias: 'appCoversView' });

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const cover = inject(ViewCover);
    const measure = () => cover.set(element, this.side());
    const watcher = new ResizeObserver(measure);
    watcher.observe(element);
    addEventListener('resize', measure);
    effect(measure);
    inject(DestroyRef).onDestroy(() => {
      watcher.disconnect();
      removeEventListener('resize', measure);
      cover.clear(element);
    });
  }
}
