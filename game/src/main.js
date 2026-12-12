// EMBERFUSE — a roguelike deckbuilder where cards FUSE and EVOLVE.
// Climb 7 floors of the Ashen Deep, draft a deck room by room, and fuse
// pairs of same-element cards into EVOLVED cards strong enough to melt
// the Furnace King. Keyboard + mouse, fully offline, no assets to load.

import { canFuse, makeCard, rollRewards, starterDeck } from './cards.js';
import { pickEnemy } from './enemies.js';
import { advanceMap, buildMap } from './map.js';
import { beginTurn, endTurn, fuseHandCards, playCard, startCombat } from './combat.js';
import { cardEl, el, renderCombat, renderMap, renderPanel, statBoxes, toast } from './render.js';

// Seeded RNG so a run (and the maker's screenshots) can be reproduced.
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const screen = document.getElementById('screen');
let run = null;
let combat = null;
let view = 'title';
const ui = { fusing: false, fusePicks: [] };

// Tiny synthesized blips — no audio files, nothing to fetch.
let audio = null;
function blip(freq, dur = 0.09, type = 'triangle') {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + dur);
  } catch { /* sound is a garnish, never a blocker */ }
}

function newRun(seed) {
  const rng = mulberry32(seed);
  run = {
    rng, hp: 60, maxHp: 60, gold: 30, floor: 1,
    deck: starterDeck(), map: buildMap(rng),
    fusions: 0, kills: 0, turns: 0,
  };
  combat = null;
  ui.fusing = false; ui.fusePicks = [];
}

function syncTopbar() {
  document.getElementById('hp-num').textContent = `${Math.max(0, run.hp)}/${run.maxHp}`;
  document.getElementById('hp-fill').style.width =
    `${Math.max(0, Math.min(100, (100 * run.hp) / run.maxHp))}%`;
  document.getElementById('gold-num').textContent = run.gold;
  document.getElementById('floor-num').textContent = `${run.floor} / 7`;
  document.getElementById('deck-num').textContent = `${run.deck.length} cards`;
}

function show(next) {
  view = next;
  syncTopbar();
  if (view === 'map') renderMap(screen, run, { enterRoom });
  else if (view === 'combat') renderCombat(screen, run, combat, ui, combatActions);
  else if (view === 'title') showTitle();
  else if (view === 'help') showHelp();
  else if (view === 'deck') showDeck();
}

// ---------- screens ----------

function showTitle() {
  const panel = renderPanel(screen, '🔥 EMBERFUSE 🔥',
    'A roguelike deckbuilder where two cards FUSE into one EVOLVED card');
  panel.appendChild(statBoxes([
    ['DECK', '10 cards'], ['ENERGY', '3 / turn'],
    ['MAP', '7 floors'], ['BOSS', '👹 Furnace King'],
  ]));
  const how = el('div', 'help-text',
    '⚔️ Read the <b>ENEMY INTENT</b>, spend <b>ENERGY</b> on your <b>HAND</b>, ' +
    'then press <b>F</b>: fuse two same-element cards into an <b>★ EVOLVED</b> card ' +
    'with combined effects and a bonus. Win rooms, draft new cards into your ' +
    '<b>DECK</b>, choose your road on the <b>MAP</b>, and melt the Furnace King.');
  panel.appendChild(how);
  const start = el('button', 'big-btn', '▶ START THE RUN');
  start.addEventListener('click', () => { newRun((Math.random() * 1e9) | 0); blip(523); show('map'); });
  panel.appendChild(start);
}

function showHelp() {
  const panel = renderPanel(screen, 'HOW TO PLAY', 'EMBERFUSE in thirty seconds');
  panel.appendChild(el('div', 'help-text',
    '🃏 <b>Click a card</b> (or keys 1-5) to play it for its ⚡ cost.<br>' +
    '🔥 <b>F — FUSE:</b> pick 2 cards of the same element; they become 1 ' +
    '<b>★ EVOLVED</b> card, effects combined + bonus, cost of the dearer parent. ' +
    'Fusing is free and the evolved card stays in your deck for the run.<br>' +
    '⚠ <b>ENEMY INTENT</b> shows the next enemy move — block big hits, race buffs.<br>' +
    '🗺️ <b>MAP (M)</b> picks your road: BATTLE, ELITE, REST, FORGE, then the BOSS.<br>' +
    '🏆 Win a room to draft 1 of 3 cards into your DECK (D to view it).<br>' +
    '⏎ <b>E</b> ends the turn. Burn ticks every enemy turn; Block fades each turn.'));
  const back = el('button', 'big-btn', '◀ BACK');
  back.addEventListener('click', () => show(combat && !combat.over ? 'combat' : 'map'));
  panel.appendChild(back);
}

