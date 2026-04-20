import { MAP_COLS, MAP_ROWS, TileType as T } from "../config";
import type { VillageExpansionState } from "@/types/world";

function fill(grid: T[][], row: number, col: number, rows: number, cols: number, type: T) {
  for (let r = row; r < row + rows; r++)
    for (let c = col; c < col + cols; c++)
      if (r >= 0 && r < MAP_ROWS && c >= 0 && c < MAP_COLS)
        grid[r][c] = type;
}

function set_(grid: T[][], row: number, col: number, type: T) {
  if (row >= 0 && row < MAP_ROWS && col >= 0 && col < MAP_COLS)
    grid[row][col] = type;
}

function unlockEastReserve(grid: T[][]) {
  fill(grid, 15, 55, 2, 12, T.PATH);
  fill(grid, 9, 60, 27, 2, T.PATH);
  fill(grid, 10, 56, 25, 11, T.GRASS2);
  for (const row of [12, 18, 24, 30]) {
    fill(grid, row, 57, 5, 3, T.DIRT);
    fill(grid, row, 62, 5, 3, T.DIRT);
  }
}

function unlockSouthReserve(grid: T[][]) {
  fill(grid, 35, 8, 2, 58, T.PATH);
  fill(grid, 36, 6, 7, 60, T.GRASS2);
  for (const col of [10, 18, 26, 34, 42, 50]) {
    fill(grid, 37, col, 5, 6, T.DIRT);
  }
}

