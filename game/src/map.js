// The road through the Ashen Deep: seven floors of branching rooms that end
// at the Furnace King. Room kinds: battle, elite (harder, richer), rest
// (heal), forge (remove a card / gain gold), boss (ends the run).

export const ROOM_KINDS = {
  battle: { icon: '⚔️', label: 'BATTLE' },
  elite:  { icon: '💀', label: 'ELITE' },
  rest:   { icon: '🏕️', label: 'REST' },
  forge:  { icon: '⚒️', label: 'FORGE' },
  boss:   { icon: '👹', label: 'BOSS' },
};

const FLOOR_PLANS = [
  ['battle', 'battle'],
  ['battle', 'rest', 'battle'],
  ['elite', 'battle', 'forge'],
  ['battle', 'elite', 'rest'],
  ['forge', 'battle', 'elite'],
  ['rest', 'battle'],
  ['boss'],
];

// Nodes carry grid coordinates; edges connect each node to the one or two
// nearest nodes on the next floor, so the road always branches and rejoins.
export function buildMap(rng) {
  const floors = FLOOR_PLANS.map((kinds, f) =>
    kinds.map((kind, i) => ({
      id: `f${f}n${i}`, floor: f, col: i, kind,
      x: kinds.length === 1 ? 0.5 : 0.1 + (0.8 * i) / (kinds.length - 1),
      y: f / (FLOOR_PLANS.length - 1),
      next: [], state: f === 0 ? 'open' : 'locked',
    })));
  for (let f = 0; f < floors.length - 1; f++) {
    for (const node of floors[f]) {
      const sorted = [...floors[f + 1]].sort(
        (a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next = sorted.slice(0, rng() < 0.55 ? 2 : 1).map((n) => n.id);
    }
    // Guarantee every next-floor room is reachable from somewhere.
    for (const target of floors[f + 1]) {
      if (!floors[f].some((n) => n.next.includes(target.id))) {
        const nearest = [...floors[f]].sort(
          (a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.next.push(target.id);
      }
    }
  }
  return { floors, currentId: null };
}

export function nodeById(map, id) {
  for (const floor of map.floors) {
    const hit = floor.find((n) => n.id === id);
    if (hit) return hit;
  }
  return null;
}

// After clearing a room, only its outgoing neighbours open up.
export function advanceMap(map, clearedId) {
  const cleared = nodeById(map, clearedId);
  cleared.state = 'done';
  map.currentId = clearedId;
  for (const floor of map.floors) {
    for (const node of floor) if (node.state === 'open') node.state = 'locked';
  }
  for (const id of cleared.next) nodeById(map, id).state = 'open';
}
