"use client";

import { useEffect, useRef, useState } from "react";
import { useVillageStore } from "@/store/villageStore";
import { AgentSprite } from "@/components/village/AgentSprite";

// Village grid: 14 cols × 12 rows (each cell = 56px)
const CELL = 56;
const COLS = 14;
const ROWS = 12;
const MAP_W = COLS * CELL; // 784px
const MAP_H = ROWS * CELL; // 672px

interface Room {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  bg: string;
  border: string;
}

const ROOMS: Room[] = [
  // Reception (top bar)
  { label: "📥 Reception", x: 0, y: 0, w: 14, h: 2, bg: "bg-slate-800", border: "border-slate-600" },
  // Desks area (left)
  { label: "🖥️ Desks", x: 0, y: 2, w: 8, h: 7, bg: "bg-slate-900", border: "border-slate-700" },
  // Hallway (center)
  { label: "🚶 Hallway", x: 8, y: 2, w: 2, h: 7, bg: "bg-slate-950", border: "border-slate-800" },
  // Cafeteria (right)
  { label: "☕ Cafeteria", x: 10, y: 2, w: 4, h: 7, bg: "bg-amber-950", border: "border-amber-800" },
  // Meeting room (bottom left)
  { label: "📊 Meeting", x: 0, y: 9, w: 6, h: 3, bg: "bg-indigo-950", border: "border-indigo-700" },
  // Bathroom (bottom right, small)
  { label: "🚻", x: 6, y: 9, w: 2, h: 3, bg: "bg-slate-800", border: "border-slate-600" },
  // Exit / stairs (far right bottom)
  { label: "🪜 Stairs", x: 8, y: 9, w: 6, h: 3, bg: "bg-slate-900", border: "border-slate-600" },
];

// Decorative furniture tiles (emoji at grid cell)
const FURNITURE: { emoji: string; x: number; y: number }[] = [
  // Reception desk
  { emoji: "🗂️", x: 6, y: 1 },
  // Desks (paired with agents)
  { emoji: "🖥️", x: 1, y: 2 }, { emoji: "🖥️", x: 3, y: 2 },
  { emoji: "🖥️", x: 5, y: 2 }, { emoji: "🖥️", x: 7, y: 2 },
  { emoji: "🖥️", x: 1, y: 5 }, { emoji: "🖥️", x: 3, y: 5 },
  { emoji: "🖥️", x: 5, y: 5 }, { emoji: "🖥️", x: 7, y: 5 },
  // Cafeteria tables
  { emoji: "🍽️", x: 11, y: 3 }, { emoji: "🍽️", x: 12, y: 5 },
  { emoji: "☕", x: 13, y: 7 },
  // Meeting table
  { emoji: "📊", x: 2, y: 10 }, { emoji: "💺", x: 1, y: 10 }, { emoji: "💺", x: 3, y: 10 },
  // Plant decorations
  { emoji: "🌿", x: 0, y: 8 }, { emoji: "🌿", x: 13, y: 1 },
];

const MOBILE_SCALE = 0.65; // fixed scale for mobile scroll experience

export function VillageMap() {
  const agentsMap = useVillageStore((s) => s.agents);
  const agents = Object.values(agentsMap);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = (e: MediaQueryListEvent | MediaQueryList) => setIsMobile(e.matches);
    update(mq);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Desktop: scale to fit container. Mobile: fixed scale + scroll.
  useEffect(() => {
    if (isMobile) {
      const id = setTimeout(() => setScale(MOBILE_SCALE), 0);
      return () => clearTimeout(id);
    }
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const s = Math.min(width / MAP_W, height / MAP_H, 1);
      setScale(Math.max(s, 0.5));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isMobile]);

  const scaledW = MAP_W * scale;
  const scaledH = MAP_H * scale;

  return (
    <div
      ref={containerRef}
      className={`w-full h-full ${isMobile ? "overflow-auto" : "flex items-center justify-center overflow-hidden"}`}
    >
      {/* Wrapper sized to the scaled map so scroll works correctly on mobile */}
      <div style={{ width: scaledW, height: scaledH, flexShrink: 0, position: "relative" }}>
        <div
          style={{
            width: MAP_W,
            height: MAP_H,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            position: "absolute",
            top: 0,
            left: 0,
          }}
        >
          <div
            className="relative border-2 border-slate-500"
            style={{ width: MAP_W, height: MAP_H }}
          >
          {/* Rooms */}
          {ROOMS.map((room) => (
            <div
              key={room.label}
              className={`absolute ${room.bg} border ${room.border} flex items-start p-1`}
              style={{
                left: room.x * CELL,
                top: room.y * CELL,
                width: room.w * CELL,
                height: room.h * CELL,
              }}
            >
              <span className="text-[10px] font-mono text-slate-400 leading-none select-none">
                {room.label}
              </span>
            </div>
          ))}

          {/* Furniture */}
          {FURNITURE.map((f, i) => (
            <div
              key={i}
              className="absolute flex items-center justify-center text-lg pointer-events-none select-none"
              style={{
                left: f.x * CELL,
                top: f.y * CELL,
                width: CELL,
                height: CELL,
              }}
            >
              {f.emoji}
            </div>
          ))}

          {/* Agents */}
          {agents.map((agent) => (
            <div
              key={agent.id}
              className="absolute flex items-center justify-center z-10 transition-all duration-700"
              style={{
                left: agent.position.x * CELL,
                top: agent.position.y * CELL,
                width: CELL,
                height: CELL,
              }}
            >
              <AgentSprite agent={agent} />
            </div>
          ))}
          </div>
        </div>
      </div>
    </div>
  );
}
