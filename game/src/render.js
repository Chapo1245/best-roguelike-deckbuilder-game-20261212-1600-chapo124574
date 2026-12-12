// DOM rendering: big labels, big numbers, cards readable when shrunk.
// Every screen is rebuilt from state on each action — small game, no diffing.

import { ELEMENTS, cardText } from './cards.js';
import { ROOM_KINDS } from './map.js';
import { intentHint, nextIntent } from './enemies.js';

export const el = (tag, cls, html) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html !== undefined) node.innerHTML = html;
  return node;
};

export function cardEl(card, opts = {}) {
  const node = el('div', `card ${card.elem}${opts.dim ? ' unaffordable' : ''}${opts.picked ? ' fuse-pick' : ''}`);
  node.innerHTML =
    `<div class="cost">${card.cost}</div>` +
    (card.evolved ? '<div class="evolved-tag">★ EVOLVED</div>' : '') +
    `<div class="elem">${ELEMENTS[card.elem].icon} ${ELEMENTS[card.elem].label}</div>` +
    `<div class="cname">${card.name}</div>` +
    `<div class="art">${card.art}</div>` +
    `<div class="ctext">${cardText(card)}</div>`;
  if (opts.onClick) node.addEventListener('click', opts.onClick);
  return node;
}

function badges(pairs) {
  return pairs.filter(([, v]) => v > 0)
    .map(([cls, v, label]) => `<span class="badge ${cls}">${label} ${v}</span>`).join('');
}

function fighterBox(id, art, name, hp, maxHp, badgeHtml) {
  const box = el('div', 'fighter');
  box.id = id;
  const pct = Math.max(0, Math.min(100, (100 * hp) / maxHp));
  box.innerHTML =
    `<div class="sprite">${art}</div><div class="name">${name}</div>` +
    `<div class="hpbar"><div class="hpfill" style="width:${pct}%"></div>` +
    `<div class="hptext">HP ${Math.max(0, hp)} / ${maxHp}</div></div>` +
    `<div class="badges">${badgeHtml}</div>`;
  return box;
}

// The combat screen: hero vs enemy, INTENT banner, ENERGY orb, draw and
// discard piles, the HAND fanned along the bottom, END TURN button.
export function renderCombat(screen, run, combat, ui, actions) {
  screen.innerHTML = '';
  const arena = el('div');
  arena.id = 'arena';
  arena.appendChild(el('div', 'ground'));

  const banner = el('div');
  banner.id = 'vs-banner';
  banner.innerHTML =
    `<div class="room">${combat.enemy.tier.toUpperCase()} ROOM · FLOOR ${run.floor}</div>` +
    `<div class="turn">YOUR TURN ${combat.turn}</div>`;
  arena.appendChild(banner);
  arena.appendChild(el('div', '', combat.log)).id = 'log';

  const intent = nextIntent(combat.enemy);
  const intentBox = el('div');
  intentBox.id = 'intent';
  intentBox.innerHTML =
    `<label>⚠ ENEMY INTENT</label><div class="what">${intent.label}</div>` +
    `<div class="sub">${intentHint(intent)}</div>`;
  arena.appendChild(intentBox);

  arena.appendChild(fighterBox('hero-box', '🧙', 'YOU · THE SMITH', run.hp, run.maxHp,
    badges([['block', combat.heroBlock, '🛡️ BLOCK'],
            ['strength', combat.heroStrength, '💪 STR'],
            ['weak', combat.heroWeak, '🌀 WEAK']])));
  arena.appendChild(fighterBox('enemy-box', combat.enemy.art, combat.enemy.name,
    combat.enemy.hp, combat.enemy.maxHp,
    badges([['block', combat.enemy.block, '🛡️ BLOCK'],
            ['burn', combat.enemy.burn, '🔥 BURN'],
            ['weak', combat.enemy.weak, '🌀 WEAK'],
            ['strength', combat.enemy.strength, '💪 STR']])));

  const zone = el('div');
  zone.id = 'hand-zone';
  const energy = el('div');
  energy.id = 'energy';
  energy.innerHTML = `<label>⚡ ENERGY</label><div class="orb">${combat.energy}/${combat.maxEnergy}</div>`;
  zone.appendChild(energy);
  for (const [id, label, count] of [
    ['pile-draw', 'DRAW PILE', combat.drawPile.length],
    ['pile-discard', 'DISCARD', combat.discardPile.length],
  ]) {
    const pile = el('div', 'pile');
    pile.id = id;
    pile.innerHTML = `<label>${label}</label><div class="stack"></div><div class="count">${count}</div>`;
    zone.appendChild(pile);
  }
  const endBtn = el('button', '', 'END<br>TURN ⏎');
  endBtn.id = 'btn-end';
  endBtn.addEventListener('click', actions.endTurn);
  zone.appendChild(endBtn);

  zone.appendChild(el('div', '', '— YOUR HAND —')).id = 'hand-label';
  const hand = el('div');
  hand.id = 'hand';
  combat.hand.forEach((card, i) => {
    hand.appendChild(cardEl(card, {
      dim: card.cost > combat.energy && !ui.fusing,
      picked: ui.fusePicks.includes(i),
      onClick: () => actions.cardClicked(i),
    }));
  });
  zone.appendChild(hand);
  arena.appendChild(zone);

  const fuseBar = el('div', ui.fusing ? 'show' : '');
  fuseBar.id = 'fuse-bar';
  const ready = ui.fusePicks.length === 2;
  fuseBar.innerHTML = `<span class="big">🔥 FUSE: pick 2 cards of the same element → 1 EVOLVED card</span>`;
  const go = el('button', '', ready ? 'FUSE THEM! ★' : `PICK ${2 - ui.fusePicks.length} MORE`);
  go.disabled = !ready;
  go.addEventListener('click', actions.confirmFuse);
  const cancel = el('button', 'ghost', 'CANCEL');
  cancel.addEventListener('click', actions.cancelFuse);
  fuseBar.append(go, cancel);
  arena.appendChild(fuseBar);

  screen.appendChild(arena);
}

