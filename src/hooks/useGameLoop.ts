"use client";

import { useEffect, useRef } from "react";
import { useOfficeStore } from "@/store/officeStore";
import { AgentRole, RoomId } from "@/types/agent";
import {
  ROOM_WAYPOINTS,
  TRANSITION_WEIGHTS,
  ROOM_SPEECH,
  pickWeighted,
  pickRandom,
} from "@/lib/movement";

const TICK_MS = 3000;        // ms between agent decisions
const SPEECH_DURATION = 4000; // ms a speech bubble stays visible

export function useGameLoop() {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      const { agents, moveAgent, setStatus, setSpeech, incrementTick } =
        useOfficeStore.getState();

      incrementTick();

      agents.forEach((agent) => {
        // 30% chance an agent decides to act this tick
        if (Math.random() > 0.3) return;

        const weights = TRANSITION_WEIGHTS[agent.currentRoom];
        const nextRoom = pickWeighted<RoomId>(weights as Record<RoomId, number>);
        const waypoints = ROOM_WAYPOINTS[nextRoom];
        const nextPos = pickRandom(waypoints);

        const isChangingRoom = nextRoom !== agent.currentRoom;

        if (isChangingRoom) {
          setStatus(agent.id as AgentRole, "walking");
          setSpeech(agent.id as AgentRole, null);

          setTimeout(() => {
            moveAgent(agent.id as AgentRole, nextPos, nextRoom);

            const arrivalStatus =
              nextRoom === "cafeteria"
                ? "eating"
                : nextRoom === "meeting"
                ? "chatting"
                : "idle";

            setStatus(agent.id as AgentRole, arrivalStatus);

            if (Math.random() > 0.4) {
              const line = pickRandom(ROOM_SPEECH[nextRoom]);
              setSpeech(agent.id as AgentRole, line);
              setTimeout(
                () => setSpeech(agent.id as AgentRole, null),
                SPEECH_DURATION
              );
            }
          }, 800);
        } else {
          // Same room — maybe say something
          if (Math.random() > 0.6) {
            const line = pickRandom(ROOM_SPEECH[agent.currentRoom]);
            setSpeech(agent.id as AgentRole, line);
            setTimeout(
              () => setSpeech(agent.id as AgentRole, null),
              SPEECH_DURATION
            );
          }
        }
      });
    }, TICK_MS);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);
}
