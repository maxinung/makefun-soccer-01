# Emberlight Derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/maxinung/makefun-soccer-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/maxinung/makefun-soccer-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 8-a-side arcade football game that runs entirely in the browser.
You lead **Ember City** (orange) against the computer's **Tide Rovers**
(teal) under the floodlights of Emberlight Stadium, with the whole pitch
always in view so every run and passing lane is readable at a glance.

## Play

Open `game/index.html` in a desktop browser — no build step, no network,
no downloads. Or serve the `game/` folder with any static file server.

Pick a match length (2, 3 or 5 real minutes for the 90 match minutes) and
a difficulty (Casual, Pro, Legend), then kick off. Teams swap ends at half
time, and the full-time screen breaks down shots, passes and possession.

## Controls

| Action | Keys |
| --- | --- |
| Move | WASD / arrow keys |
| Pass (or tackle / press without the ball) | J |
| Through ball into space | L |
| Shoot — hold to charge, aim with W/S | Space / K |
| Sprint (drains stamina) | Shift |
| Switch player | Q / Tab |
| Pause | P / Esc |
| Mute | M |

Menus are clickable with the mouse, and there is an AI-vs-AI demo mode if
you would rather watch the derby than play it.

## What is in the match

- Lead passes that travel to a runner, through balls into space, and
  charged shots that rise over their shadow — overcharge and they fly wide.
- Teammates who hold a 1-3-3-1 shape, stretch the pitch and make runs;
  opponents who press in pairs, screen the lane to goal and counter-attack.
- Goalkeepers who track the ball across the mouth, dive at shots, catch
  what they can and parry the rest.
- Throw-ins, corners and goal kicks, a half-time end swap, goal
  celebrations with confetti, a crowd that bounces when the net ripples,
  and sound synthesised live with WebAudio — whistle, kicks, saves, roars.
- Sprint stamina that rewards picking your moments instead of chasing
  everything at full pace.

## Source layout

The game is plain classic scripts under `game/js/`, one job per file:
`config` (teams, formation, constants), `audio` (synthesised sound),
`input` (keyboard and mouse), `ball` (physics and line decisions),
`players` (steering, stamina, tackles), `ai` (shape, pressing, keeper),
`match` (flow, clock, restarts), `render` (stadium, HUD, screens) and
`main` (the frame loop and menus).

`main.ts` at the repository root is the entry program: it copies `game/`
and `screenshots/` to the output directory and writes `dossier.json` with
the vendored make.fun library in `vendor/`. Run it locally with
`MAKEFUN_OUTPUT_DIR=out node main.ts`.

---

Built for the make.fun best-soccer-game bounty. Join make.fun with
referral code **d14sycdw**.
