import * as Phaser from "phaser";
import {
  TILE_SIZE,
  MAP_COLS,
  MAP_ROWS,
  TileType,
  TILE_COLORS,
  WALKABLE,
} from "../config";
import { buildVillageTilemap, ROOM_ZONES } from "../utils/tilemap";
import { useVillageStore } from "@/store/villageStore";
import { findPath, type GridPos } from "../utils/pathfinding";
import { createAgentTexture, SPRITE_SIZE, SPRITE_SCALE } from "../spriteFactory";
import type { Agent } from "@/types/agent";
import type { AgentRole } from "@/types/agent";

// ── Agent visual state ──────────────────────────────────────────────
type AgentState = {
  id: string;
  role: AgentRole | null;
  sprite: Phaser.GameObjects.Container;
  spriteImg: Phaser.GameObjects.Image;
  bubble: Phaser.GameObjects.Container | null;
  tilePos: GridPos;
  targetTile: GridPos | null;
  path: GridPos[];
  moving: boolean;
  color: number;
  accentColor: number;
};

// ── Events emitted to React ─────────────────────────────────────────
export const VILLAGE_EVENTS = {
  AGENT_MOVED: "agentMoved",
  AGENT_CLICKED: "agentClicked",
  TICK: "tick",
};

// ── Scene ────────────────────────────────────────────────────────────
export class VillageScene extends Phaser.Scene {
  private grid: TileType[][] = [];
  private tilesVersion = 0;
  private tileGraphics!: Phaser.GameObjects.Graphics;
  private agents: Map<string, AgentState> = new Map();
  private _agents: Agent[] = [];

  constructor() {
    super({ key: "VillageScene" });
  }

  // Called from React to update agent data
  setAgentData(agents: Agent[]) {
    this._agents = agents;

    if (this.sys.isActive()) {
      this.syncSpawnedAgents();
    }
  }

  // Called from React whenever the store's tile grid may have changed.
  syncTiles(tiles: TileType[][], version: number) {
    if (tiles.length === 0 || version === this.tilesVersion) {
      return;
    }
    this.grid = tiles;
    this.tilesVersion = version;

    if (this.sys.isActive()) {
      this.drawTilemap();
    }
  }

  // ── Lifecycle ──────────────────────────────────────────────────────
  preload() {}

