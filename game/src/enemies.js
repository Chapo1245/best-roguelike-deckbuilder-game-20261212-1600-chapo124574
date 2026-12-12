// Enemies of the Ashen Deep. Each has a move cycle; the next move is shown
// to the player as an INTENT banner before it lands, so every turn is a
// plan: block the big hit, race the buff, or fuse for a finisher.

export const ENEMIES = {
  cinderImp: {
    name: 'Cinder Imp', art: '👺', hp: 34, tier: 'battle',
    moves: [
      { kind: 'attack', value: 7,  label: 'ATTACK 7' },
      { kind: 'attack', value: 10, label: 'ATTACK 10' },
      { kind: 'buff',   value: 2,  label: 'STOKES +2 STR' },
    ],
  },
  slagBrute: {
    name: 'Slag Brute', art: '🦏', hp: 58, tier: 'battle',
    moves: [
      { kind: 'attack', value: 12, label: 'ATTACK 12' },
      { kind: 'block',  value: 12, label: 'BLOCK 12' },
      { kind: 'attack', value: 16, label: 'ATTACK 16' },
    ],
  },
  ashWraith: {
    name: 'Ash Wraith', art: '👻', hp: 44, tier: 'battle',
    moves: [
      { kind: 'attack', value: 6,  label: 'ATTACK 6 ×2', hits: 2 },
      { kind: 'debuff', value: 1,  label: 'CURSES YOU' },
      { kind: 'attack', value: 13, label: 'ATTACK 13' },
    ],
  },
  kilnKnight: {
    name: 'Kiln Knight', art: '♞', hp: 86, tier: 'elite',
    moves: [
      { kind: 'attack', value: 15, label: 'ATTACK 15' },
      { kind: 'block',  value: 18, label: 'BLOCK 18' },
      { kind: 'attack', value: 9,  label: 'ATTACK 9 ×2', hits: 2 },
      { kind: 'buff',   value: 3,  label: 'STOKES +3 STR' },
    ],
  },
  mirrorMoth: {
    name: 'Mirror Moth', art: '🦋', hp: 72, tier: 'elite',
    moves: [
      { kind: 'debuff', value: 1,  label: 'CURSES YOU' },
      { kind: 'attack', value: 18, label: 'ATTACK 18' },
      { kind: 'block',  value: 14, label: 'BLOCK 14' },
    ],
  },
  furnaceKing: {
    name: 'THE FURNACE KING', art: '👹', hp: 150, tier: 'boss',
    moves: [
      { kind: 'attack', value: 16, label: 'ATTACK 16' },
      { kind: 'buff',   value: 3,  label: 'STOKES +3 STR' },
      { kind: 'attack', value: 11, label: 'ATTACK 11 ×2', hits: 2 },
      { kind: 'block',  value: 22, label: 'BLOCK 22' },
      { kind: 'attack', value: 24, label: 'MELTDOWN 24' },
    ],
  },
};

export function pickEnemy(rng, tier, floor) {
  const pool = Object.values(ENEMIES).filter((e) => e.tier === tier);
  const base = pool[Math.floor(rng() * pool.length)];
  const hp = Math.round(base.hp * (1 + (floor - 1) * 0.07));
  return {
    name: base.name, art: base.art, tier,
    hp, maxHp: hp, block: 0, burn: 0, weak: 0, strength: 0,
    moves: base.moves, moveIndex: Math.floor(rng() * base.moves.length),
  };
}

export function nextIntent(enemy) {
  return enemy.moves[enemy.moveIndex % enemy.moves.length];
}

// Small print under the intent banner: what it means for your plan.
export function intentHint(move) {
  if (move.kind === 'attack') return move.hits ? 'two hits — Block counts twice' : 'block it or race it';
  if (move.kind === 'block') return 'hit hard now, or set up';
  if (move.kind === 'buff') return 'it grows stronger — end it fast';
  return 'your attacks weaken next turn';
}
