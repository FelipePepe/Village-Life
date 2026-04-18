import { Position, RoomId } from "@/types/agent";

export const ROOM_WAYPOINTS: Record<RoomId, Position[]> = {
  plaza:          [{ x: 18, y: 13 }, { x: 19, y: 14 }, { x: 20, y: 15 }, { x: 17, y: 16 }, { x: 21, y: 13 }],
  tavern:         [{ x: 9, y: 4 }, { x: 10, y: 6 }, { x: 11, y: 8 }, { x: 8, y: 7 }],
  blacksmith_shop:[{ x: 36, y: 5 }, { x: 37, y: 7 }, { x: 38, y: 4 }],
  farm:           [{ x: 7, y: 22 }, { x: 7, y: 25 }, { x: 7, y: 28 }, { x: 35, y: 22 }, { x: 35, y: 26 }],
  market:         [{ x: 12, y: 21 }, { x: 17, y: 21 }, { x: 22, y: 21 }, { x: 27, y: 21 }],
  church:         [{ x: 25, y: 6 }, { x: 26, y: 8 }, { x: 25, y: 10 }, { x: 24, y: 7 }],
  inn:            [{ x: 9, y: 18 }, { x: 10, y: 20 }, { x: 11, y: 17 }],
  town_hall:      [{ x: 36, y: 19 }, { x: 37, y: 21 }, { x: 38, y: 18 }],
  guard_post:     [{ x: 36, y: 28 }, { x: 37, y: 29 }, { x: 38, y: 28 }],
  forest:         [{ x: 2, y: 8 }, { x: 3, y: 14 }, { x: 2, y: 20 }, { x: 4, y: 5 }, { x: 3, y: 26 }],
};

export const TRANSITION_WEIGHTS: Record<RoomId, Partial<Record<RoomId, number>>> = {
  plaza:          { plaza: 10, tavern: 20, market: 25, church: 10, inn: 10, town_hall: 10, blacksmith_shop: 5, farm: 5, guard_post: 5, forest: 5 },
  tavern:         { plaza: 25, tavern: 20, market: 15, church: 5, inn: 15, town_hall: 5, blacksmith_shop: 5, farm: 5, guard_post: 5, forest: 0 },
  blacksmith_shop:{ plaza: 20, tavern: 15, market: 15, church: 5, inn: 5, town_hall: 10, blacksmith_shop: 20, farm: 5, guard_post: 10, forest: 5 },
  farm:           { plaza: 10, tavern: 10, market: 30, church: 10, inn: 5, town_hall: 5, blacksmith_shop: 5, farm: 20, guard_post: 5, forest: 10 },
  market:         { plaza: 25, tavern: 15, market: 20, church: 5, inn: 10, town_hall: 10, blacksmith_shop: 5, farm: 5, guard_post: 5, forest: 0 },
  church:         { plaza: 20, tavern: 5, market: 10, church: 25, inn: 10, town_hall: 15, blacksmith_shop: 5, farm: 5, guard_post: 5, forest: 5 },
  inn:            { plaza: 20, tavern: 25, market: 15, church: 10, inn: 10, town_hall: 5, blacksmith_shop: 5, farm: 5, guard_post: 5, forest: 5 },
  town_hall:      { plaza: 25, tavern: 10, market: 15, church: 15, inn: 5, town_hall: 15, blacksmith_shop: 5, farm: 5, guard_post: 10, forest: 0 },
  guard_post:     { plaza: 20, tavern: 10, market: 15, church: 5, inn: 5, town_hall: 15, blacksmith_shop: 10, farm: 5, guard_post: 20, forest: 15 },
  forest:         { plaza: 15, tavern: 15, market: 10, church: 5, inn: 10, town_hall: 5, blacksmith_shop: 10, farm: 10, guard_post: 10, forest: 20 },
};

export const ROOM_SPEECH: Record<RoomId, string[]> = {
  plaza:          ["¡Buenos días, vecinos!", "¿Escuchasteis las noticias?", "El mercado abre pronto.", "Qué buen día hace.", "¿Alguien vio al alcalde?"],
  tavern:         ["Una jarra de cerveza, por favor.", "¿Queda algún asiento libre?", "Oí que los bandidos se acercan...", "¡Por el reino!", "Esta noche hay buena comida."],
  blacksmith_shop:["El hierro no se forja solo.", "Este acero necesita más calor.", "Traedme más carbón.", "Entregad vuestras espadas para afilar.", "El yunque habla por sí solo."],
  farm:           ["La tierra está seca hoy.", "Buena cosecha se espera.", "Estas semillas son las mejores.", "El arado no descansa.", "¿Viste cómo creció el trigo?"],
  market:         ["¡Venid, venid! ¡Mejores precios!", "¿Cuánto por ese paño?", "Las especias llegaron de lejos.", "Negocio cerrado, ¡es un trato!", "Hoy el pan está recién hecho."],
  church:         ["Que la luz os guíe.", "Oremos juntos.", "La fe sostiene al pueblo.", "El solsticio se acerca.", "Paz a todos."],
  inn:            ["Esta cama es muy cómoda.", "¿Tenéis habitaciones libres?", "Lyra me curó la fiebre.", "Descansad, viajeros.", "El fuego de la posada calienta el alma."],
  town_hall:      ["El alcalde nos convoca.", "Hay que votar la nueva ley.", "Los impuestos son necesarios.", "¿Dónde están las actas del consejo?", "El orden es la base del pueblo."],
  guard_post:     ["¡Alto! ¿Quién va?", "Patrulla nocturna asignada.", "Sin novedades en el perímetro.", "Los lobos rondan de noche.", "¡Guardias, a vuestros puestos!"],
  forest:         ["El bosque guarda secretos.", "Hay rastros de lobo por aquí.", "La caza fue buena hoy.", "Silencio... algo se mueve.", "Las hierbas están frescas esta mañana."],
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