  create() {
    const { tiles, tilesVersion } = useVillageStore.getState();
    if (tiles.length > 0) {
      this.grid = tiles;
      this.tilesVersion = tilesVersion;
    } else {
      this.grid = buildVillageTilemap();
      this.tilesVersion = 0;
    }

    this.tileGraphics = this.add.graphics();
    this.drawTilemap();
    this.drawRoomLabels();

    // Setup camera
    this.cameras.main.setBounds(0, 0, MAP_COLS * TILE_SIZE, MAP_ROWS * TILE_SIZE);
    this.frameVillageCamera();
    this.scale.on("resize", this.frameVillageCamera, this);

    // Enable drag-to-pan (mouse + touch)
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (p.isDown) {
        this.cameras.main.scrollX -= (p.x - p.prevPosition.x);
        this.cameras.main.scrollY -= (p.y - p.prevPosition.y);
      }
    });

    // Spawn agents with initial positions
    this.syncSpawnedAgents();
  }

  update() {
    // Animate agents along their paths
    this.agents.forEach((state) => {
      if (!state.moving && state.path.length > 0) {
        this.stepAgent(state);
      }
    });
  }

  private isWalkableTile(tile: GridPos) {
    return (
      tile.row >= 0 &&
      tile.row < MAP_ROWS &&
      tile.col >= 0 &&
      tile.col < MAP_COLS &&
      WALKABLE.has(this.grid[tile.row][tile.col])
    );
  }

  private frameVillageCamera() {
    const viewportWidth = this.scale.width || this.game.canvas.width;
    const viewportHeight = this.scale.height || this.game.canvas.height;
    const mapWidth = MAP_COLS * TILE_SIZE;
    const mapHeight = MAP_ROWS * TILE_SIZE;
    const zoom = Math.min(viewportWidth / mapWidth, viewportHeight / mapHeight, 1);

    this.cameras.main.setZoom(zoom);
    this.cameras.main.centerOn(mapWidth / 2, mapHeight / 2);
  }

  private isSameTile(a: GridPos, b: GridPos) {
    return a.row === b.row && a.col === b.col;
  }

  private isTileOccupied(tile: GridPos, ignoreId?: string) {
    for (const state of this.agents.values()) {
      if (state.id === ignoreId) continue;
      if (this.isSameTile(state.tilePos, tile)) {
        return true;
      }
    }

    return false;
  }

  private findNearestWalkableTile(tile: GridPos): GridPos {
    if (this.isWalkableTile(tile)) {
      return tile;
    }

    const maxRadius = Math.max(MAP_ROWS, MAP_COLS);

    for (let radius = 1; radius <= maxRadius; radius++) {
      const candidates: GridPos[] = [];

      for (let row = tile.row - radius; row <= tile.row + radius; row++) {
        for (let col = tile.col - radius; col <= tile.col + radius; col++) {
          const distance = Math.abs(row - tile.row) + Math.abs(col - tile.col);
          if (distance !== radius) continue;
          candidates.push({ row, col });
        }
      }

      const walkable = candidates.find((candidate) => this.isWalkableTile(candidate));
      if (walkable) {
        return walkable;
      }
    }

    return tile;
  }

  private findNearestAvailableTile(tile: GridPos, ignoreId?: string): GridPos {
    if (this.isWalkableTile(tile) && !this.isTileOccupied(tile, ignoreId)) {
      return tile;
    }

    const maxRadius = Math.max(MAP_ROWS, MAP_COLS);

    for (let radius = 1; radius <= maxRadius; radius++) {
      const candidates: GridPos[] = [];

      for (let row = tile.row - radius; row <= tile.row + radius; row++) {
        for (let col = tile.col - radius; col <= tile.col + radius; col++) {
          const distance = Math.abs(row - tile.row) + Math.abs(col - tile.col);
          if (distance !== radius) continue;
          candidates.push({ row, col });
        }
      }

      const available = candidates.find(
        (candidate) =>
          this.isWalkableTile(candidate) && !this.isTileOccupied(candidate, ignoreId)
      );
      if (available) {
        return available;
      }
    }

    return tile;
  }

  // ── Drawing ─────────────────────────────────────────────────────────
  private drawTilemap() {
    const g = this.tileGraphics;
    g.clear();

    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        const tile = this.grid[r][c];
        const color = TILE_COLORS[tile] ?? 0x000000;
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;

        g.fillStyle(color, 1);
        g.fillRect(x, y, TILE_SIZE, TILE_SIZE);

        // Subtle grid lines for floor tiles
        if (tile === TileType.FLOOR) {
          g.lineStyle(1, 0xffffff, 0.04);
          g.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
        }

        // Draw tile details
        this.drawTileDetail(g, tile, x, y);
      }
    }
  }

  private drawTileDetail(g: Phaser.GameObjects.Graphics, tile: TileType, x: number, y: number) {
    const TS = TILE_SIZE;
    switch (tile) {
      case TileType.MONITOR:
        g.fillStyle(0x00d4aa, 1);
        g.fillRect(x + 8, y + 6, TS - 16, TS - 16);
        g.fillStyle(0x00ff99, 0.6);
        g.fillRect(x + 10, y + 8, TS - 20, 4);
        g.fillRect(x + 10, y + 14, TS - 20, 2);
        break;
      case TileType.WINDOW:
        g.fillStyle(0x7ec8e3, 0.5);
        g.fillRect(x + 2, y + 2, TS - 4, TS - 4);
        g.lineStyle(2, 0xaee8f5, 0.9);
        g.strokeRect(x + 2, y + 2, TS - 4, TS - 4);
        g.lineStyle(1, 0xaee8f5, 0.5);
        g.lineBetween(x + TS / 2, y + 2, x + TS / 2, y + TS - 2);
        g.lineBetween(x + 2, y + TS / 2, x + TS - 2, y + TS / 2);
        break;
      case TileType.PLANT:
        g.fillStyle(0x2d6a2d, 1);
        g.fillCircle(x + TS / 2, y + TS / 2 - 4, 8);
        g.fillStyle(0x3d8a3d, 1);
        g.fillCircle(x + TS / 2 - 5, y + TS / 2, 5);
        g.fillCircle(x + TS / 2 + 5, y + TS / 2, 5);
        g.fillStyle(0x5a3e1e, 1);
        g.fillRect(x + TS / 2 - 2, y + TS / 2 + 4, 4, 6);
        break;
      case TileType.WHITEBOARD:
        g.fillStyle(0xe8e8e8, 1);
        g.fillRect(x + 2, y + 4, TS - 4, TS - 8);
        g.lineStyle(2, 0x888888, 1);
        g.strokeRect(x + 2, y + 4, TS - 4, TS - 8);
        // Lines on whiteboard
        g.lineStyle(1, 0x2255cc, 0.6);
        g.lineBetween(x + 6, y + 10, x + TS - 8, y + 12);
        g.lineBetween(x + 6, y + 16, x + TS - 12, y + 18);
        break;
      case TileType.COFFEE:
        g.fillStyle(0x6b3d2a, 1);
        g.fillRect(x + 6, y + 8, TS - 12, TS - 12);
        g.fillStyle(0x3d1f10, 1);
        g.fillRect(x + 8, y + 10, TS - 16, TS - 16);
        // Steam
        g.lineStyle(2, 0xcccccc, 0.5);
        g.lineBetween(x + TS / 2 - 3, y + 4, x + TS / 2 - 3, y + 8);
        g.lineBetween(x + TS / 2 + 3, y + 2, x + TS / 2 + 3, y + 7);
        break;
      case TileType.BOOKSHELF:
        g.fillStyle(0x5c4033, 1);
        g.fillRect(x + 2, y + 2, TS - 4, TS - 4);
        // Books
        const bookColors = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf1c40f, 0x9b59b6];
        for (let i = 0; i < 5; i++) {
          g.fillStyle(bookColors[i], 1);
          g.fillRect(x + 3 + i * 5, y + 6, 4, TS - 10);
        }
        break;
      case TileType.FORGE:
        g.fillStyle(0x2c1a0e, 1);
        g.fillRect(x + 3, y + 3, TS - 6, TS - 6);
        g.fillStyle(0x4f3118, 1);
        g.fillRect(x + 6, y + 7, TS - 12, TS - 14);
        g.fillStyle(0x767676, 1);
        g.fillRect(x + TS / 2 - 4, y + TS - 10, 8, 5);
        break;
      case TileType.FIRE:
        g.fillStyle(0x7a1f00, 0.9);
        g.fillCircle(x + TS / 2, y + TS / 2 + 1, 8);
        g.fillStyle(0xff7a1a, 1);
        g.fillTriangle(
          x + TS / 2,
          y + 6,
          x + TS / 2 - 7,
          y + TS - 7,
          x + TS / 2 + 7,
          y + TS - 7
        );
        g.fillStyle(0xffd24a, 0.9);
        g.fillTriangle(
          x + TS / 2,
          y + 10,
          x + TS / 2 - 4,
          y + TS - 10,
          x + TS / 2 + 4,
          y + TS - 10
        );
        break;
      case TileType.CROP:
      case TileType.CROP_DARK:
        g.lineStyle(2, tile === TileType.CROP ? 0xd8d85c : 0xa7a73a, 0.9);
        for (const offset of [7, 12, 17, 22]) {
          g.lineBetween(x + offset, y + TS - 4, x + offset - 1, y + 8);
        }
        break;
      case TileType.STALL:
        g.fillStyle(0x7c4c1d, 1);
        g.fillRect(x + 4, y + 20, TS - 8, 6);
        g.fillStyle(0xc44848, 1);
        g.fillRect(x + 3, y + 7, TS - 6, 6);
        g.fillStyle(0xe7c56d, 1);
        g.fillRect(x + 3, y + 13, TS - 6, 4);
        g.lineStyle(2, 0x5f3816, 1);
        g.lineBetween(x + 6, y + 17, x + 6, y + TS - 2);
        g.lineBetween(x + TS - 6, y + 17, x + TS - 6, y + TS - 2);
        break;
      case TileType.WELL:
        g.fillStyle(0x655e76, 1);
        g.fillCircle(x + TS / 2, y + TS / 2, 10);
        g.fillStyle(0x2b5d94, 1);
        g.fillCircle(x + TS / 2, y + TS / 2, 5);
        g.lineStyle(2, 0x8a835e, 1);
        g.lineBetween(x + 8, y + 9, x + 8, y + 3);
        g.lineBetween(x + TS - 8, y + 9, x + TS - 8, y + 3);
        g.lineBetween(x + 8, y + 5, x + TS - 8, y + 5);
        break;
      case TileType.ALTAR:
        g.fillStyle(0xd9d2b0, 1);
        g.fillRect(x + 6, y + 8, TS - 12, TS - 14);
        g.fillStyle(0xb7af8f, 1);
        g.fillRect(x + 10, y + 5, TS - 20, 4);
        g.fillStyle(0x9d925f, 0.9);
        g.fillRect(x + TS / 2 - 1, y + 10, 2, TS - 16);
        g.fillRect(x + TS / 2 - 5, y + 14, 10, 2);
        break;
      case TileType.POND:
      case TileType.WATER:
        g.lineStyle(2, 0x7fc4ea, 0.7);
        g.strokeCircle(x + 11, y + 12, 4);
        g.strokeCircle(x + 21, y + 19, 5);
        break;
      case TileType.FENCE:
        g.lineStyle(2, 0x6e5028, 1);
        g.lineBetween(x + 2, y + 10, x + TS - 2, y + 10);
        g.lineBetween(x + 2, y + 20, x + TS - 2, y + 20);
        g.lineBetween(x + 7, y + 6, x + 7, y + TS - 4);
        g.lineBetween(x + TS - 7, y + 6, x + TS - 7, y + TS - 4);
        break;
      case TileType.BARREL:
        g.fillStyle(0x704720, 1);
        g.fillEllipse(x + TS / 2, y + TS / 2, 14, 20);
        g.lineStyle(2, 0x39220f, 1);
        g.strokeEllipse(x + TS / 2, y + TS / 2, 14, 20);
        g.lineBetween(x + TS / 2 - 6, y + 12, x + TS / 2 + 6, y + 12);
        g.lineBetween(x + TS / 2 - 6, y + 20, x + TS / 2 + 6, y + 20);
        break;
      case TileType.BED:
        g.fillStyle(0xe2dfcf, 1);
        g.fillRect(x + 4, y + 5, TS - 8, TS - 10);
        g.fillStyle(0x6a86b8, 1);
        g.fillRect(x + 5, y + 12, TS - 10, TS - 8);
        g.fillStyle(0xf7f2e2, 1);
        g.fillRect(x + 6, y + 7, TS - 12, 5);
        break;
      case TileType.SIGN:
        g.fillStyle(0x8f6a33, 1);
        g.fillRect(x + 8, y + 8, TS - 16, 8);
        g.fillStyle(0x5e4020, 1);
        g.fillRect(x + TS / 2 - 2, y + 16, 4, 10);
        break;
      case TileType.FLOWER:
        g.fillStyle(0x2b8f46, 1);
        g.fillRect(x + TS / 2 - 1, y + 14, 2, 10);
        g.fillStyle(0xd85d93, 1);
        g.fillCircle(x + TS / 2, y + 12, 4);
        g.fillStyle(0xf0d070, 1);
        g.fillCircle(x + TS / 2, y + 12, 1.5);
        break;
      case TileType.TREE:
      case TileType.TREE_TOP:
        g.fillStyle(0x5f3816, 1);
        g.fillRect(x + TS / 2 - 2, y + TS / 2, 4, 10);
        g.fillStyle(tile === TileType.TREE ? 0x2f7a2f : 0x246324, 1);
        g.fillCircle(x + TS / 2, y + 11, 9);
        g.fillCircle(x + TS / 2 - 6, y + 14, 5);
        g.fillCircle(x + TS / 2 + 6, y + 14, 5);
        break;
      case TileType.COUCH:
        g.fillStyle(0x2d4a80, 1);
        g.fillRect(x + 2, y + 4, TS - 4, TS - 8);
        g.fillStyle(0x3d5a90, 1);
        g.fillRect(x + 4, y + 6, TS - 8, TS - 14);
        break;
      case TileType.LOCKER:
        g.fillStyle(0x4a4a60, 1);
        g.fillRect(x + 4, y + 2, TS - 8, TS - 4);
        g.lineStyle(1, 0x6a6a80, 1);
        g.strokeRect(x + 4, y + 2, TS - 8, TS - 4);
        g.fillStyle(0x888888, 1);
        g.fillCircle(x + TS / 2, y + TS / 2, 2);
        break;
    }
  }

  private drawRoomLabels() {
    for (const zone of ROOM_ZONES) {
      if (zone.showLabel === false) continue;
      const x = zone.cols[0] * TILE_SIZE + 8;
      const y = zone.rows[0] * TILE_SIZE + 8;
      this.add.text(x, y, zone.label.toUpperCase(), {
        fontSize: "9px",
        color: "#ffffff",
        fontFamily: "monospace",
      }).setAlpha(0.3);
    }
  }

  // ── Agent Spawning ──────────────────────────────────────────────────
  private syncSpawnedAgents() {
    this._agents.forEach((agent) => {
      if (!this.agents.has(agent.id)) {
        this.spawnAgent(agent);
      }
    });
  }

  private spawnAgent(agent: Agent) {
    const tilePos = this.findNearestAvailableTile(
      { row: agent.position.y, col: agent.position.x },
      agent.id
    );
    const x = tilePos.col * TILE_SIZE + TILE_SIZE / 2;
    const y = tilePos.row * TILE_SIZE + TILE_SIZE / 2;

    const color = parseInt(agent.color.replace("#", ""), 16);
    const accentColor = parseInt(agent.accentColor.replace("#", ""), 16);

    // Create pixel art texture
    const texKey = createAgentTexture(
      this,
      agent.id,
      agent.role,
      agent.color,
      agent.accentColor
    );

    // Shadow glow behind sprite
    const shadow = this.add.arc(0, 4, 10, 0, 360, false, color, 0.3);

    // Pixel art sprite
    const spriteImg = this.add.image(0, 0, texKey);
    spriteImg.setScale(SPRITE_SCALE);
    spriteImg.setOrigin(0.5, 0.75); // anchor at feet
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (spriteImg as any).setPixelArt?.(true); // Phaser 4 may support this

    // Name tag below
    const nameTag = this.add.text(0, 12, agent.name.split("-")[1] ?? agent.name, {
      fontSize: "7px",
      color: "#ffffff",
      fontFamily: "monospace",
      backgroundColor: "#00000099",
      padding: { left: 2, right: 2, top: 1, bottom: 1 },
    }).setOrigin(0.5, 0);

    const container = this.add.container(x, y, [shadow, spriteImg, nameTag]);
    container.setDepth(10);

    // Click / tap to select
    const hitW = SPRITE_SIZE * SPRITE_SCALE;
    const hitH = SPRITE_SIZE * SPRITE_SCALE;
    container.setSize(hitW, hitH);
    container.setInteractive();
    container.on("pointerdown", () => {
      this.events.emit(VILLAGE_EVENTS.AGENT_CLICKED, agent.id);
    });

    const state: AgentState = {
      id: agent.id,
      role: agent.role,
      sprite: container,
      spriteImg,
      bubble: null,
      tilePos,
      targetTile: tilePos,
      path: [],
      moving: false,
      color,
      accentColor,
    };

    this.agents.set(agent.id, state);
    return state;
  }

  // ── Movement ────────────────────────────────────────────────────────
  syncAgentState(agent: Agent) {
    const state = this.agents.get(agent.id);

    if (!state) {
      this.spawnAgent(agent);
      return;
    }

    if (state.role !== agent.role) {
      const texKey = createAgentTexture(
        this,
        agent.id,
        agent.role,
        agent.color,
        agent.accentColor
      );
      state.spriteImg.setTexture(texKey);
      state.role = agent.role;
    }

    const start = this.findNearestAvailableTile(
      this.findNearestWalkableTile(state.tilePos),
      state.id
    );
    if (start.row !== state.tilePos.row || start.col !== state.tilePos.col) {
      state.tilePos = start;
      state.sprite.setPosition(
        start.col * TILE_SIZE + TILE_SIZE / 2,
        start.row * TILE_SIZE + TILE_SIZE / 2
      );
    }

    const target = agent.targetPosition ?? agent.position;
    const goal = this.findNearestAvailableTile(
      this.findNearestWalkableTile({ row: target.y, col: target.x }),
      state.id
    );
    const alreadyTargetingGoal =
      state.targetTile?.row === goal.row &&
      state.targetTile?.col === goal.col;

    if (
      alreadyTargetingGoal &&
      state.tilePos.row === goal.row &&
      state.tilePos.col === goal.col &&
      state.path.length === 0
    ) {
      return;
    }

    state.targetTile = goal;

    if (this.isSameTile(state.tilePos, goal)) {
      state.path = [];
      return;
    }

    const path = findPath(this.grid, state.tilePos, goal);
    if (path.length > 0) {
      state.path = path;
      return;
    }

    state.tilePos = goal;
    state.path = [];
    state.sprite.setPosition(
      goal.col * TILE_SIZE + TILE_SIZE / 2,
      goal.row * TILE_SIZE + TILE_SIZE / 2
    );
  }

  private stepAgent(state: AgentState) {
    const next = state.path[0];
    if (!next) return;

    state.path.shift();

    state.moving = true;
    state.tilePos = next;

    const tx = next.col * TILE_SIZE + TILE_SIZE / 2;
    const ty = next.row * TILE_SIZE + TILE_SIZE / 2;

    this.tweens.add({
      targets: state.sprite,
      x: tx,
      y: ty,
      duration: 120,
      ease: "Linear",
      onComplete: () => {
        state.moving = false;
        if (state.path.length === 0) {
          state.targetTile = state.tilePos;
        }
        this.events.emit(VILLAGE_EVENTS.AGENT_MOVED, state.id, state.tilePos);
      },
    });
  }

  // ── Speech bubbles ──────────────────────────────────────────────────
  showSpeech(agentId: string, text: string, durationMs = 3000) {
    const state = this.agents.get(agentId);
    if (!state) return;

    this.clearSpeech(agentId);

    const bg = this.add.graphics();
    const padding = 8;
    const maxWidth = 140;
    const textObj = this.add.text(padding, padding, text, {
      fontSize: "9px",
      color: "#ffffff",
      fontFamily: "monospace",
      wordWrap: { width: maxWidth - padding * 2 },
    });

    const w = Math.min(textObj.width + padding * 2, maxWidth);
    const h = textObj.height + padding * 2;

    bg.fillStyle(0x000000, 0.85);
    bg.fillRoundedRect(0, 0, w, h, 6);
    bg.lineStyle(1, 0xffffff, 0.3);
    bg.strokeRoundedRect(0, 0, w, h, 6);

    const bubble = this.add.container(
      state.sprite.x - w / 2,
      state.sprite.y - h - 20,
      [bg, textObj]
    );
    bubble.setDepth(20);
    state.bubble = bubble;

    this.time.delayedCall(durationMs, () => this.clearSpeech(agentId));
  }

  private clearSpeech(agentId: string) {
    const state = this.agents.get(agentId);
    if (!state?.bubble) return;
    state.bubble.destroy();
    state.bubble = null;
  }

  // ── Status highlight ─────────────────────────────────────────────────
  setAgentStatus(agentId: string, status: string) {
    const state = this.agents.get(agentId);
    if (!state) return;

    // Tint the sprite to signal status
    const tint =
      status === "thinking" ? 0xffee44 :
      status === "chatting" ? 0x44ff88 :
      0xffffff;

    state.spriteImg.setTint(tint);

    if (status === "thinking") {
      this.tweens.add({
        targets: state.spriteImg,
        scaleX: SPRITE_SCALE * 1.15,
        scaleY: SPRITE_SCALE * 1.15,
        duration: 350,
        yoyo: true,
        repeat: 3,
      });
    }
  }

  // ── External API ─────────────────────────────────────────────────────
  panToAgent(agentId: string) {
    const state = this.agents.get(agentId);
    if (!state) return;
    this.cameras.main.pan(
      state.sprite.x,
      state.sprite.y,
      600,
      "Power2"
    );
  }
}
