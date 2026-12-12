// Lantern Below entry point: game loop, movement with wall collision and
// corner sliding, tools (keys, chalk, compass, oil), wisps and screens.
import { VIEW_W, VIEW_H, TILE, PLAYER_R, depthName } from './config.js';
import { cellKey, bfsPath, closedGateEdges, openNeighbors } from './maze.js';
import {
  createGame, startLevel, cellCenter, markExplored, updateScore,
  showToast, showFlash, finishLevel, compassRoute, zoomScale, clampCamera
} from './state.js';
import { createInput, moveVector } from './input.js';
import { ensureAudio, setMuted, sfx } from './audio.js';
import { drawScene, screenToWorld, worldToScreen } from './render.js';
import { drawHud, drawTitle, drawPause, drawFinish, START_BUTTON, NEXT_BUTTON } from './hud.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const game = createGame();
const input = createInput(canvas);

function wallRectsNear(px, py) {
  const rects = [];
  const cx = Math.floor(px / TILE);
  const cy = Math.floor(py / TILE);
  const t = 13;
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x >= game.maze.cols || y >= game.maze.rows) continue;
      const cell = game.maze.cells[y * game.maze.cols + x];
      if (cell.walls[0]) rects.push({ x: x * TILE - t / 2, y: y * TILE - t / 2, w: TILE + t, h: t });
      if (cell.walls[3]) rects.push({ x: x * TILE - t / 2, y: y * TILE - t / 2, w: t, h: TILE + t });
      if (cell.walls[1]) rects.push({ x: (x + 1) * TILE - t / 2, y: y * TILE - t / 2, w: t, h: TILE + t });
      if (cell.walls[2]) rects.push({ x: x * TILE - t / 2, y: (y + 1) * TILE - t / 2, w: TILE + t, h: t });
    }
  }
  for (const gate of game.maze.gates) {
    if (gate.open) continue;
    const a = cellCenter({ x: gate.ax, y: gate.ay });
    const b = cellCenter({ x: gate.bx, y: gate.by });
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    if (gate.ay === gate.by) rects.push({ x: mx - 6, y: my - TILE / 2, w: 12, h: TILE });
    else rects.push({ x: mx - TILE / 2, y: my - 6, w: TILE, h: 12 });
  }
  return rects;
}

function circleHitsRect(px, py, r, rect) {
  const nx = Math.max(rect.x, Math.min(px, rect.x + rect.w));
  const ny = Math.max(rect.y, Math.min(py, rect.y + rect.h));
  return Math.hypot(px - nx, py - ny) < r;
}

function collides(px, py) {
  return wallRectsNear(px, py).some((rect) => circleHitsRect(px, py, PLAYER_R, rect));
}

function spawnParticles(x, y, count, colors, speed, size) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    game.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - speed * 0.25,
      life: 0.5 + Math.random() * 0.7,
      maxLife: 1.1,
      color: colors[i % colors.length],
      size: size * (0.6 + Math.random() * 0.8)
    });
  }
}

function updatePlayer(dt) {
  const move = moveVector(input);
  const sprinting = move.sprint && game.stamina > 1 && (move.x || move.y);
  const maxSpeed = sprinting ? 405 : 282;
  const accel = 2600;
  const p = game.player;
  p.vx += move.x * accel * dt;
  p.vy += move.y * accel * dt;
  const friction = Math.exp(-9 * dt);
  if (!move.x) p.vx *= friction;
  if (!move.y) p.vy *= friction;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > maxSpeed) {
    p.vx = (p.vx / speed) * maxSpeed;
    p.vy = (p.vy / speed) * maxSpeed;
  }
  if (sprinting) game.stamina = Math.max(0, game.stamina - 30 * dt);
  else game.stamina = Math.min(100, game.stamina + 17 * dt);

  const beforeX = p.x;
  const beforeY = p.y;
  p.x += p.vx * dt;
  if (collides(p.x, p.y)) {
    p.x = beforeX;
    p.vx = 0;
    scrapeFeedback();
  }
  p.y += p.vy * dt;
  if (collides(p.x, p.y)) {
    p.y = beforeY;
    p.vy = 0;
    scrapeFeedback();
  }
  const moved = Math.hypot(p.x - beforeX, p.y - beforeY);
  if (moved > 0.1) {
    p.bob += moved * 0.09;
    p.facing = Math.atan2(p.vy, p.vx);
    if (game.now - p.stepAt > (sprinting ? 0.24 : 0.34)) {
      p.stepAt = game.now;
      sfx.step();
      spawnParticles(p.x, p.y + 14, 2, ['rgba(210,190,150,0.8)'], 26, 2.4);
    }
  } else {
    const aim = screenToWorld(game, input.mouseX, input.mouseY);
    p.facing = Math.atan2(aim.y - p.y, aim.x - p.x);
  }

  const cellX = Math.floor(p.x / TILE);
  const cellY = Math.floor(p.y / TILE);
  if (cellX !== p.cellX || cellY !== p.cellY) {
    p.cellX = cellX;
    p.cellY = cellY;
    game.steps += 1;
    checkDeadEnd(cellX, cellY);
  }
}

