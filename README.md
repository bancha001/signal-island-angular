# Signal Island

A 3D maths game for a student who has just finished Year 9: negative numbers, solving equations, expanding, factorising and parabolas. Built with Angular 22 and three.js.

## Play it on this computer

Angular 22 needs Node 22.22.3 or later in the 22 line, or 24.15 or later. `.nvmrc` picks a suitable one if you use nvm.

```bash
nvm use
npm install
npm start
```

Then open http://localhost:4200. Progress is saved in the browser.

## Other commands

| Command            | What it does                                                       |
| ------------------ | ------------------------------------------------------------------ |
| `npm test`         | Checks 45,000 generated questions and the scoring and unlock rules |
| `npm run build`    | Makes the version to put on a website, in `dist/`                  |
| `await autoplay()` | In the browser console, while developing: plays all 15 levels      |

`autoplay(1)` makes one mistake on every question first, and `autoplay(2)` fails every question.

## Where things are

| Folder           | What is in it                                                              |
| ---------------- | -------------------------------------------------------------------------- |
| `src/app/maths/` | Question makers and the equation engine. No Angular or 3D code.            |
| `src/app/game/`  | Game flow, scoring, saved progress, sound, and the level names and briefs. |
| `src/app/ui/`    | Angular components: hub, side panel, number slots, message card.           |
| `src/app/scene/` | The three.js island and its five stations. Loaded after the page appears.  |

To change what a level asks, edit `PLAN` in `src/app/maths/missions.ts`. To change what the player reads before a level, edit `BRIEFS` in `src/app/game/levels.ts`. The tip shown with the first question of a level is in `TIPS`, in the same file.

The fonts in `src/fonts/` are under the SIL Open Font License, included beside them.