function showDeck() {
  const panel = renderPanel(screen, `🃏 YOUR DECK — ${run.deck.length} CARDS`,
    `${run.deck.filter((c) => c.evolved).length} evolved by fusion · gold ${run.gold}`);
  const grid = el('div');
  grid.id = 'deck-grid';
  for (const card of [...run.deck].sort((a, b) => a.elem.localeCompare(b.elem) || a.cost - b.cost)) {
    grid.appendChild(cardEl(card));
  }
  panel.appendChild(grid);
  const back = el('button', 'big-btn', '◀ BACK');
  back.addEventListener('click', () => show(combat && !combat.over ? 'combat' : 'map'));
  panel.appendChild(back);
}

function showReward(node) {
  view = 'reward';
  syncTopbar();
  const goldWon = node.kind === 'elite' ? 45 : node.kind === 'boss' ? 120 : 25;
  run.gold += goldWon;
  const panel = renderPanel(screen, '🏆 VICTORY — CHOOSE 1 CARD',
    `+${goldWon} gold · add one card to your DECK (${run.deck.length} cards) or skip`);
  const row = el('div');
  row.id = 'reward-cards';
  for (const card of rollRewards(run.rng)) {
    row.appendChild(cardEl(card, {
      onClick: () => {
        run.deck.push(card);
        toast(`Added ${card.name} to your deck`);
        blip(784);
        finishRoom(node);
      },
    }));
  }
  panel.appendChild(row);
  const skip = el('button', 'ghost-btn', 'SKIP — keep the deck lean');
  skip.addEventListener('click', () => finishRoom(node));
  panel.appendChild(skip);
}

function showRest(node) {
  view = 'rest';
  const healed = Math.min(18, run.maxHp - run.hp);
  const panel = renderPanel(screen, '🏕️ REST — EMBERS GLOW LOW',
    `Rest to heal ${healed} HP, or train: +6 max HP for the run`);
  const rest = el('button', 'big-btn', `❤️ HEAL ${healed} HP`);
  rest.addEventListener('click', () => { run.hp += healed; blip(659); finishRoom(node); });
  const train = el('button', 'ghost-btn', '💪 TRAIN +6 MAX HP');
  train.addEventListener('click', () => { run.maxHp += 6; run.hp += 6; blip(659); finishRoom(node); });
  panel.append(rest, train);
}

function showForge(node) {
  view = 'forge';
  const panel = renderPanel(screen, '⚒️ FORGE — STRIKE WHILE HOT',
    'Melt one card out of your DECK forever, or take 40 gold');
  const grid = el('div');
  grid.id = 'deck-grid';
  for (const card of run.deck) {
    grid.appendChild(cardEl(card, {
      onClick: () => {
        run.deck = run.deck.filter((c) => c.uid !== card.uid);
        toast(`Melted ${card.name} out of the deck`);
        blip(392);
        finishRoom(node);
      },
    }));
  }
  panel.appendChild(grid);
  const gold = el('button', 'ghost-btn', '🪙 TAKE 40 GOLD');
  gold.addEventListener('click', () => { run.gold += 40; finishRoom(node); });
  panel.appendChild(gold);
}

function showRunEnd(won) {
  view = 'end';
  syncTopbar();
  const panel = renderPanel(screen,
    won ? '👑 RUN COMPLETE — THE FURNACE KING FALLS!' : '💀 THE DEEP CLAIMS YOU',
    won ? 'Your fused deck melted the throne of slag' : `You fell on floor ${run.floor} of 7`);
  panel.appendChild(statBoxes([
    ['FLOOR', `${run.floor} / 7`],
    ['ENEMIES MELTED', run.kills],
    ['FUSIONS MADE', run.fusions],
    ['DECK', `${run.deck.length} cards`],
    ['GOLD', run.gold],
  ]));
  const evolved = run.deck.filter((c) => c.evolved);
  if (evolved.length) {
    const row = el('div');
    row.id = 'reward-cards';
    for (const card of evolved.slice(0, 3)) row.appendChild(cardEl(card));
    panel.appendChild(el('h2', '', '★ YOUR EVOLVED CARDS ★'));
    panel.appendChild(row);
  }
  const again = el('button', 'big-btn', '▶ NEW RUN');
  again.addEventListener('click', () => { newRun((Math.random() * 1e9) | 0); show('map'); });
  panel.appendChild(again);
}