export function buildVillageTilemap(expansionState?: VillageExpansionState | null): T[][] {
  // Init all grass (alternating for texture)
  const grid: T[][] = Array.from({ length: MAP_ROWS }, (_, r) =>
    Array.from({ length: MAP_COLS }, (_, c) =>
      (r + c) % 2 === 0 ? T.GRASS : T.GRASS2
    )
  );

  // Outer wall border
  fill(grid, 0, 0, 1, MAP_COLS, T.WALL);
  fill(grid, MAP_ROWS - 1, 0, 1, MAP_COLS, T.WALL);
  fill(grid, 0, 0, MAP_ROWS, 1, T.WALL);
  fill(grid, 0, MAP_COLS - 1, MAP_ROWS, 1, T.WALL);

  // ── FOREST (cols 1-5) ─────────────────────────────────────────────
  // Keep the forest as navigable terrain instead of a solid tree wall.
  fill(grid, 1, 1, MAP_ROWS - 2, 5, T.GRASS);
  for (let r = 2; r < MAP_ROWS - 1; r += 4) {
    set_(grid, r, 2, T.GRASS2);
    set_(grid, r + 1, 4, T.GRASS2);
  }
  for (let r = 1; r < MAP_ROWS - 1; r++)
    set_(grid, r, 5, T.DIRT);

  // ── MAIN PATHS ────────────────────────────────────────────────────
  fill(grid, 16, 6, 2, 49, T.PATH); // horizontal main road
  fill(grid, 1, 26, MAP_ROWS - 2, 2, T.PATH); // vertical main road
  fill(grid, 1, 44, MAP_ROWS - 2, 2, T.PATH); // east civic road
  fill(grid, 28, 6, 2, 49, T.PATH); // southern path

  // ── PLAZA CENTRAL (rows 12-17, cols 14-23) ────────────────────────
  fill(grid, 14, 18, 8, 12, T.FLOOR);
  fill(grid, 17, 23, 2, 2, T.WELL);
  for (const [r, c] of [[15,21],[15,26],[20,21],[20,26],[15,23],[20,24]] as [number,number][])
    set_(grid, r, c, T.FLOWER);
  fill(grid, 14, 19, 1, 2, T.TABLE);
  fill(grid, 14, 27, 1, 2, T.TABLE);
  fill(grid, 21, 19, 1, 2, T.TABLE);
  fill(grid, 21, 27, 1, 2, T.TABLE);

  // ── NORTH HOUSING DISTRICT ────────────────────────────────────────
  fill(grid, 2, 6, 10, 36, T.GRASS2);
  fill(grid, 9, 6, 1, 36, T.PATH);
  for (const col of [6, 14, 22]) {
    fill(grid, 3, col, 5, 6, T.WALL);
    fill(grid, 4, col + 1, 3, 4, T.WOOD_FLOOR);
    set_(grid, 8, col + 2, T.DOOR);
    set_(grid, 8, col + 3, T.DOOR);
    set_(grid, 3, col + 2, T.WINDOW);
    set_(grid, 3, col + 4, T.WINDOW);
    fill(grid, 5, col + 2, 1, 2, T.BED);
    set_(grid, 7, col + 4, T.TABLE);
  }

  // ── TAVERN (rows 11-16, cols 7-15) ────────────────────────────────
  fill(grid, 11, 7, 6, 9, T.WALL);
  fill(grid, 12, 8, 4, 7, T.WOOD_FLOOR);
  set_(grid, 16, 10, T.DOOR); set_(grid, 16, 11, T.DOOR);
  set_(grid, 12, 7, T.WINDOW); set_(grid, 12, 15, T.WINDOW);
  fill(grid, 12, 9, 1, 4, T.CHAIR);
  fill(grid, 13, 9, 2, 2, T.TABLE); fill(grid, 13, 12, 2, 2, T.TABLE);
  set_(grid, 12, 14, T.BARREL); set_(grid, 13, 14, T.BARREL);
  set_(grid, 11, 11, T.SIGN);

  // ── CHURCH (rows 1-11, cols 20-31) ────────────────────────────────
  fill(grid, 1, 28, 12, 12, T.WALL);
  fill(grid, 2, 29, 10, 10, T.FLOOR);
  fill(grid, 2, 32, 3, 4, T.ALTAR);
  fill(grid, 5, 30, 1, 3, T.BOOKSHELF); fill(grid, 5, 35, 1, 3, T.BOOKSHELF);
  fill(grid, 7, 30, 1, 3, T.BOOKSHELF); fill(grid, 7, 35, 1, 3, T.BOOKSHELF);
  fill(grid, 9, 30, 1, 3, T.BOOKSHELF); fill(grid, 9, 35, 1, 3, T.BOOKSHELF);
  set_(grid, 12, 33, T.DOOR); set_(grid, 12, 34, T.DOOR);
  for (const c of [30, 37]) { set_(grid, 3, c, T.WINDOW); set_(grid, 7, c, T.WINDOW); }

  // ── BLACKSMITH (rows 1-11, cols 33-41) ────────────────────────────
  fill(grid, 1, 46, 10, 8, T.WALL);
  fill(grid, 2, 47, 8, 6, T.FLOOR);
  fill(grid, 2, 48, 2, 3, T.FORGE);
  set_(grid, 2, 49, T.FIRE); set_(grid, 3, 49, T.FIRE);
  set_(grid, 5, 49, T.TABLE);
  fill(grid, 2, 53, 5, 1, T.BOOKSHELF);
  set_(grid, 10, 49, T.DOOR);
  set_(grid, 5, 46, T.WINDOW); set_(grid, 5, 53, T.WINDOW);
  set_(grid, 2, 47, T.BARREL); set_(grid, 3, 47, T.BARREL);

  // ── CEMETERY ──────────────────────────────────────────────────────
  fill(grid, 2, 40, 10, 5, T.GRASS2);
  for (const [r, c] of [[3,41],[5,42],[7,41],[9,42],[4,43],[8,43]] as [number, number][]) {
    set_(grid, r, c, T.ALTAR);
  }
  fill(grid, 11, 40, 1, 5, T.PATH);

  // ── MARKET STALLS (rows 19-24, cols 14-30) ────────────────────────
  fill(grid, 23, 18, 5, 18, T.DIRT);
  for (const c of [19, 24, 29, 34]) {
    fill(grid, 23, c, 1, 4, T.STALL);
    fill(grid, 24, c, 1, 4, T.CHAIR);
    fill(grid, 25, c, 2, 4, T.WOOD_FLOOR);
  }
  fill(grid, 27, 18, 1, 18, T.PATH);

  // ── FARM LEFT (rows 19-30, cols 6-8) ──────────────────────────────
  fill(grid, 23, 6, 10, 10, T.DIRT);
  for (let r = 23; r < 33; r += 2) fill(grid, r, 6, 1, 10, T.CROP);
  for (let r = 24; r < 33; r += 2) fill(grid, r, 6, 1, 10, T.CROP_DARK);
  fill(grid, 27, 6, 1, 10, T.PATH);
  for (let c = 6; c < 16; c++) set_(grid, 22, c, T.FENCE);
  for (let r = 23; r < 33; r++) set_(grid, r, 16, T.FENCE);
  fill(grid, 23, 16, 5, 3, T.WALL);
  fill(grid, 24, 17, 3, 1, T.BOOKSHELF);
  set_(grid, 27, 17, T.DOOR);

  // ── INN (rows 18-26, cols 6-13) ───────────────────────────────────
  fill(grid, 18, 6, 9, 8, T.WALL);
  fill(grid, 19, 7, 7, 6, T.WOOD_FLOOR);
  fill(grid, 19, 8, 2, 2, T.BED); fill(grid, 19, 11, 2, 2, T.BED);
  fill(grid, 22, 8, 2, 2, T.BED); fill(grid, 22, 11, 2, 2, T.BED);
  set_(grid, 26, 10, T.DOOR);
  set_(grid, 18, 8, T.WINDOW); set_(grid, 18, 12, T.WINDOW);

  // ── TOWN HALL (rows 16-26, cols 33-41) ────────────────────────────
  fill(grid, 18, 46, 10, 8, T.WALL);
  fill(grid, 19, 47, 8, 6, T.FLOOR);
  fill(grid, 21, 48, 3, 4, T.TABLE);
  fill(grid, 19, 49, 1, 2, T.ALTAR);
  fill(grid, 19, 47, 4, 1, T.BOOKSHELF);
  fill(grid, 19, 52, 4, 1, T.BOOKSHELF);
  set_(grid, 25, 46, T.DOOR);
  for (const c of [48, 51]) set_(grid, 18, c, T.WINDOW);

  // ── GUARD POST (rows 27-30, cols 33-41) ───────────────────────────
  fill(grid, 30, 46, 4, 8, T.WALL);
  fill(grid, 31, 47, 2, 6, T.FLOOR);
  set_(grid, 32, 46, T.DOOR);
  fill(grid, 31, 52, 2, 1, T.BOOKSHELF);

  // ── SOUTH HOUSING DISTRICT ────────────────────────────────────────
  fill(grid, 29, 8, 5, 38, T.GRASS2);
  for (const col of [8, 16, 24, 32, 40]) {
    fill(grid, 29, col, 4, 6, T.WALL);
    fill(grid, 30, col + 1, 2, 4, T.WOOD_FLOOR);
    set_(grid, 32, col + 2, T.DOOR);
    set_(grid, 32, col + 3, T.DOOR);
    set_(grid, 29, col + 2, T.WINDOW);
    set_(grid, 29, col + 4, T.WINDOW);
    fill(grid, 30, col + 2, 1, 2, T.BED);
  }

  // ── RESERVED EXPANSION BANDS (initially fenced off) ───────────────
  fill(grid, 1, 56, MAP_ROWS - 2, MAP_COLS - 57, T.GRASS2);
  fill(grid, 36, 1, MAP_ROWS - 37, MAP_COLS - 2, T.GRASS2);
  fill(grid, 1, 55, MAP_ROWS - 2, 1, T.FENCE);
  fill(grid, 35, 1, 1, MAP_COLS - 2, T.FENCE);

  if (expansionState?.openedEdges.includes("east")) {
    unlockEastReserve(grid);
  }

  if (expansionState?.openedEdges.includes("south")) {
    unlockSouthReserve(grid);
  }

  return grid;
}

