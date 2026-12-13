// Grid math: terrain lookup, movement reach (Dijkstra over terrain cost),
// attack ranges and flanking geometry.
import { COLS, ROWS, TERRAIN, CLASSES } from './config.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function terrainAt(map, x, y) {
  if (!inBounds(x, y)) return TERRAIN.W;
  return TERRAIN[map.rows[y][x]] || TERRAIN['.'];
}
export function terrainChar(map, x, y) {
  return inBounds(x, y) ? map.rows[y][x] : 'W';
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Every tile the unit can end its move on, with the path to get there.
// Allies can be passed through, enemies block, nobody can share a tile.
export function reachableTiles(map, units, unit) {
  const budget = CLASSES[unit.cls].move;
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(map, nx, ny).cost;
      if (step > 50) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const prev = best.get(key(nx, ny));
      if (prev && prev.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(key(nx, ny), node);
      queue.push(node);
    }
  }
  // Ending tiles must be empty (or the unit's own start tile).
  for (const [k, node] of [...best.entries()]) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

export function rangeBand(unit, map) {
  const c = CLASSES[unit.cls];
  let maxR = c.maxR;
  if ((unit.cls === 'archer' || unit.cls === 'hexer') && terrainChar(map, unit.x, unit.y) === 'H') maxR += 1;
  return { minR: c.minR, maxR };
}

export function inRangeBand(attacker, map, tx, ty) {
  const { minR, maxR } = rangeBand(attacker, map);
  const d = manhattan(attacker.x, attacker.y, tx, ty);
  return d >= minR && d <= maxR;
}

// Tiles an attacker standing at (x,y) could strike — for the red overlay.
export function rangeTiles(unit, map, fromX, fromY) {
  const probe = { ...unit, x: fromX, y: fromY };
  const { minR, maxR } = rangeBand(probe, map);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = manhattan(fromX, fromY, x, y);
    if (d >= minR && d <= maxR) tiles.push({ x, y });
  }
  return tiles;
}

// A defender is flanked when another attacker-side unit stands beside it.
export function isFlanked(units, attacker, defender) {
  return units.some((u) => u.alive && u !== attacker && u.side === attacker.side &&
    manhattan(u.x, u.y, defender.x, defender.y) === 1);
}