// ---------- flow ----------

let currentNode = null;

function enterRoom(node) {
  currentNode = node;
  run.floor = node.floor + 1;
  blip(440);
  if (node.kind === 'rest') return showRest(node);
  if (node.kind === 'forge') return showForge(node);
  const tier = node.kind === 'boss' ? 'boss' : node.kind === 'elite' ? 'elite' : 'battle';
  combat = startCombat(run, pickEnemy(run.rng, tier, run.floor));
  beginTurn(run, combat);
  ui.fusing = false; ui.fusePicks = [];
  show('combat');
}

function finishRoom(node) {
  advanceMap(run.map, node.id);
  combat = null;
  if (node.kind === 'boss') return showRunEnd(true);
  show('map');
}

const combatActions = {
  cardClicked(i) {
    if (ui.fusing) {
      const at = ui.fusePicks.indexOf(i);
      if (at >= 0) ui.fusePicks.splice(at, 1);
      else if (ui.fusePicks.length < 2) {
        if (ui.fusePicks.length === 1 &&
            !canFuse(combat.hand[ui.fusePicks[0]], combat.hand[i])) {
          toast('Fuse needs two cards of the SAME element');
          blip(196, 0.15, 'sawtooth');
          return;
        }
        ui.fusePicks.push(i);
      }
      blip(587);
      return show('combat');
    }
    const card = combat.hand[i];
    if (card.cost > combat.energy) {
      toast(`Not enough ENERGY for ${card.name}`);
      blip(196, 0.15, 'sawtooth');
      return;
    }
    playCard(run, combat, i);
    blip(card.fx.dmg ? 330 : 523);
    afterAction();
  },
  confirmFuse() {
    if (ui.fusePicks.length !== 2) return;
    const [i, j] = ui.fusePicks;
    const a = combat.hand[i];
    const b = combat.hand[j];
    const evolved = fuseHandCards(combat, i, j);
    if (evolved) {
      // The evolution is permanent: parents leave the deck, the evolved
      // card joins it, so the deck itself grows stranger every fusion.
      run.deck = run.deck.filter((c) => c.uid !== a.uid && c.uid !== b.uid);
      run.deck.push(evolved);
      run.fusions++;
      toast(`★ EVOLVED: ${evolved.name}`);
      blip(880, 0.18);
      setTimeout(() => blip(1175, 0.2), 110);
    }
    ui.fusing = false; ui.fusePicks = [];
    show('combat');
  },
  cancelFuse() {
    ui.fusing = false; ui.fusePicks = [];
    show('combat');
  },
  endTurn() {
    if (!combat || combat.over) return;
    ui.fusing = false; ui.fusePicks = [];
    run.turns++;
    endTurn(run, combat);
    blip(262);
    afterAction();
  },
};

function afterAction() {
  if (combat.over && combat.won) {
    run.kills++;
    blip(784, 0.2);
    setTimeout(() => showReward(currentNode), 650);
    show('combat');
  } else if (combat.over) {
    setTimeout(() => showRunEnd(false), 650);
    show('combat');
  } else {
    show('combat');
  }
}

// ---------- input ----------

document.getElementById('btn-map').addEventListener('click', () => {
  if (view !== 'combat') show('map');
  else toast('Finish this fight first!');
});
document.getElementById('btn-deck').addEventListener('click', () => show('deck'));
document.getElementById('btn-help').addEventListener('click', () => show('help'));

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (view === 'title' && (key === 'enter' || key === ' ')) {
    newRun((Math.random() * 1e9) | 0);
    return show('map');
  }
  if (key === 'm' && view !== 'combat') return show('map');
  if (key === 'd') return show('deck');
  if (key === 'h') return show('help');
  if (view !== 'combat' || !combat || combat.over) return;
  if (key >= '1' && key <= '8') {
    const i = Number(key) - 1;
    if (combat.hand[i]) combatActions.cardClicked(i);
  } else if (key === 'f') {
    ui.fusing = !ui.fusing;
    ui.fusePicks = [];
    show('combat');
  } else if (key === 'e' || key === 'enter') {
    combatActions.endTurn();
  } else if (key === 'escape') {
    combatActions.cancelFuse();
  }
});