function scrapeFeedback() {
  if (game.now - game.player.scrapeAt < 0.28) return;
  game.player.scrapeAt = game.now;
  sfx.scrape();
  spawnParticles(game.player.x, game.player.y, 3, ['rgba(190,200,220,0.9)'], 44, 1.8);
}

function checkDeadEnd(cellX, cellY) {
  const cell = game.maze.cells[cellY * game.maze.cols + cellX];
  if (!cell) return;
  const open = cell.walls.filter((w) => !w).length;
  const isStart = cellX === game.maze.start.x && cellY === game.maze.start.y;
  const isExit = cellX === game.maze.exit.x && cellY === game.maze.exit.y;
  if (open === 1 && !isStart && !isExit) {
    sfx.drip();
    if (!game.deadEndHintShown) {
      game.deadEndHintShown = true;
      showToast(game, 'A dead end. Press C or click to chalk it, so you never pay for it twice.', 4);
    }
  }
}

function updatePickupsAndGates() {
  const p = game.player;
  for (const key of game.maze.keys) {
    if (key.taken) continue;
    const c = cellCenter(key);
    if (Math.hypot(p.x - c.x, p.y - c.y) < 40) {
      key.taken = true;
      game.keysHeld += 1;
      sfx.key();
      spawnParticles(c.x, c.y, 14, ['#e8c15a', '#fff3c4'], 90, 3);
      showToast(game, 'Brass key found. ' + game.keysHeld + ' in hand.', 2.6);
    }
  }
  for (const flask of game.maze.flasks) {
    if (flask.taken) continue;
    const c = cellCenter(flask);
    if (Math.hypot(p.x - c.x, p.y - c.y) < 40) {
      flask.taken = true;
      game.oil = Math.min(100, game.oil + 38);
      sfx.flask();
      spawnParticles(c.x, c.y, 12, ['#ffb347', '#ffd98a'], 80, 3);
      showToast(game, 'Oil flask. Your lantern burns brighter.', 2.6);
    }
  }
  for (const gate of game.maze.gates) {
    if (gate.open) continue;
    const a = cellCenter({ x: gate.ax, y: gate.ay });
    const b = cellCenter({ x: gate.bx, y: gate.by });
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    if (Math.hypot(p.x - mx, p.y - my) > 60) continue;
    if (game.keysHeld > 0) {
      gate.open = true;
      game.keysHeld -= 1;
      game.keysUsed += 1;
      sfx.gate();
      spawnParticles(mx, my, 16, ['#e8c15a', '#9fd8ff'], 100, 3);
      showToast(game, gate.exitGate ? 'The exit gate swings open.' : 'Shortcut gate unlocked.', 2.8);
    } else if (game.now - (gate.warnedAt || -9) > 2.5) {
      gate.warnedAt = game.now;
      sfx.locked();
      showToast(game, 'Locked. A brass key hides in a dead end. Compass: Space.', 3);
    }
  }
  const exitC = cellCenter(game.maze.exit);
  if (Math.hypot(p.x - exitC.x, p.y - exitC.y) < 40 && game.screen === 'playing') {
    sfx.fanfare();
    spawnParticles(exitC.x, exitC.y, 90, ['#2ee6a8', '#ffd98a', '#ffffff', '#ffb347'], 230, 3.6);
    finishLevel(game);
  }
}

