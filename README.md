[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/joshwilsonwill-boop/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/joshwilsonwill-boop/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Lantern Below

A top-down maze game about a lantern keeper descending flooded stone
labyrinths. Every depth is generated fresh: find brass keys in dead ends,
unlock gates, chalk the turns you regret, pulse the compass to reveal the
emerald exit, and keep your lantern oil alive. Wrong turns cost oil, and
oil is literally how far you can see.

## How to play

- Reach the glowing emerald EXIT gate. On deeper levels a locked gate
  guards the exit approach, so a brass key is not optional.
- The parchment map in the top right fills in as you explore. Chalk marks,
  seen keys and the revealed exit star are drawn on it.
- The run is timed and counted: the HUD shows time, steps, keys, oil,
  chalk and score. Clearing a depth shows a results panel and your best
  time for that depth.
- Wisps patrol from Depth 2 on. One touch sends you back to the start and
  adds 10 seconds.
- Oil drains as you walk and drains faster while sprinting. Flasks in
  dead ends refill it. Low oil shrinks your lantern radius.

## Controls

- WASD or arrow keys: move, with wall collision and corner sliding
- Shift: sprint, limited by stamina
- Space or right-click: compass pulse, costs oil, draws a glowing thread
  to the exit and marks it on the map
- Click a nearby floor cell, or press C: drop a chalk mark
- Mouse: aim the lantern cone. Mouse wheel: zoom the camera
- P or Esc: pause. R: restart the depth. M: mute. Enter: start or descend

## Run locally

Serve the game folder with any static file server and open it in a desktop
browser, for example:

    cd game
    python3 -m http.server 8000

Then visit the local address the server prints. The game loads no network
resources: all art is drawn in code and all sound is procedural WebAudio.

## Structure

- game/src/config.js: constants, palette, depth names, scaling
- game/src/random.js: seeded random numbers
- game/src/maze.js: generation, keys, gates, flasks, wisps, pathfinding
- game/src/state.js: run state, timer, steps, oil, score, best times
- game/src/input.js: keyboard and mouse
- game/src/audio.js: procedural WebAudio sounds
- game/src/render.js: world, fog of war, lantern light, entities
- game/src/minimap.js: the parchment map that fills as you explore
- game/src/hud.js: HUD bar, title screen, pause and results panel
- game/src/shots.js: deterministic screenshot states
- game/src/main.js: game loop, movement, tools, wisps, screens

## License

MIT. See LICENSE.
