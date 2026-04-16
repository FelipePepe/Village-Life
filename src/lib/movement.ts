import { Position, RoomId } from "@/types/agent";

// Waypoints: spawn positions inside each room (grid cells)
export const ROOM_WAYPOINTS: Record<RoomId, Position[]> = {
  reception: [
    { x: 2, y: 0 }, { x: 5, y: 0 }, { x: 9, y: 0 }, { x: 12, y: 0 },
  ],
  desks: [
    { x: 1, y: 3 }, { x: 3, y: 3 }, { x: 5, y: 3 }, { x: 7, y: 3 },
    { x: 1, y: 6 }, { x: 3, y: 6 }, { x: 5, y: 6 }, { x: 7, y: 6 },
  ],
  hallway: [
    { x: 8, y: 3 }, { x: 8, y: 5 }, { x: 9, y: 7 }, { x: 9, y: 4 },
  ],
  cafeteria: [
    { x: 11, y: 3 }, { x: 12, y: 4 }, { x: 11, y: 5 },
    { x: 12, y: 6 }, { x: 13, y: 4 }, { x: 13, y: 6 },
  ],
  meeting: [
    { x: 1, y: 10 }, { x: 2, y: 10 }, { x: 3, y: 10 },
    { x: 4, y: 10 }, { x: 5, y: 10 },
  ],
};

// Probability weights for choosing next room (from current room)
export const TRANSITION_WEIGHTS: Record<RoomId, Partial<Record<RoomId, number>>> = {
  desks:     { desks: 50, cafeteria: 20, hallway: 15, meeting: 10, reception: 5 },
  cafeteria: { desks: 50, cafeteria: 20, hallway: 20, meeting: 5,  reception: 5 },
  hallway:   { desks: 40, cafeteria: 30, hallway: 5,  meeting: 15, reception: 10 },
  meeting:   { desks: 60, cafeteria: 15, hallway: 10, meeting: 10, reception: 5 },
  reception: { desks: 70, cafeteria: 15, hallway: 10, meeting: 5,  reception: 0 },
};

// Speech lines per room/status
export const ROOM_SPEECH: Record<RoomId, string[]> = {
  desks: [
    "Analizando el codebase...",
    "Escribiendo specs...",
    "Revisando el PR...",
    "Compilando...",
    "git commit -m 'feat: ...'",
    "TODO: refactor this",
    "Tests en verde ✅",
  ],
  cafeteria: [
    "¿Queda café?",
    "Este sprint está heavy",
    "Vi algo interesante en el paper",
    "La arquitectura quedó limpia",
    "¿Viste los logs de anoche?",
    "Merge conflict again 😭",
  ],
  hallway: [
    "Oye, ¿terminaste el diseño?",
    "Voy a la cafetería...",
    "¿Alguien revisó los tokens?",
  ],
  meeting: [
    "La propuesta está lista",
    "¿Empezamos el standup?",
    "Hay un blocker en apply",
    "El orchestrator nos llama",
  ],
  reception: [
    "Nueva tarea entrando...",
    "Change request recibido",
  ],
};

export function pickWeighted<T extends string>(
  weights: Partial<Record<T, number>>
): T {
  const entries = Object.entries(weights) as [T, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [key, w] of entries) {
    r -= w;
    if (r <= 0) return key;
  }
  return entries[0][0];
}

export function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
