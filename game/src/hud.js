// Heads up display: depth, timer, steps, keys, oil, chalk and score in
// one top bar, plus toasts, the title screen, pause and results panel.
import { VIEW_W, VIEW_H, HUD_H, PALETTE, depthName, formatTime } from './config.js';
import { drawMinimap } from './minimap.js';

function hudStat(ctx, x, label, value, color) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(label, x, 17);
  ctx.fillStyle = color || PALETTE.text;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(value, x, 42);
  return ctx.measureText(value).width;
}

export function drawHud(ctx, game) {
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = PALETTE.hudLine;
  ctx.fillRect(0, HUD_H - 2, VIEW_W, 2);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Depth ' + game.level, 18, 22);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(depthName(game.level), 18, 46);

  hudStat(ctx, 250, 'TIME', formatTime(game.time));
  hudStat(ctx, 392, 'STEPS', String(game.steps));
  const gatesTotal = game.maze.gates.length;
  hudStat(ctx, 500, 'BRASS KEYS', game.keysHeld + ' / ' + Math.max(gatesTotal, game.keysHeld + game.keysUsed), PALETTE.brass);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('LANTERN OIL', 650, 17);
  ctx.fillStyle = '#232a42';
  ctx.beginPath();
  ctx.roundRect(650, 30, 150, 16, 8);
  ctx.fill();
  const oilFrac = Math.max(0, Math.min(1, game.oil / 100));
  ctx.fillStyle = oilFrac < 0.25 ? PALETTE.danger : PALETTE.amber;
  if (oilFrac > 0.02) {
    ctx.beginPath();
    ctx.roundRect(652, 32, 146 * oilFrac, 12, 6);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(Math.round(game.oil) + '%', 808, 39);

  hudStat(ctx, 872, 'CHALK', String(game.chalkLeft), PALETTE.chalk);
  hudStat(ctx, 952, 'SCORE', String(game.score), PALETTE.emerald);

  drawMinimap(ctx, game);

  ctx.fillStyle = 'rgba(10,13,24,0.72)';
  ctx.beginPath();
  ctx.roundRect(14, VIEW_H - 44, 716, 32, 9);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move  ·  Shift sprint  ·  Space compass  ·  Click or C chalk  ·  Wheel zoom  ·  P pause', 26, VIEW_H - 27);

  if (game.now < game.toastUntil && game.toast) {
    ctx.font = '700 19px system-ui, sans-serif';
    const w = ctx.measureText(game.toast).width + 44;
    ctx.fillStyle = 'rgba(16,20,36,0.92)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - w / 2, HUD_H + 16, w, 44, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudLine;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(game.toast, VIEW_W / 2, HUD_H + 39);
  }
  if (game.now < game.flashUntil && game.flash) {
    ctx.font = '800 26px system-ui, sans-serif';
    const w = ctx.measureText(game.flash).width + 52;
    ctx.fillStyle = 'rgba(80,18,24,0.92)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - w / 2, VIEW_H - 118, w, 52, 13);
    ctx.fill();
    ctx.fillStyle = '#ffe3e3';
    ctx.textAlign = 'center';
    ctx.fillText(game.flash, VIEW_W / 2, VIEW_H - 91);
  }
}

export const START_BUTTON = { x: VIEW_W / 2 - 150, y: 520, w: 300, h: 62 };
export const NEXT_BUTTON = { x: VIEW_W / 2 - 150, y: 540, w: 300, h: 58 };

function drawButton(ctx, box, text, sub) {
  ctx.save();
  ctx.shadowColor = 'rgba(46,230,168,0.45)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = PALETTE.emeraldDeep;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 16);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = PALETTE.emerald;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 16);
  ctx.stroke();
  ctx.fillStyle = '#eafff5';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, box.x + box.w / 2, box.y + box.h / 2 - (sub ? 9 : 0));
  if (sub) {
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = '#b9ffe6';
    ctx.fillText(sub, box.x + box.w / 2, box.y + box.h / 2 + 17);
  }
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6,9,18,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('A LANTERN, A MAP THAT FILLS, AND A WAY OUT', VIEW_W / 2, 92);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '900 92px Georgia, serif';
  ctx.fillText('Lantern Below', VIEW_W / 2, 162);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('Descend the flooded labyrinths. Find brass keys, mark dead ends with chalk,', VIEW_W / 2, 228);
  ctx.fillText('pulse the compass, and reach the emerald gate before your oil runs low.', VIEW_W / 2, 256);

  const rows = [
    ['WASD / Arrows', 'Move, with corner sliding'],
    ['Shift', 'Sprint, drains stamina'],
    ['Space / Right-click', 'Compass pulse, costs oil, reveals the exit'],
    ['Click nearby floor / C', 'Drop a chalk mark'],
    ['Mouse wheel', 'Zoom the camera'],
    ['P pause · R restart · M mute', 'Wrong turns burn oil and dim your light']
  ];
  ctx.font = '600 17px system-ui, sans-serif';
  rows.forEach((row, i) => {
    const y = 312 + i * 31;
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.brass;
    ctx.fillText(row[0], VIEW_W / 2 - 18, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(row[1], VIEW_W / 2 + 18, y);
  });
  drawButton(ctx, START_BUTTON, 'Start descending', 'or press Enter');
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Every depth is generated fresh. Keys hide in dead ends. Wisps send you back to the start.', VIEW_W / 2, 622);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,9,18,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '900 54px Georgia, serif';
  ctx.fillText('Paused', VIEW_W / 2, 300);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Press P or Esc to keep descending. R restarts this depth.', VIEW_W / 2, 356);
}

export function drawFinish(ctx, game) {
  const f = game.finish;
  if (!f) return;
  ctx.fillStyle = 'rgba(6,12,16,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const box = { x: VIEW_W / 2 - 300, y: 96, w: 600, h: 520 };
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = 'rgba(16,22,38,0.96)';
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 22);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = PALETTE.emerald;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 22);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.emerald;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('DEPTH ' + game.level + ' CLEARED', VIEW_W / 2, box.y + 44);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '900 48px Georgia, serif';
  ctx.fillText('You found the way out', VIEW_W / 2, box.y + 92);

  const rows = [
    ['Time', formatTime(f.time) + (f.isNewBest ? '   new best' : '   best ' + formatTime(f.best))],
    ['Steps', String(f.steps)],
    ['Brass keys used', String(f.keys)],
    ['Chalk marks', String(f.chalkUsed)],
    ['Time bonus', '+' + f.timeBonus],
    ['Oil bonus', '+' + f.oilBonus],
    ['Score', String(f.score)]
  ];
  rows.forEach((row, i) => {
    const y = box.y + 148 + i * 38;
    const last = i === rows.length - 1;
    ctx.font = last ? '800 24px system-ui, sans-serif' : '600 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(row[0], box.x + 70, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = last ? PALETTE.emerald : PALETTE.text;
    ctx.fillText(row[1], box.x + box.w - 70, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Next: Depth ' + (game.level + 1) + ', ' + depthName(game.level + 1) + '. Bigger, twistier, more wisps.', VIEW_W / 2, box.y + 424);
  drawButton(ctx, NEXT_BUTTON, 'Descend to Depth ' + (game.level + 1), 'or press Enter');
}
