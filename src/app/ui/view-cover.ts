import { Injectable } from '@angular/core';
import type { Inset } from '../scene/world';

const NONE: Inset = { left: 0, right: 0, top: 0, bottom: 0 };

/** How much of the 3D view is hidden behind a panel right now, in px. */
@Injectable({ providedIn: 'root' })
export class ViewCover {
  inset = NONE;
  private owner: HTMLElement | null = null;

  set(element: HTMLElement, side: 'left' | 'right') {
    const { width, height } = element.getBoundingClientRect();
    this.owner = element;
    this.inset = matchMedia('(max-width: 860px)').matches
      ? { ...NONE, bottom: height }
      : { ...NONE, [side]: width };
  }

  clear(element: HTMLElement) {
    if (this.owner !== element) return; // another panel has already taken over
    this.owner = null;
    this.inset = NONE;
  }
}
