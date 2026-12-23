import { Component, inject } from '@angular/core';
import { Game } from './game/game';
import { Hub } from './ui/hub';
import { IslandView } from './ui/island-view';
import { MessageCard } from './ui/message-card';
import { Panel } from './ui/panel';
import { StationPins } from './ui/station-pins';

@Component({
  selector: 'app-root',
  imports: [Hub, IslandView, MessageCard, Panel, StationPins],
  template: `
    <app-island-view />
    @if (game.ready()) {
      @if (game.level()) {
        <app-panel />
      } @else {
        <app-station-pins />
        <app-hub />
      }
    }
    <app-message-card />
  `,
})
export class App {
  protected readonly game = inject(Game);
}