function updateSentries(dt) {
  const blocked = closedGateEdges(game.maze);
  for (const sentry of game.sentries) {
    if (!sentry.path || sentry.pathIndex >= sentry.path.length) {
      const from = { x: Math.floor(sentry.x / TILE), y: Math.floor(sentry.y / TILE) };
      const goal = sentry.headingHome ? sentry.away : sentry.home;
      sentry.path = bfsPath(game.maze, from, goal, blocked) || [from];
      sentry.pathIndex = 1;
      sentry.headingHome = !sentry.headingHome;
    }
    const target = sentry.path[Math.min(sentry.pathIndex, sentry.path.length - 1)];
    if (target) {
      const c = cellCenter(target);
      const dx = c.x - sentry.x;
      const dy = c.y - sentry.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) sentry.pathIndex += 1;
      else {
        sentry.x += (dx / dist) * sentry.speed * dt;
        sentry.y += (dy / dist) * sentry.speed * dt;
      }
    }
    if (Math.hypot(sentry.x - game.player.x, sentry.y - game.player.y) < 36) {
      const start = cellCenter(game.maze.start);
      game.player.x = start.x;
      game.player.y = start.y;
      game.player.vx = 0;
      game.player.vy = 0;
      game.player.cellX = game.maze.start.x;
      game.player.cellY = game.maze.start.y;
      game.time += 10;
      game.shake = 1;
      sfx.sentry();
      showFlash(game, 'A wisp caught you. Back to the start, +10 seconds.', 3);
    }
  }
}

function updateCamera(dt) {
  const blend = 1 - Math.exp(-6 * dt);
  game.camera.x += (game.player.x - game.camera.x) * blend;
  game.camera.y += (game.player.y - game.camera.y) * blend;
  clampCamera(game);
}

function dropChalk(cellX, cellY) {
  const key = cellKey(cellX, cellY);
  if (game.chalkMarks.has(key)) {
    showToast(game, 'That floor is already chalked.', 1.8);
    return;
  }
  if (game.chalkLeft <= 0) {
    showToast(game, 'Out of chalk. Trust the map.', 2.2);
    return;
  }
  game.chalkMarks.add(key);
  game.chalkLeft -= 1;
  game.chalkUsed += 1;
  sfx.chalk();
  const c = cellCenter({ x: cellX, y: cellY });
  spawnParticles(c.x, c.y, 8, ['#f4f1e6'], 50, 2.2);
}

function pulseCompass() {
  if (game.oil < 12) {
    showToast(game, 'Too little oil for a compass pulse. Find a flask.', 2.6);
    sfx.locked();
    return;
  }
  game.oil -= 12;
  game.compassPath = compassRoute(game);
  game.compassUntil = game.now + 4;
  game.exitRevealed = true;
  sfx.compass();
  showToast(game, 'The thread pulls toward the emerald gate. Exit marked on the map.', 2.8);
}

function beginRun() {
  ensureAudio();
  sfx.click();
  game.seedBase = 'lantern-' + Math.floor(Math.random() * 1e9);
  startLevel(game, 1);
  game.screen = 'playing';
  showToast(game, 'Depth 1: ' + depthName(1) + '. Reach the emerald gate.', 3.4);
}

function nextDepth() {
  ensureAudio();
  sfx.click();
  startLevel(game, game.level + 1);
  game.screen = 'playing';
  showToast(game, 'Depth ' + game.level + ': ' + depthName(game.level) + '.', 3.4);
}

function inside(box, x, y) {
  return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}

