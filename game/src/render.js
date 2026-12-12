// World rendering: sandstone floors, slate walls with a lit top bevel,
// fog of war, lantern light, the emerald exit arch, gates, keys and wisps.
import { VIEW_W, VIEW_H, HUD_H, TILE, PALETTE } from './config.js';
import { cellKey, edgeKey } from './maze.js';
import { lanternRadiusCells, zoomScale } from './state.js';
import { cellNoise } from './random.js';

export function worldToScreen(game, wx, wy) {
  const zoom = zoomScale(game);
  return {
    x: (wx - game.camera.x) * zoom + VIEW_W / 2,
    y: (wy - game.camera.y) * zoom + HUD_H + (VIEW_H - HUD_H) / 2
  };
}

export function screenToWorld(game, sx, sy) {
  const zoom = zoomScale(game);
  return {
    x: (sx - VIEW_W / 2) / zoom + game.camera.x,
    y: (sy - HUD_H - (VIEW_H - HUD_H) / 2) / zoom + game.camera.y
  };
}

function visibleRange(game) {
  const zoom = zoomScale(game);
  const halfW = VIEW_W / 2 / zoom;
  const halfH = (VIEW_H - HUD_H) / 2 / zoom;
  return {
    x0: Math.max(0, Math.floor((game.camera.x - halfW) / TILE) - 1),
    x1: Math.min(game.maze.cols - 1, Math.ceil((game.camera.x + halfW) / TILE) + 1),
    y0: Math.max(0, Math.floor((game.camera.y - halfH) / TILE) - 1),
    y1: Math.min(game.maze.rows - 1, Math.ceil((game.camera.y + halfH) / TILE) + 1)
  };
}

