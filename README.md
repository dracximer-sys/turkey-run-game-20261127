# GOBBLE DASH — A Turkey's Thanksgiving Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/dracximer-sys/turkey-run-game-20261127/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/dracximer-sys/turkey-run-game-20261127/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![license MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![offline](https://img.shields.io/badge/offline-static%20files-blue)](game/index.html)

Thanksgiving morning. Farmer Gus has picked his dinner — **you**, Tom the
turkey. Run from the farmyard, through the farmhouse, past the oven and the
carving knife, and out the forest gate to freedom. An original game: every
pixel is drawn in code, every sound is synthesized with WebAudio, no files
are loaded from the network.

## How to play

Open `game/index.html` in a desktop browser, or serve it locally:

```sh
node serve.ts   # then open http://localhost:8080
```

| Key | Action |
| --- | ------ |
| ← → or A / D | Run left / right |
| Space / ↑ / W | Jump |
| ↓ / S (near hay) | Hide in the hay bale |
| Shift | Dash (watch the meter) |
| P | Pause |
| M | Sound on / off |
| Enter | Start / run again |

Mouse works on the menu buttons too.

## The escape

- **Stage 1 — The Farmyard:** fences, mud puddles, rolling pumpkins, hay to hide in.
- **Stage 2 — The Farmhouse:** the carving knife swings from above; Gus chases harder.
- **Stage 3 — The Kitchen:** the oven blasts hot air, knives everywhere — and Gus sometimes slips through the back door to cut you off.
- **The Forest Gate (1800 m):** reach it and you are free.

Farmer Gus **chases** when he sees you, **searches** the hay bale when you
vanish into it, and **corners** you in the kitchen. Get caught three times
and it is Thanksgiving dinner. Grab corn (+10), golden feathers (+100) and
a stage bonus (+500) on the way.

## Files

- `game/index.html` + `game/style.css` — the page shell.
- `game/src/config.js` — tuning, stages, palette.
- `game/src/rng.js` — seeded random (reproducible runs and screenshots).
- `game/src/input.js` — keyboard + mouse.
- `game/src/audio.js` — synthesized sounds and music (WebAudio, no files).
- `game/src/world.js` — the escape route: obstacles, corn, oven, knives.
- `game/src/farmer.js` — Farmer Gus: patrol, chase, search, corner.
- `game/src/turkey.js` — Tom: run, jump, dash, hide, lives, score.
- `game/src/render.js` — all the art, drawn on canvas.
- `game/src/hud.js` — HUD, banners, title / pause / end screens.
- `game/src/main.js` — the loop, collisions, screenshot mode.
- `main.ts` — the hand-in program (Node 22 stdlib only).
- `serve.ts` — a tiny static server for play-testing.

## Screenshots

Real renders of the game's own code in desktop Chrome (viewport 1280×720),
frozen with `?shot=` + a seed so any frame reproduces exactly — see
`SHOTS.md`. The first file by name is the cover.

## License

MIT — see [LICENSE](LICENSE).