function handleEvents() {
  while (input.events.length) {
    const event = input.events.shift();
    ensureAudio();
    if (event === 'mute') {
      game.muted = !game.muted;
      setMuted(game.muted);
      showToast(game, game.muted ? 'Sound off.' : 'Sound on.', 1.6);
      continue;
    }
    if (game.screen === 'title') {
      if (event === 'confirm' || (event.type === 'click' && inside(START_BUTTON, event.x, event.y))) beginRun();
      continue;
    }
    if (game.screen === 'finish') {
      if (event === 'confirm' || (event.type === 'click' && inside(NEXT_BUTTON, event.x, event.y))) nextDepth();
      continue;
    }
    if (event === 'pause') {
      game.screen = game.screen === 'paused' ? 'playing' : 'paused';
      continue;
    }
    if (game.screen !== 'playing') continue;
    if (event === 'restart') {
      startLevel(game, game.level);
      showToast(game, 'Depth ' + game.level + ' restarted. Fresh maze, fresh oil.', 2.6);
    } else if (event === 'compass') {
      pulseCompass();
    } else if (event === 'chalk') {
      dropChalk(game.player.cellX, game.player.cellY);
    } else if (event === 'zoom-in') {
      game.camera.zoomIndex = Math.min(2, game.camera.zoomIndex + 1);
    } else if (event === 'zoom-out') {
      game.camera.zoomIndex = Math.max(0, game.camera.zoomIndex - 1);
    } else if (event.type === 'click') {
      const world = screenToWorld(game, event.x, event.y);
      const cellX = Math.floor(world.x / TILE);
      const cellY = Math.floor(world.y / TILE);
      const dist = Math.hypot(cellX - game.player.cellX, cellY - game.player.cellY);
      if (dist <= 3.2 && cellX >= 0 && cellY >= 0 && cellX < game.maze.cols && cellY < game.maze.rows) {
        dropChalk(cellX, cellY);
      } else {
        showToast(game, 'Chalk only reaches floor near you.', 1.8);
      }
    }
  }
}

function update(dt) {
  game.now += dt;
  handleEvents();
  if (game.screen !== 'playing') return;
  game.time += dt;
  const move = moveVector(input);
  const sprinting = move.sprint && (move.x || move.y);
  game.oil = Math.max(0, game.oil - game.maze.spec.oilDrain * dt - (sprinting ? 0.35 * dt : 0));
  updatePlayer(dt);
  updatePickupsAndGates();
  updateSentries(dt);
  updateCamera(dt);
  markExplored(game);
  updateScore(game);
  if (game.bloom > 0) game.bloom = Math.max(0, game.bloom - dt * 0.5);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 2.4);
  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 130 * dt;
    particle.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function draw() {
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * 14 * game.shake, (Math.random() - 0.5) * 14 * game.shake);
  }
  drawScene(ctx, game, input);
  ctx.restore();
  if (game.screen === 'title') {
    drawTitle(ctx, game);
    return;
  }
  drawHud(ctx, game);
  if (game.screen === 'paused') drawPause(ctx);
  if (game.screen === 'finish') drawFinish(ctx, game);
}

// Title backdrop: a real generated depth, fully inked on the map memory,
// dimmed under the title so the maze itself sells the game.
startLevel(game, 2, 'lantern-title-backdrop');
for (const cell of game.maze.cells) game.explored.add(cellKey(cell.x, cell.y));
game.exitSeen = true;
game.exitRevealed = true;
const backdropCell = game.maze.mainPath[Math.floor(game.maze.mainPath.length * 0.55)];
const backdropPos = cellCenter(backdropCell);
game.player.x = backdropPos.x;
game.player.y = backdropPos.y;
game.camera.x = (game.maze.cols * TILE) / 2;
game.camera.y = (game.maze.rows * TILE) / 2;
game.camera.zoomIndex = 1;
game.screen = 'title';

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) {
  setupShot(game, Number(shotParam));
  input.mouseX = worldToScreen(game, game.player.x + 160, game.player.y - 60).x;
  input.mouseY = worldToScreen(game, game.player.x + 160, game.player.y - 60).y;
  draw();
  window.__shotReady = true;
} else {
  let last = performance.now();
  function frame(nowMs) {
    const dt = Math.min(0.05, (nowMs - last) / 1000);
    last = nowMs;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