// ---------- deterministic states for the maker's screenshots ----------
// #shot=combat|map|reward|end builds a real mid-run state through the same
// code paths a player uses, so screenshots are renders of the game itself.
function shotState(name) {
  newRun(20261212);
  run.floor = 3;
  run.hp = 47;
  run.gold = 85;
  run.deck.push(makeCard('slag-hammer'), makeCard('void-tap'),
    makeCard('seed-burst'), makeCard('rime-lance'));
  const floors = run.map.floors;
  advanceMap(run.map, floors[0][0].id);
  advanceMap(run.map, floors[1][0].id);
  if (name === 'map') return show('map');
  if (name === 'reward') {
    currentNode = floors[2][0];
    run.kills = 2; run.fusions = 1;
    return showReward(currentNode);
  }
  if (name === 'end') {
    run.floor = 7; run.kills = 6; run.fusions = 3; run.gold = 210; run.hp = 23;
    const a = run.deck[0], b = run.deck[3];
    const evolved = fuseHandCards(
      { hand: [a, b], log: '' }, 0, 1);
    run.deck = run.deck.filter((c) => c.uid !== a.uid && c.uid !== b.uid);
    run.deck.push(evolved, makeCard('nova-core'));
    return showRunEnd(true);
  }
  // combat: elite room, a fuse pair glowing in hand, intent about to land
  currentNode = floors[2][0];
  combat = startCombat(run, pickEnemy(run.rng, 'elite', 3));
  combat.enemy.hp = 52;
  combat.enemy.burn = 3;
  combat.turn = 3;
  combat.heroBlock = 8;
  combat.hand = [makeCard('ember-jab'), makeCard('cinder-arc'),
    makeCard('slag-hammer'), makeCard('glacier-wall'), makeCard('void-tap')];
  combat.drawPile = run.deck.slice(0, 9);
  combat.discardPile = run.deck.slice(9, 13);
  combat.log = 'Fuse the two EMBER cards, or block the incoming hit!';
  ui.fusing = true;
  ui.fusePicks = [0, 1];
  show('combat');
}

// Headless self-check: play a whole run with a simple bot and report.
function autotest() {
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message)));
  try {
    newRun(424242);
    show('map');
    let guard = 0;
    while (view !== 'end' && guard++ < 400) {
      if (view === 'map') {
        const open = run.map.floors.flat().find((n) => n.state === 'open');
        if (!open) break;
        enterRoom(open);
      } else if (view === 'combat') {
        // fuse any pair, play everything affordable, then end the turn
        let fused = true;
        while (fused) {
          fused = false;
          outer: for (let i = 0; i < combat.hand.length; i++) {
            for (let j = i + 1; j < combat.hand.length; j++) {
              if (canFuse(combat.hand[i], combat.hand[j])) {
                ui.fusing = true; ui.fusePicks = [i, j];
                combatActions.confirmFuse();
                fused = true;
                break outer;
              }
            }
          }
        }
        let played = true;
        while (played && !combat.over) {
          played = false;
          const i = combat.hand.findIndex((c) => c.cost <= combat.energy);
          if (i >= 0) { combatActions.cardClicked(i); played = true; }
        }
        if (!combat.over) combatActions.endTurn();
        if (combat.over && combat.won) { run.kills++; showReward(currentNode); }
        else if (combat.over) showRunEnd(false);
      } else if (view === 'reward') {
        run.deck.push(rollRewards(run.rng, 1)[0]);
        finishRoom(currentNode);
      } else if (view === 'rest' || view === 'forge') {
        finishRoom(currentNode);
      } else break;
    }
    document.title = `AUTOTEST view=${view} floor=${run.floor} hp=${run.hp} ` +
      `kills=${run.kills} fusions=${run.fusions} deck=${run.deck.length} errors=${errors.length}`;
  } catch (err) {
    document.title = `AUTOTEST FAILED ${err.message}`;
  }
}

const shot = location.hash.replace('#shot=', '');
if (params.has('autotest')) autotest();
else if (['combat', 'map', 'reward', 'end'].includes(shot)) shotState(shot);
else { newRun(1); show('title'); }
