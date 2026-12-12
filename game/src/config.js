// Lantern Below: shared constants, palette and depth names.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HUD_H = 62;
export const TILE = 64;
export const PLAYER_R = 17;
export const ZOOMS = [0.72, 1, 1.38];

export const PALETTE = {
  ink: '#10131f',
  wallTop: '#5b6478',
  wallFace: '#39415a',
  wallDark: '#272e45',
  moss: '#5f7d4f',
  floorA: '#c9a877',
  floorB: '#bd9c6c',
  floorLine: '#a4835a',
  water: '#3d6b74',
  emerald: '#2ee6a8',
  emeraldDeep: '#0d7a5c',
  amber: '#ffb347',
  cloak: '#e07b2a',
  brass: '#e8c15a',
  chalk: '#f4f1e6',
  parchment: '#e8d5a8',
  parchmentEdge: '#b08d57',
  hudBg: '#141827',
  hudLine: '#2c3550',
  text: '#f2ead8',
  muted: '#a9b2c9',
  danger: '#ff6b6b',
  wisp: '#9fd8ff'
};

export const DEPTH_NAMES = [
  'The Shallows',
  'The Sluice',
  'The Drowned Stair',
  'The Cistern Rows',
  'The Bell Vault',
  'The Undertow',
  'The Glass Sump',
  'The Long Dark'
];

export function depthName(level) {
  const base = DEPTH_NAMES[(level - 1) % DEPTH_NAMES.length];
  const lap = Math.floor((level - 1) / DEPTH_NAMES.length);
  return lap ? base + ' ' + (lap + 1) : base;
}

// Maze size and pressure scale with depth. Level 1 teaches, later depths
// add gates, sentries and oil pressure for a reason, not just more cells.
export function levelSpec(level) {
  return {
    cols: Math.min(15 + level * 2, 39),
    rows: Math.min(11 + level * 2, 29),
    loops: 3 + level * 2,
    gates: level < 2 ? 0 : Math.min(1 + Math.floor(level / 2), 4),
    extraKeys: level < 2 ? 1 : 1,
    flasks: 2 + Math.floor(level / 2),
    sentries: level < 2 ? 0 : Math.min(level - 1, 5),
    oilDrain: 0.42 + level * 0.07,
    chalk: 7 + level
  };
}

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return String(m).padStart(2, '0') + ':' + String(whole).padStart(2, '0') + '.' + tenth;
}