function drawFloorCell(ctx, game, cell, sx, sy, size) {
  const n = cellNoise(cell.x, cell.y, game.level);
  ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
  ctx.fillRect(sx, sy, size + 1, size + 1);
  ctx.strokeStyle = 'rgba(120,92,58,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 0.5, sy + 0.5, size - 1, size - 1);
  if (n > 0.72) {
    ctx.fillStyle = 'rgba(61,107,116,0.4)';
    ctx.beginPath();
    ctx.ellipse(sx + size * (0.3 + n * 0.4), sy + size * 0.62, size * 0.3, size * 0.16, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (n < 0.22) {
    ctx.strokeStyle = 'rgba(90,68,42,0.5)';
    ctx.beginPath();
    ctx.moveTo(sx + size * 0.2, sy + size * (0.3 + n));
    ctx.lineTo(sx + size * 0.45, sy + size * 0.55);
    ctx.lineTo(sx + size * 0.7, sy + size * 0.45);
    ctx.stroke();
  }
}

function drawWallSegment(ctx, x, y, horizontal, size) {
  const t = Math.max(7, size * 0.21);
  ctx.fillStyle = PALETTE.wallDark;
  if (horizontal) ctx.fillRect(x - t / 2, y - t / 2 + 3, size + t, t);
  else ctx.fillRect(x - t / 2 + 3, y - t / 2, t, size + t);
  ctx.fillStyle = PALETTE.wallFace;
  if (horizontal) ctx.fillRect(x - t / 2, y - t / 2, size + t, t);
  else ctx.fillRect(x - t / 2, y - t / 2, t, size + t);
  ctx.fillStyle = PALETTE.wallTop;
  if (horizontal) ctx.fillRect(x - t / 2, y - t / 2, size + t, Math.max(2, t * 0.32));
  else ctx.fillRect(x - t / 2, y - t / 2, Math.max(2, t * 0.32), size + t);
}

function drawWalls(ctx, game, range) {
  const zoom = zoomScale(game);
  const size = TILE * zoom;
  for (let y = range.y0; y <= range.y1; y++) {
    for (let x = range.x0; x <= range.x1; x++) {
      const cell = game.maze.cells[y * game.maze.cols + x];
      const p = worldToScreen(game, x * TILE, y * TILE);
      if (cell.walls[0]) drawWallSegment(ctx, p.x, p.y, true, size);
      if (cell.walls[3]) drawWallSegment(ctx, p.x, p.y, false, size);
      if (x === game.maze.cols - 1 && cell.walls[1]) drawWallSegment(ctx, p.x + size, p.y, false, size);
      if (y === game.maze.rows - 1 && cell.walls[2]) drawWallSegment(ctx, p.x, p.y + size, true, size);
      if (cellNoise(x, y, 31) > 0.8 && cell.walls[0]) {
        ctx.fillStyle = PALETTE.moss;
        ctx.beginPath();
        ctx.arc(p.x + size * cellNoise(x, y, 32), p.y + 2, 3.2 * zoom, 0, Math.PI * 2);
        ctx.arc(p.x + size * cellNoise(x, y, 33), p.y + 5, 2.2 * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function labelPill(ctx, x, y, text, bg, fg) {
  ctx.font = '700 13px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 11, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

export function drawExitArch(ctx, game) {
  const exit = game.maze.exit;
  const c = worldToScreen(game, (exit.x + 0.5) * TILE, (exit.y + 0.5) * TILE);
  const zoom = zoomScale(game);
  const s = TILE * zoom;
  const pulse = 0.75 + Math.sin(game.now * 2.4) * 0.25;
  const glow = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, s * 2.1);
  glow.addColorStop(0, 'rgba(46,230,168,' + (0.5 * pulse) + ')');
  glow.addColorStop(1, 'rgba(46,230,168,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - s * 2.1, c.y - s * 2.1, s * 4.2, s * 4.2);
  ctx.fillStyle = PALETTE.emeraldDeep;
  ctx.fillRect(c.x - s * 0.42, c.y - s * 0.46, s * 0.16, s * 0.92);
  ctx.fillRect(c.x + s * 0.26, c.y - s * 0.46, s * 0.16, s * 0.92);
  ctx.beginPath();
  ctx.arc(c.x, c.y - s * 0.3, s * 0.42, Math.PI, 0);
  ctx.lineWidth = s * 0.17;
  ctx.strokeStyle = PALETTE.emeraldDeep;
  ctx.stroke();
  const door = ctx.createLinearGradient(c.x, c.y - s * 0.5, c.x, c.y + s * 0.46);
  door.addColorStop(0, '#b9ffe6');
  door.addColorStop(1, PALETTE.emerald);
  ctx.fillStyle = door;
  ctx.beginPath();
  ctx.moveTo(c.x - s * 0.26, c.y + s * 0.46);
  ctx.lineTo(c.x - s * 0.26, c.y - s * 0.3);
  ctx.arc(c.x, c.y - s * 0.3, s * 0.26, Math.PI, 0);
  ctx.lineTo(c.x + s * 0.26, c.y + s * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  labelPill(ctx, c.x, c.y - s * 0.78, 'EXIT', PALETTE.emeraldDeep, '#eafff5');
}

function drawLockedGate(ctx, game, gate) {
  if (gate.open) return;
  const zoom = zoomScale(game);
  const a = worldToScreen(game, (gate.ax + 0.5) * TILE, (gate.ay + 0.5) * TILE);
  const b = worldToScreen(game, (gate.bx + 0.5) * TILE, (gate.by + 0.5) * TILE);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const horizontal = gate.ay === gate.by;
  const len = TILE * zoom;
  ctx.strokeStyle = '#20263c';
  ctx.lineWidth = Math.max(5, 8 * zoom);
  ctx.beginPath();
  if (horizontal) {
    ctx.moveTo(mx, my - len / 2);
    ctx.lineTo(mx, my + len / 2);
  } else {
    ctx.moveTo(mx - len / 2, my);
    ctx.lineTo(mx + len / 2, my);
  }
  ctx.stroke();
  ctx.strokeStyle = '#8b93ad';
  ctx.lineWidth = Math.max(2, 3 * zoom);
  for (let i = -2; i <= 2; i++) {
    const off = i * len * 0.19;
    ctx.beginPath();
    if (horizontal) {
      ctx.moveTo(mx - 5 * zoom, my + off);
      ctx.lineTo(mx + 5 * zoom, my + off);
    } else {
      ctx.moveTo(mx + off, my - 5 * zoom);
      ctx.lineTo(mx + off, my + 5 * zoom);
    }
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath();
  ctx.arc(mx, my, 10 * zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5c4510';
  ctx.beginPath();
  ctx.arc(mx, my - 2 * zoom, 3 * zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(mx - 1.6 * zoom, my, 3.2 * zoom, 6 * zoom);
}

export function drawKeyItem(ctx, game, key) {
  if (key.taken) return;
  const zoom = zoomScale(game);
  const bob = Math.sin(game.now * 3 + key.x) * 3;
  const c = worldToScreen(game, (key.x + 0.5) * TILE, (key.y + 0.5) * TILE + bob / zoom);
  const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 34 * zoom);
  glow.addColorStop(0, 'rgba(232,193,90,0.55)');
  glow.addColorStop(1, 'rgba(232,193,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - 36 * zoom, c.y - 36 * zoom, 72 * zoom, 72 * zoom);
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 5 * zoom;
  ctx.beginPath();
  ctx.arc(c.x - 9 * zoom, c.y, 8 * zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(c.x - 2 * zoom, c.y);
  ctx.lineTo(c.x + 17 * zoom, c.y);
  ctx.moveTo(c.x + 11 * zoom, c.y);
  ctx.lineTo(c.x + 11 * zoom, c.y + 8 * zoom);
  ctx.moveTo(c.x + 17 * zoom, c.y);
  ctx.lineTo(c.x + 17 * zoom, c.y + 10 * zoom);
  ctx.stroke();
}

function drawFlask(ctx, game, flask) {
  if (flask.taken) return;
  const zoom = zoomScale(game);
  const c = worldToScreen(game, (flask.x + 0.5) * TILE, (flask.y + 0.5) * TILE);
  ctx.fillStyle = 'rgba(255,179,71,0.28)';
  ctx.beginPath();
  ctx.arc(c.x, c.y, 20 * zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a16';
  ctx.fillRect(c.x - 4 * zoom, c.y - 15 * zoom, 8 * zoom, 7 * zoom);
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.roundRect(c.x - 9 * zoom, c.y - 9 * zoom, 18 * zoom, 24 * zoom, 6 * zoom);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(c.x - 5 * zoom, c.y - 5 * zoom, 4 * zoom, 13 * zoom);
}

function drawChalkMark(ctx, game, mark) {
  const parts = mark.split(',').map(Number);
  const zoom = zoomScale(game);
  const c = worldToScreen(game, (parts[0] + 0.5) * TILE, (parts[1] + 0.5) * TILE);
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = Math.max(2.5, 4 * zoom);
  ctx.lineCap = 'round';
  const r = 11 * zoom;
  ctx.beginPath();
  ctx.moveTo(c.x - r, c.y - r);
  ctx.lineTo(c.x + r, c.y + r);
  ctx.moveTo(c.x + r, c.y - r);
  ctx.lineTo(c.x - r, c.y + r);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x, c.y, r + 6 * zoom, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(244,241,230,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawSentry(ctx, game, sentry) {
  const zoom = zoomScale(game);
  const bob = Math.sin(game.now * 3.2 + sentry.phase) * 4;
  const c = worldToScreen(game, sentry.x, sentry.y + bob / zoom);
  const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 46 * zoom);
  glow.addColorStop(0, 'rgba(159,216,255,0.6)');
  glow.addColorStop(1, 'rgba(159,216,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - 48 * zoom, c.y - 48 * zoom, 96 * zoom, 96 * zoom);
  ctx.fillStyle = PALETTE.wisp;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - 22 * zoom);
  ctx.quadraticCurveTo(c.x + 15 * zoom, c.y - 4 * zoom, c.x + 11 * zoom, c.y + 13 * zoom);
  ctx.quadraticCurveTo(c.x + 5 * zoom, c.y + 6 * zoom, c.x, c.y + 16 * zoom);
  ctx.quadraticCurveTo(c.x - 5 * zoom, c.y + 6 * zoom, c.x - 11 * zoom, c.y + 13 * zoom);
  ctx.quadraticCurveTo(c.x - 15 * zoom, c.y - 4 * zoom, c.x, c.y - 22 * zoom);
  ctx.fill();
  ctx.fillStyle = '#12304d';
  ctx.beginPath();
  ctx.arc(c.x - 5 * zoom, c.y - 4 * zoom, 2.6 * zoom, 0, Math.PI * 2);
  ctx.arc(c.x + 5 * zoom, c.y - 4 * zoom, 2.6 * zoom, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPlayer(ctx, game) {
  const zoom = zoomScale(game);
  const p = game.player;
  const bob = Math.abs(Math.sin(p.bob)) * 3;
  const c = worldToScreen(game, p.x, p.y - bob / zoom);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 17 * zoom, 15 * zoom, 6 * zoom, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.cloak;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - 20 * zoom);
  ctx.quadraticCurveTo(c.x + 16 * zoom, c.y - 8 * zoom, c.x + 13 * zoom, c.y + 17 * zoom);
  ctx.quadraticCurveTo(c.x, c.y + 11 * zoom, c.x - 13 * zoom, c.y + 17 * zoom);
  ctx.quadraticCurveTo(c.x - 16 * zoom, c.y - 8 * zoom, c.x, c.y - 20 * zoom);
  ctx.fill();
  ctx.fillStyle = '#b85c1c';
  ctx.beginPath();
  ctx.arc(c.x, c.y - 13 * zoom, 10.5 * zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1c12';
  ctx.beginPath();
  ctx.arc(c.x + Math.cos(p.facing) * 3 * zoom, c.y - 12 * zoom + Math.sin(p.facing) * 2 * zoom, 6.5 * zoom, 0, Math.PI * 2);
  ctx.fill();
  const lx = c.x + Math.cos(p.facing) * 20 * zoom;
  const ly = c.y + 4 * zoom + Math.sin(p.facing) * 14 * zoom;
  ctx.strokeStyle = '#5c4510';
  ctx.lineWidth = 2.5 * zoom;
  ctx.beginPath();
  ctx.moveTo(c.x + Math.cos(p.facing) * 8 * zoom, c.y + 2 * zoom);
  ctx.lineTo(lx, ly - 8 * zoom);
  ctx.stroke();
  ctx.fillStyle = '#3a2c10';
  ctx.fillRect(lx - 6 * zoom, ly - 8 * zoom, 12 * zoom, 15 * zoom);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(lx - 4 * zoom, ly - 6 * zoom, 8 * zoom, 11 * zoom);
}

function drawCompassThread(ctx, game) {
  if (!game.compassPath || game.now > game.compassUntil) return;
  const zoom = zoomScale(game);
  ctx.save();
  ctx.strokeStyle = 'rgba(46,230,168,0.95)';
  ctx.lineWidth = Math.max(3, 5 * zoom);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -game.now * 60;
  ctx.shadowColor = PALETTE.emerald;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  game.compassPath.forEach((cell, i) => {
    const p = worldToScreen(game, (cell.x + 0.5) * TILE, (cell.y + 0.5) * TILE);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawFog(ctx, game, range, input) {
  const zoom = zoomScale(game);
  const size = TILE * zoom;
  const radius = lanternRadiusCells(game);
  const pcx = game.player.x / TILE - 0.5;
  const pcy = game.player.y / TILE - 0.5;
  for (let y = range.y0; y <= range.y1; y++) {
    for (let x = range.x0; x <= range.x1; x++) {
      const d = Math.hypot(x - pcx, y - pcy);
      const explored = game.explored.has(cellKey(x, y));
      let alpha;
      if (d < radius - 1.2) alpha = 0;
      else if (d < radius + 0.6) alpha = ((d - (radius - 1.2)) / 1.8) * (explored ? 0.42 : 0.9);
      else alpha = explored ? 0.42 : 0.92;
      if (alpha <= 0.01) continue;
      const p = worldToScreen(game, x * TILE, y * TILE);
      ctx.fillStyle = 'rgba(5,8,18,' + alpha.toFixed(3) + ')';
      ctx.fillRect(p.x - 1, p.y - 1, size + 2, size + 2);
    }
  }
  const c = worldToScreen(game, game.player.x, game.player.y);
  const lightR = radius * TILE * zoom;
  const warm = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, lightR);
  warm.addColorStop(0, 'rgba(255,190,90,0.34)');
  warm.addColorStop(0.55, 'rgba(255,160,60,0.13)');
  warm.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(c.x - lightR, c.y - lightR, lightR * 2, lightR * 2);
  if (input) {
    const aim = Math.atan2(input.mouseY - c.y, input.mouseX - c.x);
    const cone = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, lightR * 1.15);
    cone.addColorStop(0, 'rgba(255,215,140,0.22)');
    cone.addColorStop(1, 'rgba(255,215,140,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.arc(c.x, c.y, lightR * 1.15, aim - 0.42, aim + 0.42);
    ctx.closePath();
    ctx.fill();
  }
}

function drawParticles(ctx, game) {
  const zoom = zoomScale(game);
  for (const particle of game.particles) {
    const p = worldToScreen(game, particle.x, particle.y);
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, particle.size * zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, game, input) {
  ctx.fillStyle = '#0a0e1a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (!game.maze || !game.player) return;
  const range = visibleRange(game);
  const zoom = zoomScale(game);
  const size = TILE * zoom;
  for (let y = range.y0; y <= range.y1; y++) {
    for (let x = range.x0; x <= range.x1; x++) {
      const p = worldToScreen(game, x * TILE, y * TILE);
      drawFloorCell(ctx, game, { x, y }, p.x, p.y, size);
    }
  }
  const startP = worldToScreen(game, (game.maze.start.x + 0.5) * TILE, (game.maze.start.y + 0.5) * TILE);
  if (game.explored.has(cellKey(game.maze.start.x, game.maze.start.y))) {
    ctx.strokeStyle = 'rgba(90,60,30,0.8)';
    ctx.lineWidth = 3 * zoom;
    ctx.beginPath();
    ctx.arc(startP.x, startP.y, 13 * zoom, 0, Math.PI * 2);
    ctx.stroke();
    labelPill(ctx, startP.x, startP.y - 24 * zoom, 'START', 'rgba(20,24,39,0.85)', PALETTE.text);
  }
  for (const mark of game.chalkMarks) drawChalkMark(ctx, game, mark);
  drawCompassThread(ctx, game);
  for (const flask of game.maze.flasks) {
    if (game.explored.has(cellKey(flask.x, flask.y))) drawFlask(ctx, game, flask);
  }
  for (const key of game.maze.keys) {
    if (game.explored.has(cellKey(key.x, key.y))) drawKeyItem(ctx, game, key);
  }
  drawWalls(ctx, game, range);
  for (const gate of game.maze.gates) {
    if (game.explored.has(cellKey(gate.ax, gate.ay)) || game.explored.has(cellKey(gate.bx, gate.by))) {
      drawLockedGate(ctx, game, gate);
    }
  }
  const exitNear = Math.hypot(game.maze.exit.x - game.player.cellX, game.maze.exit.y - game.player.cellY) < 7;
  if (game.exitSeen || game.exitRevealed || exitNear) drawExitArch(ctx, game);
  for (const sentry of game.sentries) {
    const sx = Math.floor(sentry.x / TILE);
    const sy = Math.floor(sentry.y / TILE);
    if (game.explored.has(cellKey(sx, sy))) drawSentry(ctx, game, sentry);
  }
  drawPlayer(ctx, game);
  drawParticles(ctx, game);
  drawFog(ctx, game, range, input);
  if (game.bloom > 0) {
    const c = worldToScreen(game, (game.maze.exit.x + 0.5) * TILE, (game.maze.exit.y + 0.5) * TILE);
    const bloom = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, 520);
    bloom.addColorStop(0, 'rgba(220,255,240,' + 0.75 * game.bloom + ')');
    bloom.addColorStop(0.4, 'rgba(46,230,168,' + 0.35 * game.bloom + ')');
    bloom.addColorStop(1, 'rgba(46,230,168,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  const vignette = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(2,4,10,0.5)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function gateAtEdge(game, ax, ay, bx, by) {
  const key = edgeKey(ax, ay, bx, by);
  return game.maze.gates.find((g) => edgeKey(g.ax, g.ay, g.bx, g.by) === key) || null;
}
