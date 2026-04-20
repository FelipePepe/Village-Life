import type Phaser from "phaser";
import type { AgentId, AgentRole } from "@/types/agent";

// ── Palette ───────────────────────────────────────────────────────────
const SK = "#f5c09a"; // skin
const SS = "#d4956e"; // skin shadow
const HR = "#2d1b0e"; // hair / dark
const EY = "#111122"; // eye
const WH = "#ffffff"; // white
const MO = "#b06040"; // mouth
const PN = "#2d3748"; // pants
const SH = "#111111"; // shoes
const GD = "#ffd700"; // gold (crown)
const RD = "#cc3333"; // red gem
const BR = "#8b5a2b"; // brown leather
const GY = "#9a9a9a"; // grey metal

// __ = transparent
const __ = null;

type C = string | null;

// ── Base 16×16 character (RPG front-facing) ────────────────────────────
// Columns 0-15, Rows 0-15
// P = primary color (agent), A = accent color
// All P/A values are replaced at draw time
const BASE: C[][] = [
  [__,__,__,__,HR,HR,HR,HR,HR,HR,HR,HR,__,__,__,__], // 0
  [__,__,__,HR,HR,HR,HR,HR,HR,HR,HR,HR,HR,__,__,__], // 1
  [__,__,HR,HR,SK,SK,SK,SK,SK,SK,SK,SK,HR,HR,__,__], // 2
  [__,__,HR,SK,SK,EY,EY,SK,SK,EY,EY,SK,SK,HR,__,__], // 3
  [__,__,HR,SK,SK,EY,WH,SK,SK,EY,WH,SK,SK,HR,__,__], // 4
  [__,__,HR,SK,SK,SK,SK,SK,SK,SK,SK,SK,SK,HR,__,__], // 5
  [__,__,HR,SK,SS,SK,MO,SK,SK,MO,SK,SS,SK,HR,__,__], // 6
  [__,__,__,HR,SK,SK,SK,SK,SK,SK,SK,SK,HR,__,__,__], // 7
  [__,__,__,__,"P","P","P","P","P","P","P","P",__,__,__,__], // 8 collar
  [__,__,"A","A","A","A","P","P","P","P","A","A","A","A",__,__], // 9
  [__,__,"A","A","A","A","P","P","P","P","A","A","A","A",__,__], // 10
  [__,__,SK,"A","A","P","P","P","P","P","P","A","A",SK,__,__], // 11
  [__,__,__,__,PN,PN,PN,PN,PN,PN,PN,PN,__,__,__,__], // 12
  [__,__,__,__,PN,PN,__,__,__,__,PN,PN,__,__,__,__], // 13
  [__,__,__,__,SH,SH,__,__,__,__,SH,SH,__,__,__,__], // 14
  [__,__,__,__,__,__,__,__,__,__,__,__,__,__,__,__], // 15
];

