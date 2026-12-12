// Deterministic screenshot states. Each shot fixes the seed, level, player
// position, explored map, timer and counters, then main paints one frame.
import { TILE } from './config.js';
import { cellKey, deadEnds } from './maze.js';
import { startLevel, cellCenter, markExplored, compassRoute, clampCamera } from './state.js';
import { makeRng } from './random.js';

function placePlayer(game, cell, facing) {
  const pos = cellCenter(cell);
  game.player.x = pos.x;
  game.player.y = pos.y;
  game.player.cellX = cell.x;
  game.player.cellY = cell.y;
  game.player.facing = facing || 0;
  game.camera.x = pos.x;
  game.camera.y = pos.y;
  clampCamera(game);
}

function exploreAround(game, cx, cy, radius) {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= game.maze.cols || y >= game.maze.rows) continue;
      if (Math.hypot(x - cx, y - cy) <= radius + 0.3) game.explored.add(cellKey(x, y));
    }
  }
}

function explorePath(game, path, radius, upto) {
  const end = upto === undefined ? path.length : Math.min(upto, path.length);
  for (let i = 0; i < end; i++) exploreAround(game, path[i].x, path[i].y, radius);
}

function setStats(game, stats) {
  game.time = stats.time;
  game.steps = stats.steps;
  game.oil = stats.oil;
  game.keysHeld = stats.keysHeld || 0;
  game.keysUsed = stats.keysUsed || 0;
  game.chalkLeft = stats.chalkLeft;
  game.chalkUsed = stats.chalkUsed || 0;
  game.score = stats.score;
  game.now = 20;
  game.screen = 'playing';
  for (const key of game.maze.keys) {
    if (game.explored.has(cellKey(key.x, key.y))) key.seen = true;
  }
  if (game.explored.has(cellKey(game.maze.exit.x, game.maze.exit.y))) game.exitSeen = true;
}

function chalkAlongPath(game, path, indexes) {
  for (const i of indexes) {
    if (path[i]) game.chalkMarks.add(cellKey(path[i].x, path[i].y));
  }
}

function shotCover(game) {
  startLevel(game, 2, 'lantern-cover-77');
  const path = game.maze.mainPath;
  const at = path[path.length - 6];
  game.camera.zoomIndex = 1;
  placePlayer(game, at, 0.4);
  explorePath(game, path, 1, path.length - 5);
  exploreAround(game, at.x, at.y, 5);
  exploreAround(game, game.maze.exit.x, game.maze.exit.y, 2);
  markExplored(game);
  chalkAlongPath(game, path, [4, 11, path.length - 12]);
  if (game.sentries[0] && path[path.length - 15]) {
    const pos = cellCenter(path[path.length - 15]);
    game.sentries[0].x = pos.x;
    game.sentries[0].y = pos.y;
  }
  game.exitRevealed = true;
  setStats(game, { time: 107.3, steps: 164, oil: 62, keysHeld: 1, chalkLeft: 5, chalkUsed: 3, score: 2840 });
  game.toast = 'Depth 2: The Sluice. The emerald gate is close.';
  game.toastUntil = game.now + 99;
}

function shotTools(game) {
  startLevel(game, 3, 'lantern-shot-tools');
  const path = game.maze.mainPath;
  const at = path[path.length - 5];
  game.camera.zoomIndex = 1;
  placePlayer(game, at, -0.5);
  explorePath(game, path.slice(Math.floor(path.length * 0.35)), 1);
  exploreAround(game, at.x, at.y, 5);
  exploreAround(game, game.maze.exit.x, game.maze.exit.y, 2);
  // Stage a brass key in a nearby dead end so the shot shows the tool loop:
  // locked gate ahead, key off to the side, chalk behind, thread overhead.
  const nearEnds = deadEnds(game.maze)
    .filter((c) => Math.max(Math.abs(c.x - at.x), Math.abs(c.y - at.y)) >= 2)
    .filter((c) => Math.max(Math.abs(c.x - at.x), Math.abs(c.y - at.y)) <= 5)
    .sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
  if (nearEnds.length && game.maze.keys.length) {
    game.maze.keys[0].x = nearEnds[0].x;
    game.maze.keys[0].y = nearEnds[0].y;
    game.maze.keys[0].taken = false;
    exploreAround(game, nearEnds[0].x, nearEnds[0].y, 2);
  }
  if (game.sentries[0] && path[path.length - 9]) {
    const pos = cellCenter(path[path.length - 9]);
    game.sentries[0].x = pos.x;
    game.sentries[0].y = pos.y;
  }
  markExplored(game);
  chalkAlongPath(game, path, [path.length - 13, path.length - 10, path.length - 7]);
  game.exitRevealed = true;
  setStats(game, { time: 143.6, steps: 231, oil: 48, keysHeld: 0, chalkLeft: 4, chalkUsed: 3, score: 3915 });
  game.compassPath = compassRoute(game);
  game.compassUntil = game.now + 99;
  game.toast = 'Locked gate ahead. A brass key glints in a dead end.';
  game.toastUntil = game.now + 99;
}

function burstSparks(game, count) {
  const rng = makeRng('shot-sparks');
  const c = cellCenter(game.maze.exit);
  const colors = ['#2ee6a8', '#ffd98a', '#ffffff', '#ffb347'];
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = 24 + rng() * 150;
    game.particles.push({
      x: c.x + Math.cos(angle) * dist,
      y: c.y + Math.sin(angle) * dist * 0.8,
      vx: 0,
      vy: 0,
      life: 0.6 + rng() * 0.4,
      maxLife: 1,
      color: colors[i % colors.length],
      size: 2.5 + rng() * 3.5
    });
  }
}

function shotExit(game) {
  startLevel(game, 2, 'lantern-cover-77');
  const path = game.maze.mainPath;
  explorePath(game, path, 4);
  for (const cell of game.maze.cells) {
    if ((cell.x * 7 + cell.y * 13) % 9 !== 0) game.explored.add(cellKey(cell.x, cell.y));
  }
  game.camera.zoomIndex = 1;
  placePlayer(game, game.maze.exit, -Math.PI / 2);
  game.player.y += TILE * 0.18;
  for (const gate of game.maze.gates) gate.open = true;
  chalkAlongPath(game, path, [5, 14, path.length - 10]);
  game.exitRevealed = true;
  game.bloom = 0.55;
  setStats(game, { time: 128.4, steps: 196, oil: 57, keysHeld: 1, keysUsed: 1, chalkLeft: 5, chalkUsed: 3, score: 5120 });
  burstSparks(game, 90);
  game.toast = 'The emerald gate opens.';
  game.toastUntil = game.now + 99;
}

function shotFinish(game) {
  shotExit(game);
  game.bloom = 0.22;
  game.particles = [];
  game.finish = {
    time: 128.4,
    steps: 196,
    keys: 2,
    chalkUsed: 3,
    score: 5120,
    timeBonus: 640,
    oilBonus: 171,
    best: 128.4,
    isNewBest: true
  };
  game.screen = 'finish';
  game.toast = '';
  game.toastUntil = 0;
}

export function setupShot(game, shotNumber) {
  if (shotNumber === 1) shotCover(game);
  else if (shotNumber === 2) shotTools(game);
  else if (shotNumber === 3) shotExit(game);
  else shotFinish(game);
}
