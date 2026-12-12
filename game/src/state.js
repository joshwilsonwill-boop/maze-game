// Run state: one object holds the whole game so every module reads the
// same truth. Timer, steps, oil, keys, chalk and score live here.
import { TILE, ZOOMS, VIEW_W, VIEW_H, HUD_H } from './config.js';
import { generateMaze, cellKey, bfsPath, closedGateEdges } from './maze.js';

export function cellCenter(cell) {
  return { x: (cell.x + 0.5) * TILE, y: (cell.y + 0.5) * TILE };
}

export function createGame() {
  return {
    screen: 'title',
    level: 1,
    seedBase: 'lantern-' + Math.floor(Math.random() * 1e9),
    maze: null,
    player: null,
    camera: { x: 0, y: 0, zoomIndex: 1 },
    explored: new Set(),
    chalkMarks: new Set(),
    sentries: [],
    particles: [],
    time: 0,
    steps: 0,
    score: 0,
    keysHeld: 0,
    keysUsed: 0,
    chalkLeft: 0,
    chalkUsed: 0,
    oil: 100,
    stamina: 100,
    compassUntil: -1,
    compassPath: null,
    exitRevealed: false,
    exitSeen: false,
    toast: '',
    toastUntil: 0,
    flash: '',
    flashUntil: 0,
    finish: null,
    deadEndHintShown: false,
    muted: false,
    now: 0,
    shake: 0,
    bloom: 0
  };
}

export function startLevel(game, level, seedText) {
  game.level = level;
  game.maze = generateMaze(level, seedText || game.seedBase + '-depth-' + level);
  const start = cellCenter(game.maze.start);
  game.player = {
    x: start.x,
    y: start.y,
    vx: 0,
    vy: 0,
    facing: 0,
    bob: 0,
    cellX: game.maze.start.x,
    cellY: game.maze.start.y,
    scrapeAt: 0,
    stepAt: 0
  };
  game.camera.x = start.x;
  game.camera.y = start.y;
  game.explored = new Set();
  game.chalkMarks = new Set();
  game.particles = [];
  game.time = 0;
  game.steps = 0;
  game.keysHeld = 0;
  game.keysUsed = 0;
  game.chalkLeft = game.maze.spec.chalk;
  game.chalkUsed = 0;
  game.oil = 100;
  game.stamina = 100;
  game.compassUntil = -1;
  game.compassPath = null;
  game.exitRevealed = false;
  game.exitSeen = false;
  game.finish = null;
  game.bloom = 0;
  game.sentries = game.maze.sentrySpawns.map((spawn, i) => {
    const pos = cellCenter(spawn.a);
    return {
      x: pos.x,
      y: pos.y,
      home: spawn.a,
      away: spawn.b,
      path: null,
      pathIndex: 0,
      speed: 98 + level * 8 + i * 6,
      phase: i * 1.7
    };
  });
  markExplored(game);
  updateScore(game);
}

export function lanternRadiusCells(game) {
  return 2.1 + 3.4 * Math.max(0, Math.min(1, game.oil / 100));
}

export function markExplored(game) {
  const radius = lanternRadiusCells(game);
  const pcx = Math.floor(game.player.x / TILE);
  const pcy = Math.floor(game.player.y / TILE);
  const reach = Math.ceil(radius);
  for (let y = pcy - reach; y <= pcy + reach; y++) {
    for (let x = pcx - reach; x <= pcx + reach; x++) {
      if (x < 0 || y < 0 || x >= game.maze.cols || y >= game.maze.rows) continue;
      const d = Math.hypot(x - pcx, y - pcy);
      if (d <= radius + 0.4) game.explored.add(cellKey(x, y));
    }
  }
  for (const key of game.maze.keys) {
    if (!key.taken && game.explored.has(cellKey(key.x, key.y))) key.seen = true;
  }
  if (game.explored.has(cellKey(game.maze.exit.x, game.maze.exit.y))) game.exitSeen = true;
}

export function updateScore(game) {
  const exploredPoints = game.explored.size * 4;
  const keyPoints = (game.keysHeld + game.keysUsed) * 200;
  game.score = Math.max(0, exploredPoints + keyPoints + game.level * 250 - game.steps);
  return game.score;
}

export function showToast(game, text, seconds) {
  game.toast = text;
  game.toastUntil = game.now + (seconds || 3);
}

export function showFlash(game, text, seconds) {
  game.flash = text;
  game.flashUntil = game.now + (seconds || 2.4);
}

export function bestTime(level) {
  try {
    const raw = localStorage.getItem('lantern-below-best-' + level);
    return raw ? Number(raw) : null;
  } catch (err) {
    return null;
  }
}

export function recordBestTime(level, seconds) {
  const prev = bestTime(level);
  if (prev === null || seconds < prev) {
    try {
      localStorage.setItem('lantern-below-best-' + level, String(seconds));
    } catch (err) {
      // Storage can be unavailable; the run still counts.
    }
    return { best: seconds, isNewBest: true };
  }
  return { best: prev, isNewBest: false };
}

export function finishLevel(game) {
  const par = game.maze.mainPath.length * 2.2;
  const timeBonus = Math.max(0, Math.round((par - game.time) * 12));
  const oilBonus = Math.round(game.oil * 3);
  const total = updateScore(game) + 1000 + timeBonus + oilBonus;
  const record = recordBestTime(game.level, game.time);
  game.finish = {
    time: game.time,
    steps: game.steps,
    keys: game.keysHeld + game.keysUsed,
    chalkUsed: game.chalkUsed,
    score: total,
    timeBonus,
    oilBonus,
    best: record.best,
    isNewBest: record.isNewBest
  };
  game.score = total;
  game.screen = 'finish';
  game.bloom = 1;
}

export function compassRoute(game) {
  const from = { x: Math.floor(game.player.x / TILE), y: Math.floor(game.player.y / TILE) };
  // The thread shows the true route, through a locked gate if that is the
  // way, so the player learns a key is needed instead of wandering.
  return bfsPath(game.maze, from, game.maze.exit, null) ||
    bfsPath(game.maze, from, game.maze.exit, closedGateEdges(game.maze));
}

export function zoomScale(game) {
  return ZOOMS[game.camera.zoomIndex];
}

// Keep the camera over the maze so the frame never shows void beyond the
// outer walls; a maze smaller than the view is centered instead.
export function clampCamera(game) {
  const zoom = zoomScale(game);
  const mazeW = game.maze.cols * TILE;
  const mazeH = game.maze.rows * TILE;
  const halfW = VIEW_W / 2 / zoom;
  const halfH = (VIEW_H - HUD_H) / 2 / zoom;
  game.camera.x = mazeW <= halfW * 2
    ? mazeW / 2
    : Math.max(halfW - 30, Math.min(mazeW - halfW + 30, game.camera.x));
  game.camera.y = mazeH <= halfH * 2
    ? mazeH / 2
    : Math.max(halfH - 30, Math.min(mazeH - halfH + 30, game.camera.y));
}
