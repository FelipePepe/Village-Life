import { TileType, MAP_ROWS, MAP_COLS } from "@/game/config";
import type { Building } from "@/types/world";

type TileMutation = { dr: number; dc: number; tile: TileType };

// House: 6 wide × 6 tall (wall border rows 0-4, door at row 5)
const HOUSE_TEMPLATE: TileMutation[] = [
  // Wall border (5 rows × 6 cols)
  ...Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 6 }, (_, c) => ({ dr: r, dc: c, tile: TileType.WALL }))
  ).flat(),
  // Wood floor interior (3 rows × 4 cols)
  ...Array.from({ length: 3 }, (_, r) =>
    Array.from({ length: 4 }, (_, c) => ({ dr: r + 1, dc: c + 1, tile: TileType.WOOD_FLOOR }))
  ).flat(),
  // Windows
  { dr: 0, dc: 2, tile: TileType.WINDOW },
  { dr: 0, dc: 4, tile: TileType.WINDOW },
  // Doors (south of wall)
  { dr: 5, dc: 2, tile: TileType.DOOR },
  { dr: 5, dc: 3, tile: TileType.DOOR },
  // Bed and table
  { dr: 2, dc: 2, tile: TileType.BED },
  { dr: 2, dc: 3, tile: TileType.BED },
  { dr: 3, dc: 4, tile: TileType.TABLE },
];

// Cottage: 6 wide × 5 tall (wall border rows 0-3, door at row 4)
const COTTAGE_TEMPLATE: TileMutation[] = [
  // Wall border (4 rows × 6 cols)
  ...Array.from({ length: 4 }, (_, r) =>
    Array.from({ length: 6 }, (_, c) => ({ dr: r, dc: c, tile: TileType.WALL }))
  ).flat(),
  // Wood floor interior (2 rows × 4 cols)
  ...Array.from({ length: 2 }, (_, r) =>
    Array.from({ length: 4 }, (_, c) => ({ dr: r + 1, dc: c + 1, tile: TileType.WOOD_FLOOR }))
  ).flat(),
  // Windows
  { dr: 0, dc: 2, tile: TileType.WINDOW },
  { dr: 0, dc: 4, tile: TileType.WINDOW },
  // Doors
  { dr: 4, dc: 2, tile: TileType.DOOR },
  { dr: 4, dc: 3, tile: TileType.DOOR },
  // Bed
  { dr: 1, dc: 2, tile: TileType.BED },
  { dr: 1, dc: 3, tile: TileType.BED },
];

export type BuildingKind = Building["kind"];

const TEMPLATES: Partial<Record<BuildingKind, TileMutation[]>> = {
  house: HOUSE_TEMPLATE,
  cottage: COTTAGE_TEMPLATE,
};

export function rasterizeBuilding(building: Building, tiles: TileType[][]): void {
  const template = TEMPLATES[building.kind];
  if (!template) return;

  const originRow = building.position.y;
  const originCol = building.position.x;

  for (const { dr, dc, tile } of template) {
    const row = originRow + dr;
    const col = originCol + dc;
    if (row >= 0 && row < MAP_ROWS && col >= 0 && col < MAP_COLS) {
      tiles[row][col] = tile;
    }
  }
}

export function buildingFootprintDimensions(kind: BuildingKind): { rows: number; cols: number } {
  switch (kind) {
    case "house": return { rows: 6, cols: 6 };
    case "cottage": return { rows: 5, cols: 6 };
    default: return { rows: 4, cols: 6 };
  }
}

export const HOUSE_WOOD_COST = 8;
export const HOUSE_LABOR_TICKS = 10;
export const COTTAGE_WOOD_COST = 5;
export const COTTAGE_LABOR_TICKS = 7;

export function woodCostForKind(kind: BuildingKind): number {
  return kind === "cottage" ? COTTAGE_WOOD_COST : HOUSE_WOOD_COST;
}

export function laborTicksForKind(kind: BuildingKind): number {
  return kind === "cottage" ? COTTAGE_LABOR_TICKS : HOUSE_LABOR_TICKS;
}
