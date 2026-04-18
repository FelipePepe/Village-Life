"use client";

import { Agent } from "@/types/agent";

interface AgentSpriteProps {
  agent: Agent;
}

const statusLabel: Record<Agent["status"], string> = {
  idle: "💤",
  thinking: "💭",
  walking: "🚶",
  working: "💼",
  eating: "🍕",
  chatting: "💬",
  praying: "🙏",
  sleeping: "😴",
};

export function AgentSprite({ agent }: AgentSpriteProps) {
  const isWalking = agent.status === "walking";

  return (
    <div className="relative flex flex-col items-center gap-0.5 select-none">
      {/* Speech bubble */}
      {agent.speech && (
        <div
          className="absolute -top-12 left-1/2 -translate-x-1/2 z-20
            bg-white text-black text-[10px] font-mono px-2 py-1 rounded
            border-2 border-black whitespace-nowrap shadow-md
            after:content-[''] after:absolute after:top-full after:left-1/2
            after:-translate-x-1/2 after:border-4 after:border-transparent
            after:border-t-black"
        >
          {agent.speech}
        </div>
      )}

      {/* Sprite body */}
      <div
        className={`
          w-8 h-8 rounded-sm flex items-center justify-center text-lg
          border-2 border-black shadow-md cursor-default
          ${agent.color}
          ${isWalking ? "animate-bounce" : ""}
        `}
        style={{ imageRendering: "pixelated", boxShadow: `0 0 6px ${agent.accentColor}` }}
        title={agent.name}
      >
        {agent.emoji}
      </div>

      {/* Status indicator */}
      <span className="text-[10px] leading-none">{statusLabel[agent.status]}</span>

      {/* Name */}
      <span
        className="text-[9px] font-mono font-bold text-white leading-none
          px-1 bg-black/60 rounded whitespace-nowrap"
      >
        {agent.name}
      </span>
    </div>
  );
}