// The map screen: branching rooms, road taken lit green, open rooms pulsing.
export function renderMap(screen, run, actions) {
  screen.innerHTML = '';
  const panel = el('div', 'panel');
  panel.innerHTML =
    `<h1>🗺️ MAP — CHOOSE YOUR ROAD</h1>` +
    `<h2>7 floors through the Ashen Deep · the road ends at THE FURNACE KING 👹</h2>`;
  const wrap = el('div');
  wrap.id = 'map-wrap';
  const W = 1120, H = 470;
  let lines = '';
  for (const floor of run.map.floors) {
    for (const node of floor) {
      for (const id of node.next) {
        const to = run.map.floors.flat().find((n) => n.id === id);
        const lit = node.state === 'done' && (to.state === 'done' || to.state === 'open');
        lines += `<line x1="${node.x * W}" y1="${H - 46 - node.y * (H - 110)}" ` +
          `x2="${to.x * W}" y2="${H - 46 - to.y * (H - 110)}" ` +
          `stroke="${lit ? '#69f0ae' : '#8d5a2b'}" stroke-width="${lit ? 6 : 4}" ` +
          `stroke-dasharray="${lit ? '' : '9 8'}"/>`;
      }
    }
  }
  wrap.innerHTML = `<svg width="${W}" height="${H}">${lines}</svg>`;
  for (const floor of run.map.floors) {
    for (const node of floor) {
      const kind = ROOM_KINDS[node.kind];
      const isHere = run.map.currentId === node.id;
      const div = el('div',
        `node ${node.kind} ${node.state}${isHere ? ' here' : ''}`);
      div.style.left = `${node.x * W}px`;
      div.style.top = `${H - 86 - node.y * (H - 110)}px`;
      div.innerHTML = `<div class="dot">${kind.icon}</div>` +
        `<div class="nlabel">${kind.label}${isHere ? ' · YOU' : ''}</div>`;
      if (node.state === 'open') div.addEventListener('click', () => actions.enterRoom(node));
      wrap.appendChild(div);
    }
  }
  panel.appendChild(wrap);
  screen.appendChild(panel);
}

// Reward / rest / forge / deck / help / run-end panels share one shell.
export function renderPanel(screen, title, subtitle) {
  screen.innerHTML = '';
  const panel = el('div', 'panel');
  panel.innerHTML = `<h1>${title}</h1><h2>${subtitle}</h2>`;
  screen.appendChild(panel);
  return panel;
}

export function statBoxes(pairs) {
  const row = el('div', 'stats-row');
  row.innerHTML = pairs.map(([label, value]) =>
    `<div class="box"><label>${label}</label><b>${value}</b></div>`).join('');
  return row;
}

export function toast(message) {
  const node = document.getElementById('toast');
  node.textContent = message;
  node.classList.add('show');
  setTimeout(() => node.classList.remove('show'), 1600);
}
