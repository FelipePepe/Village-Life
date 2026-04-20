"use client";

import { useEffect, useRef, useState } from "react";
import type Phaser from "phaser";
import { VILLAGE_EVENTS } from "./scenes/VillageScene";
import { useVillageStore } from "@/store/villageStore";
import { ROOM_ZONES } from "./utils/tilemap";
import type { RoomId } from "@/types/agent";

function getRoomForTile(x: number, y: number): RoomId | null {
  const zone = ROOM_ZONES.find((entry) =>
    y >= entry.rows[0] &&
    y <= entry.rows[1] &&
    x >= entry.cols[0] &&
    x <= entry.cols[1]
  );

  return (zone?.id as RoomId | undefined) ?? null;
}

type Props = {
  onAgentClick?: (agentId: string) => void;
};

export function PhaserGame({ onAgentClick }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<import("./scenes/VillageScene").VillageScene | null>(null);
  const [ready, setReady] = useState(false);

  const agents = useVillageStore((s) => s.agents);
  const [initError, setInitError] = useState<string | null>(null);

  // ── Mount the Phaser game ─────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    const containerEl = containerRef.current;
    let game: Phaser.Game;
    let readyTimeout: ReturnType<typeof setTimeout>;
    let cancelled = false;

    async function init() {
      try {
        const Phaser = await import("phaser");
        const { VillageScene } = await import("./scenes/VillageScene");

        if (cancelled || !containerEl) {
          return;
        }

        containerEl.replaceChildren();

        const scene = new VillageScene();
        const initialState = useVillageStore.getState();
        scene.setAgentData(Object.values(initialState.agents));
        scene.syncTiles(initialState.tiles, initialState.tilesVersion);

        game = new Phaser.Game({
          type: Phaser.CANVAS,
          width: containerEl.clientWidth || window.innerWidth,
          height: containerEl.clientHeight || window.innerHeight,
          backgroundColor: "#0a0a0a",
          banner: false,
          parent: containerEl,
          scene,
          scale: {
            mode: Phaser.Scale.RESIZE,
          },
          render: {
            antialias: false,
            pixelArt: true,
          },
          audio: { noAudio: true },
        });

        gameRef.current = game;
        sceneRef.current = scene;

        if (cancelled) {
          game.destroy(true);
          gameRef.current = null;
          sceneRef.current = null;
          return;
        }

        game.events.once("ready", () => {
          if (cancelled) {
            game.destroy(true);
            gameRef.current = null;
            sceneRef.current = null;
            return;
          }

          clearTimeout(readyTimeout);

          // scene.events is only available after the scene boots
          scene.events.on(VILLAGE_EVENTS.AGENT_CLICKED, (id: string) => {
            onAgentClick?.(id);
          });
          scene.events.on(
            VILLAGE_EVENTS.AGENT_MOVED,
            (id: string, tilePos: { row: number; col: number }) => {
              const store = useVillageStore.getState();
              const agent = store.agents[id];
              if (!agent) return;

              const nextRoom = getRoomForTile(tilePos.col, tilePos.row);
              const arrived =
                agent.targetPosition?.x === tilePos.col &&
                agent.targetPosition?.y === tilePos.row;
              const resolvedRoom =
                nextRoom ?? agent.targetRoom ?? agent.currentRoom;

              store.updateAgent(id, {
                position: { x: tilePos.col, y: tilePos.row },
                currentRoom: arrived ? resolvedRoom : (nextRoom ?? agent.currentRoom),
              });
            }
          );

          setReady(true);
        });

        // Fallback: if "ready" never fires within 8s, force-unblock the UI
        readyTimeout = setTimeout(() => setReady(true), 8000);
      } catch (err) {
        console.error("[PhaserGame] init failed", err);
        setInitError(err instanceof Error ? err.message : "Unknown error");
      }
    }

    init();

    return () => {
      cancelled = true;
      clearTimeout(readyTimeout);
      game?.destroy(true);
      gameRef.current = null;
      sceneRef.current = null;
      containerEl.replaceChildren();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sync speech from store to Phaser ─────────────────────────────
  useEffect(() => {
    if (!ready || !sceneRef.current) return;
    const scene = sceneRef.current;

    Object.values(agents).forEach((a) => {
      scene.syncAgentState(a);
      if (a.speech) {
        scene.showSpeech(a.id, a.speech);
      }
      scene.setAgentStatus(a.id, a.status);
    });
  }, [agents, ready]);

  // ── Sync tile grid from store to Phaser ──────────────────────────
  const tiles = useVillageStore((s) => s.tiles);
  const tilesVersion = useVillageStore((s) => s.tilesVersion);
  useEffect(() => {
    if (!ready || !sceneRef.current) return;
    sceneRef.current.syncTiles(tiles, tilesVersion);
  }, [tiles, tilesVersion, ready]);

  // ── Pan on selectedAgent change ──────────────────────────────────
  const selectedAgent = useVillageStore((s) => s.selectedAgent);
  useEffect(() => {
    if (!ready || !selectedAgent || !sceneRef.current) return;
    sceneRef.current.panToAgent(selectedAgent);
  }, [selectedAgent, ready]);

  if (initError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#0a0a0a] text-[#ff4444] font-mono text-sm">
        <span>Failed to initialize village</span>
        <span className="text-xs text-white/40">{initError}</span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a0a0a]">
      {/* Canvas fills the container — camera handles pan */}
      <div ref={containerRef} className="w-full h-full" />

      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0a] text-[#00ff88] font-mono text-sm">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-[#00ff88] border-t-transparent rounded-full animate-spin" />
            Loading village...
          </div>
        </div>
      )}
    </div>
  );
}
