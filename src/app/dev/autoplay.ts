import { Game } from '../game/game';
import { nextMove } from '../maths/equation';
import { Term } from '../maths/types';
import type { Island } from '../scene/island';

/**
 * Development only. Plays levels through the real buttons and reports what happened.
 * In the browser console: await autoplay()
 * mistakes = 1 gets every question wrong once first, 2 fails every question.
 * only = [station, level] plays a single level.
 */
export const autoplay =
  (game: Game, { world }: Island) =>
  async (mistakes = 0, only?: [number, number]) => {
    const log: string[] = [];
    const paint = () => new Promise((done) => setTimeout(done, 0));
    const button = (label: string | RegExp, within = 'body') =>
      [...document.querySelectorAll<HTMLButtonElement>(`${within} button`)].find((b) =>
        typeof label === 'string' ? b.textContent!.trim() === label : label.test(b.textContent!),
      );
    const press = async (b: HTMLButtonElement | null | undefined, what: string) => {
      if (!b || b.disabled) log.push(`cannot press ${what}`);
      b?.click();
      await paint();
    };
    /** Run the animation clock fast until the game is ready for input. */
    const settle = async () => {
      for (let i = 0; i < 400 && game.busy(); i++) {
        world.step(0.1);
        await paint();
      }
      if (game.busy()) log.push('stuck: ' + game.prompt());
      await paint();
    };
    const go = async () => {
      await press(document.querySelector<HTMLButtonElement>('app-panel .go'), 'the main button');
      await settle();
    };
    const onError = (e: ErrorEvent | PromiseRejectionEvent) =>
      log.push('error: ' + ('reason' in e ? e.reason : e.message));
    addEventListener('error', onError);
    addEventListener('unhandledrejection', onError);

    const solve = async () => {
      const q = game.question()!;
      if (q.kind === 'balance') {
        for (let k = 0; k < 12 && !game.done(); k++) {
          const m = nextMove(game.equation()!);
          if (m.expand) await press(button('Expand brackets'), 'Expand brackets');
          else {
            const name = { '+': 'Add', '−': 'Subtract', '×': 'Multiply', '÷': 'Divide' }[m.op];
            await press(document.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`), name);
            const unit = m.isX ? 'Lots of x' : 'Plain number';
            await press(document.querySelector<HTMLButtonElement>(`[aria-label="${unit}"]`), unit);
            game.values.set({ n: m.v });
            await paint();
            await go();
            if (game.tipped()) await go();
          }
          await settle();
        }
        return;
      }
      if (q.kind === 'expand')
        while (game.filling()) {
          const { t } = q.cells[game.plot()];
          const same = (o: Term) => o.c === t.c && o.p === t.p;
          const tray = document.querySelectorAll<HTMLButtonElement>('app-plot-tray button');
          if (mistakes) {
            await press(tray[q.tray.findIndex((o) => !same(o))], 'a wrong term');
            await settle();
          }
          const before = game.filled().filter(Boolean).length;
          await press(tray[q.tray.findIndex(same)], 'the right term');
          await settle();
          if (game.filling() && game.filled().filter(Boolean).length === before) return;
        }
      for (let k = 0; k < mistakes && !game.done(); k++) await go();
      if (game.done()) return;
      game.values.set({ ...q.ans });
      await paint();
      await go();
    };

    for (let s = 0; s < 5; s++)
      for (let l = 0; l < 3; l++) {
        if (only && (only[0] !== s || only[1] !== l)) continue;
        game.begin(s, l);
        await new Promise((done) => setTimeout(done, 1000));
        await press(button('Start', 'dialog'), 'Start');
        for (let n = 0; n < 6; n++) {
          await solve();
          const panel = document.querySelector('app-panel')!.textContent!;
          if (/undefined|NaN|\[object/.test(panel)) log.push('bad text: ' + panel);
          if (!game.done()) log.push('not finished: ' + game.prompt());
          if (n < 5) await go();
        }
        const results = game.results().join();
        await go();
        const card = document.querySelector('dialog')!.innerText.replace(/\s+/g, ' ');
        log.push(`${s + 1}.${l + 1} ${results} | ${card.slice(0, 90)}`);
        game.act();
      }
    game.hub();
    removeEventListener('error', onError);
    removeEventListener('unhandledrejection', onError);
    return log.join('\n');
  };
