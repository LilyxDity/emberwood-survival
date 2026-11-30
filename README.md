[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/LilyxDity/emberwood-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/LilyxDity/emberwood-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberwood

A survival game in a forest clearing. Gather wood, stone and berries by day, build a campfire before dusk — its light is the only thing the wolves fear — eat berries when hunger bites, and build a shelter to last through the nights. Each day the forest grows a little wilder and the wolves a little bolder. How many days can you survive?

The game is plain static files under `game/` (canvas 2D, no libraries, no network requests) with all art drawn on canvas and all sound synthesised with WebAudio. Play it locally with `node serve.ts`, then open http://localhost:8080.

## Controls

| Key / Mouse | Action |
|---|---|
| WASD / arrow keys | Move |
| Space | Chop a tree or rock, pick berries, fight a wolf |
| Click | Walk to a spot (click a tree, rock, bush or wolf to work on it) |
| 1 | Axe (chop / fight) |
| 2 | Build campfire (5 wood + 3 stone) |
| 3 or E | Eat a berry (+30 hunger) |
| 4 | Build shelter (6 wood, needs a campfire nearby) |
| P / Esc | Pause |
| R | Restart after game over |

## Screenshots

- `screenshots/1-day-gather.png` — daytime gathering in the clearing
- `screenshots/2-build-fire.png` — the campfire lit at dusk
- `screenshots/3-night-wolves.png` — night, wolves circling the firelight
- `screenshots/4-dawn-shelter.png` — dawn of day 2, shelter built

The screenshots are real renders of the game's own code: `?shot=1..4` plays the rules forward from a fresh seeded world with a simple autopilot, so each frame is what real gameplay looks like.

## Entry

This game is an entry for the make.fun bounty [best-survival-game-20261130-2200](https://make.fun/bounty/best-survival-game-20261130-2200?ref=6jyg3k54) — "Make the best survival game". `main.ts` hands the game in with the vendored make.fun library (`vendor/makefun-game.ts`, copied unchanged from the kit), writing `dossier.json` for the judge.
