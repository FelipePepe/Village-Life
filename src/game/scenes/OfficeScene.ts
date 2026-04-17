import * as Phaser from "phaser";
import {
  TILE_SIZE,
  MAP_COLS,
  MAP_ROWS,
  TileType,
  TILE_COLORS,
  WALKABLE,
} from "../config";
import { buildOfficeTilemap, ROOM_ZONES } from "../utils/tilemap";
import { findPath, randomTileInZone, type GridPos } from "../utils/pathfinding";
import { createAgentTexture, SPRITE_SIZE, SPRITE_SCALE } from "../spriteFactory";
import type { Agent } from "@/types/agent";
import type { AgentRole } from "@/types/agent";

// ── Agent visual state ──────────────────────────────────────────────
type AgentState = {
  id: string;
  sprite: Phaser.GameObjects.Container;
  spriteImg: Phaser.GameObjects.Image;
  bubble: Phaser.GameObjects.Container | null;
  tilePos: GridPos;
  path: GridPos[];
  moving: boolean;
  color: number;
  accentColor: number;
};

// ── Events emitted to React ─────────────────────────────────────────
export const OFFICE_EVENTS = {
  AGENT_MOVED: "agentMoved",
  AGENT_CLICKED: "agentClicked",
  TICK: "tick",
};

// ── Scene ────────────────────────────────────────────────────────────
export class OfficeScene extends Phaser.Scene {
  private grid: TileType[][] = [];
  private tileGraphics!: Phaser.GameObjects.Graphics;
  private agents: Map<string, AgentState> = new Map();
  private tickTimer = 0;
  private tickInterval = 4000; // ms between agent decisions
  private _agents: Agent[] = [];

  constructor() {
    super({ key: "OfficeScene" });
  }

  // Called from React to update agent data
  setAgentData(agents: Agent[]) {
    this._agents = agents;
  }

  // ── Lifecycle ──────────────────────────────────────────────────────
  preload() {}

  create() {
    this.grid = buildOfficeTilemap();

    this.tileGraphics = this.add.graphics();
    this.drawTilemap();
    this.drawRoomLabels();

    // Setup camera
    this.cameras.main.setBounds(0, 0, MAP_COLS * TILE_SIZE, MAP_ROWS * TILE_SIZE);
    this.cameras.main.setZoom(1);

    // Enable drag-to-pan (mouse + touch)
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (p.isDown) {
        this.cameras.main.scrollX -= (p.x - p.prevPosition.x);
        this.cameras.main.scrollY -= (p.y - p.prevPosition.y);
      }
    });

    // Spawn agents with initial positions
    this._agents.forEach((a, i) => this.spawnAgent(a, i));
  }

  update(_time: number, delta: number) {
    this.tickTimer += delta;
    if (this.tickTimer >= this.tickInterval) {
      this.tickTimer = 0;
      this.onTick();
    }

    // Animate agents along their paths
    this.agents.forEach((state) => {
      if (!state.moving && state.path.length > 0) {
        this.stepAgent(state);
      }
    });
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
  private spawnAgent(agent: Agent, index: number) {
    const defaultPositions: GridPos[] = [
      { row:  4, col: 31 }, // orchestrator — table 1, left
      { row:  3, col: 35 }, // explore      — table 1, right
      { row:  6, col: 31 }, // spec         — between tables, left
      { row:  7, col: 35 }, // design       — table 2, right
      { row:  9, col: 31 }, // apply        — between tables, left
      { row: 10, col: 35 }, // verify       — table 3, right
      { row: 12, col: 31 }, // archive      — table 3, left
    ];

    const tilePos = defaultPositions[index] ?? { row: 2 + index, col: 2 };
    const x = tilePos.col * TILE_SIZE + TILE_SIZE / 2;
    const y = tilePos.row * TILE_SIZE + TILE_SIZE / 2;

    const color = parseInt(agent.color.replace("#", ""), 16);
    const accentColor = parseInt(agent.accentColor.replace("#", ""), 16);

    // Create pixel art texture
    const texKey = createAgentTexture(this, agent.id as AgentRole, agent.color, agent.accentColor);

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
      this.events.emit(OFFICE_EVENTS.AGENT_CLICKED, agent.id);
    });

    const state: AgentState = {
      id: agent.id,
      sprite: container,
      spriteImg,
      bubble: null,
      tilePos,
      path: [],
      moving: false,
      color,
      accentColor,
    };

    this.agents.set(agent.id, state);
    return state;
  }

  // ── Movement ────────────────────────────────────────────────────────
  private onTick() {
    this.events.emit(OFFICE_EVENTS.TICK);

    this.agents.forEach((state) => {
      if (state.moving || state.path.length > 0) return;

      // Pick a random room to wander to
      const zone = ROOM_ZONES[Math.floor(Math.random() * ROOM_ZONES.length)];
      const goal = randomTileInZone(
        this.grid,
        zone.rows[0],
        zone.rows[1],
        zone.cols[0],
        zone.cols[1]
      );
      if (!goal) return;

      const path = findPath(this.grid, state.tilePos, goal);
      if (path.length > 0) {
        state.path = path;
      }
    });
  }

  private stepAgent(state: AgentState) {
    const next = state.path.shift();
    if (!next) return;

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
        this.events.emit(OFFICE_EVENTS.AGENT_MOVED, state.id, state.tilePos);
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
