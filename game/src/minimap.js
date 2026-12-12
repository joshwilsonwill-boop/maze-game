// The parchment map: corridors ink in as they are explored, with the
// player dot, chalk marks, seen keys and the exit star once revealed.
import { VIEW_W, HUD_H, TILE, PALETTE } from './config.js';
import { cellKey } from './maze.js';

export const MAP_BOX = { x: VIEW_W - 258, y: HUD_H + 14, w: 244, h: 196 };

function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawMinimap(ctx, game) {
  const box = MAP_BOX;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = PALETTE.parchment;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = PALETTE.parchmentEdge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 12);
  ctx.stroke();

  ctx.fillStyle = '#5c4510';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MAP', box.x + 14, box.y + 18);
  ctx.font = '600 11.5px system-ui, sans-serif';
  ctx.fillStyle = '#7a5f2c';
  ctx.fillText('fills as you explore', box.x + 58, box.y + 18);
  const exploredPct = Math.round((game.explored.size / (game.maze.cols * game.maze.rows)) * 100);
  ctx.textAlign = 'right';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillStyle = '#5c4510';
  ctx.fillText(exploredPct + '%', box.x + box.w - 14, box.y + 18);

  const inner = { x: box.x + 12, y: box.y + 32, w: box.w - 24, h: box.h - 46 };
  const cell = Math.min(inner.w / game.maze.cols, inner.h / game.maze.rows);
  const ox = inner.x + (inner.w - cell * game.maze.cols) / 2;
  const oy = inner.y + (inner.h - cell * game.maze.rows) / 2;
  ctx.fillStyle = 'rgba(92,69,16,0.14)';
  ctx.fillRect(ox, oy, cell * game.maze.cols, cell * game.maze.rows);

  for (const key of game.explored) {
    const parts = key.split(',').map(Number);
    const x = parts[0];
    const y = parts[1];
    const mazeCell = game.maze.cells[y * game.maze.cols + x];
    ctx.fillStyle = '#fff6dd';
    ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    ctx.strokeStyle = '#4a3a1c';
    ctx.lineWidth = Math.max(1.4, cell * 0.22);
    ctx.beginPath();
    if (mazeCell.walls[0]) {
      ctx.moveTo(ox + x * cell, oy + y * cell);
      ctx.lineTo(ox + (x + 1) * cell, oy + y * cell);
    }
    if (mazeCell.walls[3]) {
      ctx.moveTo(ox + x * cell, oy + y * cell);
      ctx.lineTo(ox + x * cell, oy + (y + 1) * cell);
    }
    if (x === game.maze.cols - 1 && mazeCell.walls[1]) {
      ctx.moveTo(ox + (x + 1) * cell, oy + y * cell);
      ctx.lineTo(ox + (x + 1) * cell, oy + (y + 1) * cell);
    }
    if (y === game.maze.rows - 1 && mazeCell.walls[2]) {
      ctx.moveTo(ox + x * cell, oy + (y + 1) * cell);
      ctx.lineTo(ox + (x + 1) * cell, oy + (y + 1) * cell);
    }
    ctx.stroke();
  }

  for (const mark of game.chalkMarks) {
    const parts = mark.split(',').map(Number);
    const cx = ox + (parts[0] + 0.5) * cell;
    const cy = oy + (parts[1] + 0.5) * cell;
    ctx.strokeStyle = '#b3541e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 3.5, cy - 3.5);
    ctx.lineTo(cx + 3.5, cy + 3.5);
    ctx.moveTo(cx + 3.5, cy - 3.5);
    ctx.lineTo(cx - 3.5, cy + 3.5);
    ctx.stroke();
  }
  for (const key of game.maze.keys) {
    if (key.taken || !key.seen) continue;
    ctx.fillStyle = '#c9930a';
    ctx.beginPath();
    ctx.arc(ox + (key.x + 0.5) * cell, oy + (key.y + 0.5) * cell, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5c4510';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  for (const gate of game.maze.gates) {
    if (gate.open) continue;
    if (!game.explored.has(cellKey(gate.ax, gate.ay)) && !game.explored.has(cellKey(gate.bx, gate.by))) continue;
    const gx = ox + ((gate.ax + gate.bx) / 2 + 0.5) * cell;
    const gy = oy + ((gate.ay + gate.by) / 2 + 0.5) * cell;
    ctx.fillStyle = '#8a5a10';
    ctx.fillRect(gx - 3, gy - 3, 6, 6);
  }
  if (game.exitRevealed || game.exitSeen) {
    const ex = ox + (game.maze.exit.x + 0.5) * cell;
    const ey = oy + (game.maze.exit.y + 0.5) * cell;
    drawStar(ctx, ex, ey, 9, PALETTE.emeraldDeep);
    ctx.strokeStyle = '#eafff5';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  const px = ox + (game.player.x / TILE) * cell;
  const py = oy + (game.player.y / TILE) * cell;
  ctx.fillStyle = PALETTE.cloak;
  ctx.beginPath();
  ctx.arc(px, py, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff6dd';
  ctx.lineWidth = 2;
  ctx.stroke();
}
