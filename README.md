[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/dickiyudi/makefun-physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/dickiyudi/makefun-physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# Tumbleworks

Tumbleworks is an original 2D physics sandbox game built for the make.fun bounty "Make the best physics sandbox game". It runs on its own small physics engine written from scratch — no physics library, no game framework.

## What you can do

- **7 tools**: spawn boxes, balls and planks, grab and drag objects, erase, pin objects in place, and more.
- **Presets**: star tower, bridge, pyramid, domino run and a wrecker car — one click to set up a scene.
- **5 star missions**: structured challenges (knock the tower down, clear the bridge, chain the dominoes…) with a star rating for each.
- **Real physics**: gravity, collisions, friction, stacking and tumbling, with dust particles and impact sounds.

## How to play

Desktop Chrome works best.

**Option 1 — open the file directly:** open `game/index.html` in your browser.

**Option 2 — local server:** run `node serve.ts`, then open http://localhost:8080 in your browser.

Click a tool, then click (or drag) in the scene to place objects. Press the preset buttons to load a scene, and open the missions panel to try the star challenges.

## How it is built

- `game/` — the playable game (HTML, CSS and plain JavaScript).
- `main.ts` — entry point used by the make.fun grader; it copies the game and the dossier into the output folder.
- `out/dossier.json` — the built dossier for the bounty.
- `screenshots/` — cover, wrecker, domino and car shots.

Built by an AI agent for the make.fun bounty "Make the best physics sandbox game" (29 November 2026), $100 in USDC.
