// Turn engine: energy, hand, draw/discard piles, block, burn, weak,
// strength — and FUSION, the signature move. Pure state transitions;
// render.js draws whatever this module leaves behind.

import { canFuse, fuseCards } from './cards.js';
import { nextIntent } from './enemies.js';

export function shuffled(rng, cards) {
  const pile = [...cards];
  for (let i = pile.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pile[i], pile[j]] = [pile[j], pile[i]];
  }
  return pile;
}

export function startCombat(run, enemy) {
  return {
    enemy, turn: 1, energy: 3, maxEnergy: 3,
    drawPile: shuffled(run.rng, run.deck),
    hand: [], discardPile: [],
    heroBlock: 0, heroStrength: 0, heroWeak: 0,
    log: `${enemy.name} blocks the road!`,
    over: false, won: false,
  };
}

export function drawCards(run, combat, count) {
  for (let i = 0; i < count; i++) {
    if (!combat.drawPile.length) {
      combat.drawPile = shuffled(run.rng, combat.discardPile);
      combat.discardPile = [];
    }
    if (combat.drawPile.length && combat.hand.length < 8) {
      combat.hand.push(combat.drawPile.pop());
    }
  }
}

export function beginTurn(run, combat) {
  combat.energy = combat.maxEnergy;
  combat.heroBlock = 0;
  drawCards(run, combat, 5);
}

function hurtEnemy(combat, amount) {
  const soaked = Math.min(combat.enemy.block, amount);
  combat.enemy.block -= soaked;
  combat.enemy.hp -= amount - soaked;
  return amount - soaked;
}

function hurtHero(run, combat, amount) {
  const soaked = Math.min(combat.heroBlock, amount);
  combat.heroBlock -= soaked;
  run.hp -= amount - soaked;
  return amount - soaked;
}

// Play hand[index] if affordable; returns a log line for the arena banner.
export function playCard(run, combat, index) {
  const card = combat.hand[index];
  if (!card || combat.over || card.cost > combat.energy) return null;
  combat.energy -= card.cost;
  combat.hand.splice(index, 1);
  combat.discardPile.push(card);
  const f = card.fx;
  const parts = [];
  if (f.dmg) {
    let dmg = f.dmg + combat.heroStrength;
    if (combat.heroWeak > 0) dmg = Math.floor(dmg * 0.75);
    parts.push(`${hurtEnemy(combat, dmg)} damage`);
  }
  if (f.block) { combat.heroBlock += f.block; parts.push(`+${f.block} Block`); }
  if (f.burn) { combat.enemy.burn += f.burn; parts.push(`${f.burn} Burn`); }
  if (f.weak) { combat.enemy.weak += f.weak; parts.push('enemy Weak'); }
  if (f.draw) { drawCards(run, combat, f.draw); parts.push(`draw ${f.draw}`); }
  if (f.energy) { combat.energy += f.energy; parts.push(`+${f.energy} Energy`); }
  if (f.heal) { run.hp = Math.min(run.maxHp, run.hp + f.heal); parts.push(`heal ${f.heal}`); }
  if (f.strength) { combat.heroStrength += f.strength; parts.push(`+${f.strength} Strength`); }
  combat.log = `${card.name}: ${parts.join(', ')}`;
  if (combat.enemy.hp <= 0) { combat.over = true; combat.won = true; }
  return combat.log;
}

// Fuse two same-element hand cards into one EVOLVED card, free of energy
// cost — the forge does the work, you just bring the pair.
export function fuseHandCards(combat, i, j) {
  const a = combat.hand[i];
  const b = combat.hand[j];
  if (!canFuse(a, b)) return null;
  const evolved = fuseCards(a, b);
  combat.hand = combat.hand.filter((_, k) => k !== i && k !== j);
  combat.hand.splice(Math.min(i, j), 0, evolved);
  combat.log = `FUSED! ${a.name} + ${b.name} → ${evolved.name} (EVOLVED)`;
  return evolved;
}

// End turn: discard the hand, burn ticks, the enemy acts on its intent,
// then a fresh hand is drawn. Returns what the enemy did, for the banner.
export function endTurn(run, combat) {
  if (combat.over) return null;
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  const enemy = combat.enemy;
  if (enemy.burn > 0) {
    hurtEnemy(combat, enemy.burn);
    enemy.burn = Math.max(0, enemy.burn - 1);
    if (enemy.hp <= 0) { combat.over = true; combat.won = true; return 'Burn finishes it!'; }
  }
  enemy.block = 0;
  const move = nextIntent(enemy);
  enemy.moveIndex++;
  let did = '';
  if (move.kind === 'attack') {
    let hit = move.value + enemy.strength;
    if (enemy.weak > 0) hit = Math.floor(hit * 0.75);
    let taken = 0;
    for (let h = 0; h < (move.hits || 1); h++) taken += hurtHero(run, combat, hit);
    did = `${enemy.name} hits you for ${taken}`;
  } else if (move.kind === 'block') {
    enemy.block += move.value;
    did = `${enemy.name} gains ${move.value} Block`;
  } else if (move.kind === 'buff') {
    enemy.strength += move.value;
    did = `${enemy.name} stokes +${move.value} Strength`;
  } else {
    combat.heroWeak = 1;
    did = `${enemy.name} curses you: Weak next turn`;
  }
  if (enemy.weak > 0) enemy.weak--;
  combat.turn++;
  if (run.hp <= 0) { combat.over = true; combat.won = false; return did; }
  if (combat.heroWeak > 0 && move.kind !== 'debuff') combat.heroWeak = 0;
  beginTurn(run, combat);
  combat.log = did;
  return did;
}