// ── Role accessories — [col, row, color] overlaid on the base ──────────
const ACCESSORIES: Record<AgentRole, [number, number, C][]> = {
  blacksmith: [
    // Leather apron over shirt
    [5,8,BR],[6,8,BR],[7,8,BR],[8,8,BR],[9,8,BR],[10,8,BR],
    [5,9,BR],[6,9,BR],[9,9,BR],[10,9,BR],
    [5,10,BR],[6,10,BR],[9,10,BR],[10,10,BR],
    // Hammer in right hand
    [11,9,GY],[12,8,GY],[13,7,GY],[11,10,GY],
  ],
  innkeeper: [
    // Headscarf
    [3,0,WH],[4,0,WH],[5,0,WH],[6,0,WH],[7,0,WH],[8,0,WH],[9,0,WH],[10,0,WH],[11,0,WH],[12,0,WH],
    [3,1,WH],[12,1,WH],
    // Mug
    [11,10,GY],[12,10,GY],[13,10,GY],[11,11,GY],[13,11,GY],[11,12,GY],[12,12,GY],[13,12,GY],
  ],
  farmer: [
    // Straw hat
    [4,0,"#dcbe64"],[5,0,"#dcbe64"],[6,0,"#dcbe64"],[7,0,"#dcbe64"],[8,0,"#dcbe64"],[9,0,"#dcbe64"],[10,0,"#dcbe64"],
    [2,1,"#dcbe64"],[3,1,"#dcbe64"],[11,1,"#dcbe64"],[12,1,"#dcbe64"],
    // Pitchfork
    [11,8,BR],[11,9,BR],[11,10,BR],[11,11,BR],[11,12,BR],[11,13,BR],
    [10,8,GY],[12,8,GY],[10,9,GY],[12,9,GY],
  ],
  guard: [
    // Helmet
    [4,0,GY],[5,0,GY],[6,0,GY],[7,0,GY],[8,0,GY],[9,0,GY],[10,0,GY],
    [3,1,GY],[11,1,GY],[4,2,GY],[10,2,GY],
    // Nose guard
    [7,3,GY],[7,4,GY],[7,5,GY],
    // Sword
    [12,8,GY],[12,9,GY],[12,10,GY],[12,11,GY],[12,12,GY],
    [11,10,BR],[13,10,BR],
  ],
  merchant: [
    // Fancy hat
    [4,0,"P"],[5,0,"P"],[6,0,"P"],[7,0,"P"],[8,0,"P"],[9,0,"P"],[10,0,"P"],
    [3,1,"P"],[11,1,"P"],
    // Feather
    [11,0,WH],[12,0,WH],
    // Coin purse
    [6,12,GD],[7,12,GD],[8,12,GD],[6,13,GD],[7,13,GD],[8,13,GD],
  ],
  healer: [
    // Hood
    [3,0,"P"],[4,0,"P"],[5,0,"P"],[6,0,"P"],[7,0,"P"],[8,0,"P"],[9,0,"P"],[10,0,"P"],[11,0,"P"],
    [2,1,"P"],[12,1,"P"],[2,2,"P"],[12,2,"P"],[2,5,"P"],[12,5,"P"],
    // Cross on shirt
    [7,9,WH],[7,10,WH],[7,11,WH],[6,10,WH],[8,10,WH],
  ],
  mayor: [
    // Crown
    [5,0,GD],[7,0,GD],[9,0,GD],
    [4,1,GD],[6,1,GD],[8,1,GD],[10,1,GD],[5,1,GD],[11,1,GD],
    [5,0,RD],[9,0,RD],
    // Ermine collar
    [4,8,WH],[5,8,WH],[10,8,WH],[11,8,WH],
    // Staff
    [13,7,GD],[13,8,GD],[13,9,GD],[13,10,GD],[13,11,GD],[13,12,GD],[13,13,GD],
    [12,7,GD],[14,7,GD],
  ],
  baker: [
    // Chef hat
    [5,0,WH],[6,0,WH],[7,0,WH],[8,0,WH],[9,0,WH],[10,0,WH],
    [4,1,WH],[11,1,WH],[4,2,WH],[11,2,WH],
    // Apron
    [6,9,WH],[7,9,WH],[8,9,WH],[9,9,WH],[6,10,WH],[9,10,WH],[6,11,WH],[7,11,WH],[8,11,WH],[9,11,WH],
    // Bread loaf
    [10,11,"#d26010"],[11,11,"#d26010"],[12,11,"#d26010"],
    [10,12,"#d26010"],[11,12,"#d26010"],[12,12,"#d26010"],
  ],
  priest: [
    // Tonsure (bald)
    [5,0,SK],[6,0,SK],[7,0,SK],[8,0,SK],[9,0,SK],[10,0,SK],
    // Cross on robe
    [7,9,GD],[7,10,GD],[7,11,GD],[6,10,GD],[8,10,GD],
    // Book
    [10,9,"#dcd8c0"],[11,9,"#dcd8c0"],[10,10,"#dcd8c0"],[11,10,"#dcd8c0"],
    [10,11,"#dcd8c0"],[11,11,"#dcd8c0"],
  ],
  hunter: [
    // Ranger hood
    [4,0,"P"],[5,0,"P"],[6,0,"P"],[7,0,"P"],[8,0,"P"],[9,0,"P"],[10,0,"P"],
    [3,1,"P"],[11,1,"P"],[3,2,"P"],[11,2,"P"],
    // Quiver on back
    [13,8,BR],[13,9,BR],[13,10,BR],[13,11,BR],
    [12,8,"A"],[12,9,"A"],
    // Bow
    [2,8,BR],[2,9,BR],[2,10,BR],[2,11,BR],[2,12,BR],
    [3,7,BR],[3,13,BR],
  ],
  villager: [
    // Light hooded cloak
    [4,0,"A"],[5,0,"A"],[6,0,"A"],[7,0,"A"],[8,0,"A"],[9,0,"A"],[10,0,"A"],
    [3,1,"A"],[11,1,"A"],[3,2,"A"],[11,2,"A"],
    // Satchel
    [10,10,BR],[11,10,BR],[12,10,BR],[10,11,BR],[12,11,BR],[10,12,BR],[11,12,BR],[12,12,BR],
  ],
};

// ── Factory ────────────────────────────────────────────────────────────
export const SPRITE_SIZE = 16;
export const SPRITE_SCALE = 2.5;

export function createAgentTexture(
  scene: Phaser.Scene,
  agentId: AgentId,
  role: AgentRole | null,
  primaryColor: string,
  accentColor: string
): string {
  const key = `agent-sprite-${agentId}-${role ?? "none"}`;

  if (scene.textures.exists(key)) return key;

  const tex = scene.textures.createCanvas(key, SPRITE_SIZE, SPRITE_SIZE);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ctx = (tex as any).getContext() as CanvasRenderingContext2D;

  ctx.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  ctx.imageSmoothingEnabled = false;

  // Draw base
  for (let row = 0; row < BASE.length; row++) {
    for (let col = 0; col < BASE[row].length; col++) {
      const c = BASE[row][col];
      if (!c) continue;
      ctx.fillStyle = c === "P" ? primaryColor : c === "A" ? accentColor : c;
      ctx.fillRect(col, row, 1, 1);
    }
  }

  // Draw role accessory (only if a role has been chosen)
  const acc = role ? ACCESSORIES[role] ?? [] : [];
  for (const [col, row, c] of acc) {
    if (!c) continue;
    ctx.fillStyle = c === "A" ? accentColor : c === "P" ? primaryColor : c;
    ctx.fillRect(col, row, 1, 1);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (tex as any).refresh();

  return key;
}
