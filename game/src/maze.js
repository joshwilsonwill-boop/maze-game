// Maze generation: recursive backtracker, loops knocked through for route
// choices, then keys, gates, flasks and sentries placed with solvability
// checks so a locked gate never makes a depth impossible.
import { levelSpec } from './config.js';
import { makeRng, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 0, opp: 2, name: 'north' },
  { dx: 1, dy: 0, wall: 1, opp: 3, name: 'east' },
  { dx: 0, dy: 1, wall: 2, opp: 0, name: 'south' },
  { dx: -1, dy: 0, wall: 3, opp: 1, name: 'west' }
];

export function cellKey(x, y) {
  return x + ',' + y;
}

export function edgeKey(ax, ay, bx, by) {
  return ax < bx || (ax === bx && ay < by)
    ? ax + ',' + ay + '|' + bx + ',' + by
    : bx + ',' + by + '|' + ax + ',' + ay;
}

export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}

function carvePassages(maze, rng) {
  const seen = new Set([cellKey(0, 0)]);
  const stack = [{ x: 0, y: 0 }];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      return cellAt(maze, nx, ny) && !seen.has(cellKey(nx, ny));
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const dir = options[Math.floor(rng() * options.length)];
    const nx = cur.x + dir.dx;
    const ny = cur.y + dir.dy;
    cellAt(maze, cur.x, cur.y).walls[dir.wall] = false;
    cellAt(maze, nx, ny).walls[dir.opp] = false;
    seen.add(cellKey(nx, ny));
    stack.push({ x: nx, y: ny });
  }
}

// Knock extra walls through so the maze has loops: a wrong turn can be
// recovered from, and a gate can guard a shortcut instead of the only road.
function knockLoops(maze, rng, count) {
  const loopEdges = [];
  let guard = 0;
  while (loopEdges.length < count && guard++ < 400) {
    const x = Math.floor(rng() * maze.cols);
    const y = Math.floor(rng() * maze.rows);
    const dir = DIRS[Math.floor(rng() * 4)];
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    const next = cellAt(maze, nx, ny);
    if (!next || !cellAt(maze, x, y).walls[dir.wall]) continue;
    cellAt(maze, x, y).walls[dir.wall] = false;
    next.walls[dir.opp] = false;
    loopEdges.push({ ax: x, ay: y, bx: nx, by: ny });
  }
  return loopEdges;
}

export function openNeighbors(maze, x, y, blockedEdges) {
  const cell = cellAt(maze, x, y);
  const out = [];
  if (!cell) return out;
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!cellAt(maze, nx, ny)) continue;
    if (blockedEdges && blockedEdges.has(edgeKey(x, y, nx, ny))) continue;
    out.push({ x: nx, y: ny, dir });
  }
  return out;
}

