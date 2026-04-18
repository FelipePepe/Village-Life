"use client";

import { useEffect, useRef, useState } from "react";
import type Phaser from "phaser";
import { MAP_COLS, MAP_ROWS, TILE_SIZE } from "./config";
import { OFFICE_EVENTS } from "./scenes/OfficeScene";
import { useVillageStore } from "@/store/villageStore";

const MAP_W = MAP_COLS * TILE_SIZE;
const MAP_H = MAP_ROWS * TILE_SIZE;

type Props = {
  onAgentClick?: (agentId: string) => void;
};

export function PhaserGame({ onAgentClick }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<import("./scenes/OfficeScene").OfficeScene | null>(null);
  const [ready, setReady] = useState(false);

  const agents = useVillageStore((s) => s.agents);
  const [initError, setInitError] = useState<string | null>(null);

  // ── Mount the Phaser game ─────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    let game: Phaser.Game;
    let readyTimeout: ReturnType<typeof setTimeout>;

    async function init() {
      try {
        const Phaser = await import("phaser");
        const { OfficeScene } = await import("./scenes/OfficeScene");

        const scene = new OfficeScene();

        game = new Phaser.Game({
          type: Phaser.CANVAS,
          width: containerRef.current!.clientWidth || window.innerWidth,
          height: containerRef.current!.clientHeight || window.innerHeight,
          backgroundColor: "#0a0a0a",
          parent: containerRef.current!,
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

        game.events.once("ready", () => {
          clearTimeout(readyTimeout);
          const agentsArr = Object.values(
            useVillageStore.getState().agents
          );
          scene.setAgentData(agentsArr);

          // scene.events is only available after the scene boots
          scene.events.on(OFFICE_EVENTS.AGENT_CLICKED, (id: string) => {
            onAgentClick?.(id);
          });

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
      clearTimeout(readyTimeout);
      game?.destroy(true);
      gameRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sync speech from store to Phaser ─────────────────────────────
  useEffect(() => {
    if (!ready || !sceneRef.current) return;
    const scene = sceneRef.current;

    Object.values(agents).forEach((a) => {
      if (a.speech) {
        scene.showSpeech(a.id, a.speech);
      }
      scene.setAgentStatus(a.id, a.status);
    });
  }, [agents, ready]);

  // ── Pan on selectedAgent change ──────────────────────────────────
  const selectedAgent = useVillageStore((s) => s.selectedAgent);
  useEffect(() => {
    if (!ready || !selectedAgent || !sceneRef.current) return;
    sceneRef.current.panToAgent(selectedAgent);
  }, [selectedAgent, ready]);

  if (initError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#0a0a0a] text-[#ff4444] font-mono text-sm">
        <span>Failed to initialize office</span>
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
            Loading Office…
          </div>
        </div>
      )}
    </div>
  );
}
