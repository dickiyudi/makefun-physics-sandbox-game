# Tumbleworks — Physics Sandbox

[![make.fun bounty](https://img.shields.io/badge/make.fun-best%20physics%20sandbox%20game-blue)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun entry](https://img.shields.io/badge/make.fun-entry%20live-brightgreen)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun repo](https://img.shields.io/badge/github-dickiyudi%2Fmakefun--physics--sandbox--game-181717?logo=github)](https://github.com/dickiyudi/makefun-physics-sandbox-game)

**Tumbleworks** is an original 2D physics sandbox game that runs entirely offline
from static files. Build towers, bridges, pyramids and domino runs — then smash
them with balls, planks and a swinging wrecker ball, or drive the wrecker car
straight through your own construction.

## Play

Serve it locally and open it in desktop Chrome:

```sh
node serve.ts
# → http://localhost:8080
```

No build step, no network requests, no external assets. Every sound is
synthesised with WebAudio; every visual is drawn on canvas from code.

## Tools (7)

| Key | Tool | What it does |
|-----|------|--------------|
| 1 | ✋ Grab / Drag | Pick up any body and fling it |
| 2 | 📦 Box | Spawn a wooden box |
| 3 | 🔴 Ball | Spawn a bouncy ball |
| 4 | 🪵 Plank | Spawn a long plank |
| 5 | 🎲 Domino | Spawn a domino tile |
| 6 | ⛓️ Wrecker Ball | Spawn a chained wrecking ball |
| 7 | 🧽 Eraser | Remove a body |

Plus **Clear** (C), **Pause** (Space) and a **Sound** mute toggle.

## Presets (one click)

- ⭐ **Star Tower** — a five-storey tower crowned with a golden star
- 🌉 **Bridge** — roll a ball across the plank bridge into the GOAL zone
- 🔺 **Pyramid** — a six-row pyramid with a ball ready to bowl
- 🎲 **Domino Run** — 14 tiles and a ball on a ramp
- 🚗 **Wrecker Car** — drive the car (← →) into a block stack, wrecker ball included

## Star missions (5)

1. **Topple the Star Tower** — knock 8+ blocks down
2. **Domino Run** — knock all 14 tiles down in one run
3. **Cross the Bridge** — roll a ball into the GOAL zone
4. **Wrecker Car Smash** — smash 5+ blocks with the car
5. **Sky-High Stack** — stack 6 boxes above the high line

Earned stars show in the HUD and stay for the session.

## Engine

A hand-written 2D rigid-body engine (`game/src/physics.js`): gravity,
box/circle collision (SAT for boxes), restitution, friction, sleeping bodies
and distance constraints for chains and car axles. Rendering
(`game/src/render.js`), scenes and missions (`game/src/scenes.js`), sound
(`game/src/audio.js`) and input/game flow (`game/src/main.js`) are separate
modules with one job each.

## Screenshots

`1-cover-tower.jpg` (cover), `2-wrecker.jpg`, `3-domino.jpg`, `4-car.jpg` —
real renders of the game, taken at 1280×720. Deterministic shot URLs are
listed in `shots.json` (`?shot=tower|wrecker|domino|car&seed=1`).

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored `vendor/makefun-game.ts` library.
It resolves paths from `import.meta.url` and honours `MAKEFUN_OUTPUT_DIR`.

## License

MIT — see [LICENSE](LICENSE).