export type RoomZone = {
  id: string;
  label: string;
  color: number;
  rows: [number, number];
  cols: [number, number];
  showLabel?: boolean;
};

export const ROOM_ZONES: RoomZone[] = [
  { id: "forest",          label: "Bosque",        color: 0x1e4a1e, rows: [1, 34],  cols: [1, 5] },
  { id: "tavern",          label: "Taberna",       color: 0x3a1a0a, rows: [11, 16], cols: [7, 15] },
  { id: "church",          label: "Iglesia",       color: 0x2a2a3a, rows: [1, 12],  cols: [28, 44] },
  { id: "blacksmith_shop", label: "Herrería",      color: 0x2a1a08, rows: [1, 10],  cols: [46, 53] },
  { id: "plaza",           label: "Plaza",         color: 0x2a2a2a, rows: [14, 21], cols: [18, 29] },
  { id: "inn",             label: "Posada",        color: 0x1a1a2a, rows: [18, 26], cols: [6, 13] },
  { id: "market",          label: "Mercado",       color: 0x2a1e08, rows: [23, 27], cols: [18, 35] },
  { id: "town_hall",       label: "Ayuntamiento",  color: 0x0a0a2a, rows: [18, 27], cols: [46, 53] },
  { id: "farm",            label: "Granja",        color: 0x1a1a08, rows: [23, 32], cols: [6, 17] },
  { id: "guard_post",      label: "Guardia",       color: 0x1a1a1a, rows: [30, 33], cols: [46, 53] },
  { id: "housing_north",   label: "Barrio Norte",  color: 0x3b2916, rows: [2, 10],  cols: [6, 41] },
  { id: "housing_south",   label: "Barrio Sur",    color: 0x3b2916, rows: [29, 42], cols: [8, 66] },
];
