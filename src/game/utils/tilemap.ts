import { MAP_COLS, MAP_ROWS, TileType as T } from "../config";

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

export function buildVillageTilemap(): T[][] {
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
  fill(grid, 14, 6, 2, 35, T.PATH);   // horizontal main road
  fill(grid, 1, 18, MAP_ROWS - 2, 2, T.PATH); // vertical main road

  // ── PLAZA CENTRAL (rows 12-17, cols 14-23) ────────────────────────
  fill(grid, 12, 14, 6, 10, T.FLOOR);
  fill(grid, 14, 18, 2, 2, T.WELL);
  for (const [r, c] of [[13,17],[13,20],[16,17],[16,20],[13,18],[16,19]] as [number,number][])
    set_(grid, r, c, T.FLOWER);
  fill(grid, 12, 15, 1, 2, T.TABLE);
  fill(grid, 12, 21, 1, 2, T.TABLE);
  fill(grid, 17, 15, 1, 2, T.TABLE);
  fill(grid, 17, 21, 1, 2, T.TABLE);

  // ── TAVERN (rows 1-11, cols 6-15) ─────────────────────────────────
  fill(grid, 1, 6, 12, 10, T.WALL);
  fill(grid, 2, 7, 10, 8, T.WOOD_FLOOR);
  set_(grid, 12, 10, T.DOOR); set_(grid, 12, 11, T.DOOR);
  set_(grid, 6, 6, T.DOOR);
  set_(grid, 1, 8, T.WINDOW); set_(grid, 1, 12, T.WINDOW);
  set_(grid, 5, 6, T.WINDOW); set_(grid, 9, 6, T.WINDOW);
  fill(grid, 2, 8, 1, 5, T.CHAIR);    // bar counter (repurposed)
  fill(grid, 4, 8, 2, 2, T.TABLE); fill(grid, 4, 12, 2, 2, T.TABLE);
  fill(grid, 7, 8, 2, 2, T.TABLE); fill(grid, 7, 12, 2, 2, T.TABLE);
  set_(grid, 2, 14, T.BARREL); set_(grid, 3, 14, T.BARREL);
  set_(grid, 1, 10, T.SIGN);

  // ── CHURCH (rows 1-11, cols 20-31) ────────────────────────────────
  fill(grid, 1, 20, 12, 12, T.WALL);
  fill(grid, 2, 21, 10, 10, T.FLOOR);
  fill(grid, 2, 24, 3, 4, T.ALTAR);
  fill(grid, 5, 22, 1, 3, T.BOOKSHELF); fill(grid, 5, 27, 1, 3, T.BOOKSHELF);
  fill(grid, 7, 22, 1, 3, T.BOOKSHELF); fill(grid, 7, 27, 1, 3, T.BOOKSHELF);
  fill(grid, 9, 22, 1, 3, T.BOOKSHELF); fill(grid, 9, 27, 1, 3, T.BOOKSHELF);
  set_(grid, 12, 25, T.DOOR); set_(grid, 12, 26, T.DOOR);
  for (const c of [22, 29]) { set_(grid, 3, c, T.WINDOW); set_(grid, 7, c, T.WINDOW); }
  fill(grid, 1, 20, 3, 2, T.WALL); fill(grid, 1, 30, 3, 2, T.WALL);

  // ── BLACKSMITH (rows 1-11, cols 33-41) ────────────────────────────
  fill(grid, 1, 33, 10, 8, T.WALL);
  fill(grid, 2, 34, 8, 6, T.FLOOR);
  fill(grid, 2, 35, 2, 3, T.FORGE);
  set_(grid, 2, 36, T.FIRE); set_(grid, 3, 36, T.FIRE);
  set_(grid, 5, 36, T.TABLE);
  fill(grid, 2, 40, 5, 1, T.BOOKSHELF);
  set_(grid, 10, 37, T.DOOR);
  set_(grid, 5, 33, T.WINDOW); set_(grid, 5, 40, T.WINDOW);
  set_(grid, 2, 34, T.BARREL); set_(grid, 3, 34, T.BARREL);

  // ── MARKET STALLS (rows 19-24, cols 14-30) ────────────────────────
  fill(grid, 19, 14, 5, 17, T.DIRT);
  for (const c of [15, 19, 23, 27]) {
    fill(grid, 19, c, 1, 4, T.STALL);
    fill(grid, 20, c, 1, 4, T.CHAIR);   // counter
    fill(grid, 21, c, 2, 4, T.WOOD_FLOOR);
  }
  fill(grid, 23, 14, 1, 17, T.PATH);

  // ── FARM LEFT (rows 19-30, cols 6-8) ──────────────────────────────
  fill(grid, 19, 6, 12, 3, T.DIRT);
  for (let r = 19; r < 31; r += 2) fill(grid, r, 6, 1, 3, T.CROP);
  for (let r = 20; r < 31; r += 2) fill(grid, r, 6, 1, 3, T.CROP_DARK);
  fill(grid, 23, 6, 1, 3, T.PATH);
  fill(grid, 27, 6, 1, 3, T.PATH);
  for (let c = 6; c < 9; c++) set_(grid, 18, c, T.FENCE);
  for (let r = 19; r < 31; r++) set_(grid, r, 9, T.FENCE);

  // ── FARM RIGHT (rows 19-30, cols 31-41) ───────────────────────────
  fill(grid, 19, 31, 12, 10, T.DIRT);
  for (let r = 19; r < 31; r += 2) fill(grid, r, 32, 1, 8, T.CROP);
  for (let r = 20; r < 31; r += 2) fill(grid, r, 32, 1, 8, T.CROP_DARK);
  fill(grid, 23, 32, 1, 8, T.PATH);
  fill(grid, 27, 32, 1, 8, T.PATH);
  for (let c = 31; c < 41; c++) set_(grid, 18, c, T.FENCE);
  for (let r = 19; r < 31; r++) set_(grid, r, 31, T.FENCE);
  // Gate connecting the eastern fields and civic buildings back to the market road.
  set_(grid, 23, 31, T.PATH);

  // ── INN (rows 16-24, cols 6-13) ───────────────────────────────────
  fill(grid, 16, 6, 9, 8, T.WALL);
  fill(grid, 17, 7, 7, 6, T.WOOD_FLOOR);
  fill(grid, 17, 8, 2, 2, T.BED); fill(grid, 17, 11, 2, 2, T.BED);
  fill(grid, 20, 8, 2, 2, T.BED); fill(grid, 20, 11, 2, 2, T.BED);
  set_(grid, 24, 10, T.DOOR);
  set_(grid, 23, 13, T.DOOR);
  set_(grid, 16, 8, T.WINDOW); set_(grid, 16, 12, T.WINDOW);

  // ── TOWN HALL (rows 16-26, cols 33-41) ────────────────────────────
  fill(grid, 16, 33, 11, 8, T.WALL);
  fill(grid, 17, 34, 9, 6, T.FLOOR);
  fill(grid, 19, 35, 3, 4, T.TABLE);
  fill(grid, 17, 36, 1, 2, T.ALTAR);
  fill(grid, 17, 34, 4, 1, T.BOOKSHELF);
  fill(grid, 17, 39, 4, 1, T.BOOKSHELF);
  // South exit was blocked by the guard post footprint; the west wall opens onto walkable farmland.
  set_(grid, 23, 33, T.DOOR);
  for (const c of [35, 38]) set_(grid, 16, c, T.WINDOW);

  // ── GUARD POST (rows 27-30, cols 33-41) ───────────────────────────
  fill(grid, 27, 33, 4, 8, T.WALL);
  fill(grid, 28, 34, 2, 6, T.FLOOR);
  set_(grid, 29, 33, T.DOOR);
  fill(grid, 28, 39, 2, 1, T.BOOKSHELF);

  // ── POND (rows 25-30, cols 14-20) ─────────────────────────────────
  for (let c = 14; c <= 20; c++) { set_(grid, 25, c, T.WATER); set_(grid, 30, c, T.WATER); }
  for (let r = 25; r <= 30; r++) { set_(grid, r, 14, T.WATER); set_(grid, r, 20, T.WATER); }
  fill(grid, 26, 15, 4, 5, T.POND);

  return grid;
}