export function bfsDistances(maze, start, blockedEdges) {
  const dist = new Map([[cellKey(start.x, start.y), 0]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(cellKey(cur.x, cur.y));
    for (const n of openNeighbors(maze, cur.x, cur.y, blockedEdges)) {
      const k = cellKey(n.x, n.y);
      if (!dist.has(k)) {
        dist.set(k, d + 1);
        queue.push(n);
      }
    }
  }
  return dist;
}

export function bfsPath(maze, start, goal, blockedEdges) {
  const prev = new Map([[cellKey(start.x, start.y), null]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === goal.x && cur.y === goal.y) break;
    for (const n of openNeighbors(maze, cur.x, cur.y, blockedEdges)) {
      const k = cellKey(n.x, n.y);
      if (!prev.has(k)) {
        prev.set(k, cur);
        queue.push(n);
      }
    }
  }
  if (!prev.has(cellKey(goal.x, goal.y))) return null;
  const path = [];
  let cur = goal;
  while (cur) {
    path.push({ x: cur.x, y: cur.y });
    cur = prev.get(cellKey(cur.x, cur.y));
  }
  return path.reverse();
}

export function deadEnds(maze) {
  const out = [];
  for (const cell of maze.cells) {
    const open = cell.walls.filter((w) => !w).length;
    if (open === 1) out.push({ x: cell.x, y: cell.y });
  }
  return out;
}

export function closedGateEdges(maze) {
  const set = new Set();
  for (const gate of maze.gates) {
    if (!gate.open) set.add(edgeKey(gate.ax, gate.ay, gate.bx, gate.by));
  }
  return set;
}

function farthestCell(maze, dist, taken) {
  let best = null;
  let bestD = -1;
  for (const cell of maze.cells) {
    const d = dist.get(cellKey(cell.x, cell.y));
    if (d === undefined || taken.has(cellKey(cell.x, cell.y))) continue;
    if (d > bestD) {
      bestD = d;
      best = { x: cell.x, y: cell.y };
    }
  }
  return best;
}

export function generateMaze(level, seedText) {
  const spec = levelSpec(level);
  const rng = makeRng(seedText);
  const maze = {
    level,
    spec,
    cols: spec.cols,
    rows: spec.rows,
    cells: [],
    gates: [],
    keys: [],
    flasks: [],
    sentrySpawns: [],
    start: { x: 0, y: 0 },
    exit: { x: spec.cols - 1, y: spec.rows - 1 }
  };
  for (let y = 0; y < spec.rows; y++) {
    for (let x = 0; x < spec.cols; x++) {
      maze.cells.push({ x, y, walls: [true, true, true, true] });
    }
  }
  carvePassages(maze, rng);
  const loopEdges = knockLoops(maze, rng, spec.loops);

  const dist = bfsDistances(maze, maze.start, null);
  maze.exit = farthestCell(maze, dist, new Set([cellKey(0, 0)]));
  const mainPath = bfsPath(maze, maze.start, maze.exit, null);
  maze.mainPath = mainPath;

  const taken = new Set([cellKey(maze.start.x, maze.start.y), cellKey(maze.exit.x, maze.exit.y)]);
  const ends = shuffle(rng, deadEnds(maze).filter((c) => !taken.has(cellKey(c.x, c.y))));
  ends.sort((a, b) => (dist.get(cellKey(b.x, b.y)) || 0) - (dist.get(cellKey(a.x, a.y)) || 0));

  // The exit approach gate sits on the last step of the main path. Its key
  // goes in a dead end reachable without crossing that gate, checked by BFS.
  if (spec.gates > 0 && mainPath.length > 4) {
    const before = mainPath[mainPath.length - 2];
    const gate = { ax: before.x, ay: before.y, bx: maze.exit.x, by: maze.exit.y, open: false, exitGate: true };
    maze.gates.push(gate);
    const blocked = new Set([edgeKey(gate.ax, gate.ay, gate.bx, gate.by)]);
    const reach = bfsDistances(maze, maze.start, blocked);
    const keyCell = ends.find((c) => reach.has(cellKey(c.x, c.y)) && !taken.has(cellKey(c.x, c.y)));
    if (keyCell) {
      maze.keys.push({ x: keyCell.x, y: keyCell.y, taken: false, seen: false });
      taken.add(cellKey(keyCell.x, keyCell.y));
    } else {
      maze.gates.pop();
    }
  }
  // Remaining gates guard loop shortcuts. The long way round stays open,
  // so they reward a key instead of demanding one.
  for (const edge of shuffle(rng, loopEdges)) {
    if (maze.gates.length >= spec.gates) break;
    if (maze.gates.some((g) => edgeKey(g.ax, g.ay, g.bx, g.by) === edgeKey(edge.ax, edge.ay, edge.bx, edge.by))) continue;
    maze.gates.push({ ax: edge.ax, ay: edge.ay, bx: edge.bx, by: edge.by, open: false, exitGate: false });
  }
  // One brass key per gate, hidden in dead ends worth the detour.
  for (const end of ends) {
    if (maze.keys.length >= Math.max(maze.gates.length, spec.extraKeys)) break;
    if (taken.has(cellKey(end.x, end.y))) continue;
    maze.keys.push({ x: end.x, y: end.y, taken: false, seen: false });
    taken.add(cellKey(end.x, end.y));
  }
  for (const end of ends) {
    if (maze.flasks.length >= spec.flasks) break;
    if (taken.has(cellKey(end.x, end.y))) continue;
    maze.flasks.push({ x: end.x, y: end.y, taken: false });
    taken.add(cellKey(end.x, end.y));
  }
  // Sentries patrol between two far apart corridor cells.
  const patrolPool = shuffle(rng, maze.cells
    .filter((c) => (dist.get(cellKey(c.x, c.y)) || 0) > 8)
    .map((c) => ({ x: c.x, y: c.y })));
  for (let i = 0; i < spec.sentries && patrolPool.length > 2; i++) {
    const a = patrolPool.pop();
    let b = patrolPool[0];
    let bestD = -1;
    for (const cand of patrolPool) {
      const d = Math.abs(cand.x - a.x) + Math.abs(cand.y - a.y);
      if (d > bestD) {
        bestD = d;
        b = cand;
      }
    }
    maze.sentrySpawns.push({ a, b });
  }
  return maze;
}
