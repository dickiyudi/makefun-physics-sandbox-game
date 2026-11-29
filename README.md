# Tumbleworks — Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/dickiyudi/makefun-physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/dickiyudi/makefun-physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

**Build it. Break it. Build it better.** Tumbleworks is an original 2D physics
sandbox that runs entirely offline in a desktop browser — no network, no build
step, just static files under `game/`.

## How to play

- **Grab** parts with the mouse and fling them. **1–7** switch tools, **Space**
  pauses, **R** resets the scene, **C** clears, **S** toggles slow motion.
- **Spawn tools:** bouncy balls, wooden blocks, long planks, wheels — plus a
  **Blast** tool that detonates anything nearby and an **Eraser**.
- **Build a scene:** Star Tower, Rope Bridge, Pyramid, Domino Run, a driveable
  **Wrecking Car** (steer with ← →) and a swinging **Wrecking Ball** on a chain.
- **Challenge:** knock all 5 golden stars off their perches. Stars score 100
  each; hard impacts earn bonus points. Your best score is remembered.
- **World controls:** gravity slider, bounciness slider, motion trails, slow
  motion, and synthesized WebAudio thuds, pops and chimes — no audio files.

## The physics

A from-scratch engine in `game/src/physics.js`: circles and oriented boxes,
SAT collision, impulse resolution with friction and restitution, distance-rod
joints (the car's axles, the bridge chains, the wrecking-ball chain), a mouse
spring for grabbing, and explosion impulses. Rendering in `game/src/render.js`
gives every material — wood grain, steel, stone, rubber, glass, gold — its own
weight and shine, with impact particles, screen shake and score popups.

## Layout

```
game/
  index.html        page + toolbar + HUD
  styles.css        workshop UI styling
  src/
    main.js         loop, input, tools, scoring, demo scenes
    physics.js      engine: bodies, SAT, impulses, joints, explosions
    render.js       canvas drawing: backdrop, materials, particles
    scenes.js       presets: tower, bridge, pyramid, domino, car, wrecker
    audio.js        synthesized WebAudio sounds (no audio files)
main.ts             entrypoint: copies game/ + screenshots/, writes dossier.json
vendor/makefun-game.ts   kit library, unchanged
screenshots/       4 real renders of the game
```

## Run it

```sh
node serve.ts        # http://localhost:8080 — play in desktop Chrome
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built for the make.fun bounty
[Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
by Muhamad Nurudin ([@dickiyudi](https://make.fun/u/dickiyudi)).
License: MIT — see [LICENSE](LICENSE).