// Keep old export name as alias so OfficeScene.ts still compiles
export const buildOfficeTilemap = buildVillageTilemap;

export type RoomZone = {
  id: string;
  label: string;
  color: number;
  rows: [number, number];
  cols: [number, number];
  showLabel?: boolean;
};

export const ROOM_ZONES: RoomZone[] = [
  { id: "forest",          label: "Bosque",       color: 0x1e4a1e, rows: [1, 30],  cols: [1,  5]  },
  { id: "tavern",          label: "Taberna",       color: 0x3a1a0a, rows: [1, 11],  cols: [6,  15] },
  { id: "church",          label: "Iglesia",       color: 0x2a2a3a, rows: [1, 11],  cols: [20, 31] },
  { id: "blacksmith_shop", label: "Herrería",      color: 0x2a1a08, rows: [1, 11],  cols: [33, 41] },
  { id: "plaza",           label: "Plaza",         color: 0x2a2a2a, rows: [12, 17], cols: [14, 23] },
  { id: "inn",             label: "Posada",        color: 0x1a1a2a, rows: [16, 24], cols: [6,  13] },
  { id: "market",          label: "Mercado",       color: 0x2a1e08, rows: [19, 24], cols: [14, 30] },
  { id: "town_hall",       label: "Ayuntamiento",  color: 0x0a0a2a, rows: [16, 26], cols: [33, 41] },
  { id: "farm",            label: "Granja",        color: 0x1a1a08, rows: [19, 30], cols: [1,  8]  },
  { id: "farm",            label: "Granja",        color: 0x1a1a08, rows: [19, 30], cols: [31, 32], showLabel: false },
  { id: "guard_post",      label: "Guardia",       color: 0x1a1a1a, rows: [27, 30], cols: [33, 41] },
];
