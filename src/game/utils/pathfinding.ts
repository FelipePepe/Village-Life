import { MAP_COLS, MAP_ROWS, WALKABLE } from "../config";
import type { TileType } from "../config";

export type GridPos = { row: number; col: number };

function key(r: number, c: number) {
  return r * MAP_COLS + c;
}

/**
 * BFS pathfinding on the tile grid.
 * Returns array of GridPos from start (exclusive) to goal (inclusive),
 * or empty if no path found.
 */
export function findPath(
  grid: TileType[][],
  start: GridPos,
  goal: GridPos
): GridPos[] {
  if (start.row === goal.row && start.col === goal.col) return [];

  const visited = new Set<number>();
  const parent = new Map<number, number>();
  const queue: GridPos[] = [start];
  visited.add(key(start.row, start.col));

  const dirs = [
    { dr: -1, dc: 0 },
    { dr: 1, dc: 0 },
    { dr: 0, dc: -1 },
    { dr: 0, dc: 1 },
  ];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.row === goal.row && curr.col === goal.col) {
      // Reconstruct path
      const path: GridPos[] = [];
      let k = key(curr.row, curr.col);
      while (parent.has(k)) {
        const r = Math.floor(k / MAP_COLS);
        const c = k % MAP_COLS;
        path.unshift({ row: r, col: c });
        k = parent.get(k)!;
      }
      return path;
    }

    for (const { dr, dc } of dirs) {
      const nr = curr.row + dr;
      const nc = curr.col + dc;
      if (nr < 0 || nr >= MAP_ROWS || nc < 0 || nc >= MAP_COLS) continue;
      const k = key(nr, nc);
      if (visited.has(k)) continue;
      if (!WALKABLE.has(grid[nr][nc])) continue;
      visited.add(k);
      parent.set(k, key(curr.row, curr.col));
      queue.push({ row: nr, col: nc });
    }
  }

  return []; // No path
}

/**
 * Returns a random walkable tile within a rectangular zone.
 */
export function randomTileInZone(
  grid: TileType[][],
  rowMin: number,
  rowMax: number,
  colMin: number,
  colMax: number
): GridPos | null {
  const candidates: GridPos[] = [];
  for (let r = rowMin; r <= rowMax; r++) {
    for (let c = colMin; c <= colMax; c++) {
      if (WALKABLE.has(grid[r][c])) candidates.push({ row: r, col: c });
    }
  }
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
