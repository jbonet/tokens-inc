<img src="assets/icon.svg" width="64" height="64" alt="">

# Tokens, Inc.

An incremental game about generating tokens (hence the Inc.). You type the first
one by hand. Then you deploy models, sign providers whose names our lawyers have
not seen, buy servers to fit it all in, pivot, and eventually declare AGI.

**[Play it in your browser](https://jbonet.github.io/tokens-inc/)**

## Run it

```sh
npm install
npm run dev        # play at the printed address
npm test           # rules, saves, architecture boundaries
npm run build      # type-check and build static files into dist/
npm run sim        # a bot plays the whole game and prints the pacing
```

## How it is built

```
src/core/      The game. Pure TypeScript: no DOM, clock or storage.
  content/     Models, providers, servers, upgrades, events, story. Data only.
  balance.ts   Every other tuning number.
  engine.ts    GameEngine: advance, dispatch, view, save, load.
src/host/      Browser glue: real time, localStorage, tabs, offline progress.
  save-code.ts Seals saves so they cannot be read or edited by hand.
src/ui/
  renderer.ts  The interface every UI implements.
  html/        The current UI: plain HTML, no framework.
  shared/      Number formatting, for any UI.
tools/         The balancing bot.
```

A UI only does two things: it reads a `GameView` (a snapshot of facts) and it
dispatches `Action`s. It never touches the state. Two checks keep it that way:
the core compiles without DOM types, and `tests/architecture.test.ts` fails if
core imports from outside, or if UI or host reach past `core/index.ts`.

### Moving to Three.js later

1. `npm i three`, and write `src/ui/three/three-renderer.ts` implementing `Renderer`.
2. In `update()`, call `client.view()` and move your scene towards it. `era`,
   `vram`, `servers[].owned` and `event` are there to drive visuals.
3. Swap the renderer in `src/main.ts`.

It can also be a hybrid: a scene behind the existing HTML lists.

### Adding content

Add an entry to a file in `src/core/content/`. The UI picks it up. Every perk is
a list of `Effect`s, so most new upgrades need no code. Upgrades sit in tracks, and
each one appears after the previous one in its track is bought. New models also need two
upgrade names in `upgrades.ts`, and a new provider needs a colour in `style.css`.
Then run `npm run sim` to see what it did to the pacing.

## Publishing

Every push to `main` runs the tests and deploys to GitHub Pages
(`.github/workflows/deploy.yml`). Pull requests are only tested.

## License

[GPL-3.0](LICENSE). The companies and models in the game are parodies, with no
connection to any real one.
