// Card pool for EMBERFUSE. Every card has an element (ember, frost, thorn,
// void): two cards of the same element in hand can FUSE into one EVOLVED
// card whose effects add together with a bonus. Effects are plain numbers
// so combat.js can apply them and render.js can print them on the card face.

export const ELEMENTS = {
  ember: { label: 'EMBER', icon: '🔥' },
  frost: { label: 'FROST', icon: '❄️' },
  thorn: { label: 'THORN', icon: '🌿' },
  void:  { label: 'VOID',  icon: '🌀' },
};

// fx keys: dmg, block, burn (damage each enemy turn), weak (enemy hits for
// 25% less), draw, energy, heal, strength (your attacks hit harder).
export const CARD_POOL = [
  { id: 'ember-jab',    name: 'Ember Jab',    elem: 'ember', cost: 1, art: '👊', fx: { dmg: 6 } },
  { id: 'cinder-arc',   name: 'Cinder Arc',   elem: 'ember', cost: 1, art: '🌋', fx: { dmg: 5, burn: 2 } },
  { id: 'slag-hammer',  name: 'Slag Hammer',  elem: 'ember', cost: 2, art: '🔨', fx: { dmg: 13 } },
  { id: 'kindle-heart', name: 'Kindle Heart', elem: 'ember', cost: 1, art: '❤️‍🔥', fx: { strength: 2 } },
  { id: 'ash-shield',   name: 'Ash Shield',   elem: 'ember', cost: 1, art: '🛡️', fx: { block: 8 } },
  { id: 'frost-bite',   name: 'Frost Bite',   elem: 'frost', cost: 1, art: '🧊', fx: { dmg: 5, weak: 1 } },
  { id: 'glacier-wall', name: 'Glacier Wall', elem: 'frost', cost: 2, art: '🏔️', fx: { block: 15 } },
  { id: 'cold-snap',    name: 'Cold Snap',    elem: 'frost', cost: 0, art: '🥶', fx: { dmg: 3, draw: 1 } },
  { id: 'rime-lance',   name: 'Rime Lance',   elem: 'frost', cost: 2, art: '🔱', fx: { dmg: 11, weak: 1 } },
  { id: 'thorn-whip',   name: 'Thorn Whip',   elem: 'thorn', cost: 1, art: '🌵', fx: { dmg: 7 } },
  { id: 'bark-armor',   name: 'Bark Armor',   elem: 'thorn', cost: 1, art: '🪵', fx: { block: 7, heal: 2 } },
  { id: 'seed-burst',   name: 'Seed Burst',   elem: 'thorn', cost: 1, art: '🌱', fx: { dmg: 4, draw: 2 } },
  { id: 'briar-crown',  name: 'Briar Crown',  elem: 'thorn', cost: 2, art: '👑', fx: { dmg: 9, block: 9 } },
  { id: 'void-tap',     name: 'Void Tap',     elem: 'void',  cost: 0, art: '🔮', fx: { energy: 1, draw: 1 } },
  { id: 'gravity-well', name: 'Gravity Well', elem: 'void',  cost: 2, art: '🕳️', fx: { dmg: 10, weak: 2 } },
  { id: 'echo-blade',   name: 'Echo Blade',   elem: 'void',  cost: 1, art: '🗡️', fx: { dmg: 8 } },
  { id: 'star-mend',    name: 'Star Mend',    elem: 'void',  cost: 1, art: '✨', fx: { heal: 6, block: 4 } },
  { id: 'nova-core',    name: 'Nova Core',    elem: 'ember', cost: 3, art: '☄️', fx: { dmg: 20, burn: 4 } },
];

const byId = new Map(CARD_POOL.map((c) => [c.id, c]));
let uid = 0;

// A deck card is a fresh instance so fusing/upgrading never edits the pool.
export function makeCard(id) {
  const base = byId.get(id);
  return { ...base, fx: { ...base.fx }, uid: ++uid, evolved: false };
}

export function starterDeck() {
  return [
    'ember-jab', 'ember-jab', 'ember-jab', 'cinder-arc',
    'ash-shield', 'ash-shield', 'frost-bite', 'thorn-whip',
    'bark-armor', 'cold-snap',
  ].map(makeCard);
}

// The heart of the game: fuse two same-element cards into one EVOLVED card.
// Cost is the dearer parent; every effect adds up, damage and block gain a
// fusion bonus, and the name grows a crown so the evolution reads at a glance.
export function fuseCards(a, b) {
  const fx = {};
  for (const src of [a.fx, b.fx]) {
    for (const [k, v] of Object.entries(src)) fx[k] = (fx[k] || 0) + v;
  }
  if (fx.dmg) fx.dmg += 4;
  if (fx.block) fx.block += 4;
  if (fx.burn) fx.burn += 2;
  return {
    id: `fused-${a.id}-${b.id}`,
    name: `${a.name.split(' ')[0]}-${b.name.split(' ')[0]} Prime`,
    elem: a.elem,
    cost: Math.max(a.cost, b.cost),
    art: '🌟',
    fx,
    uid: ++uid,
    evolved: true,
  };
}

export function canFuse(a, b) {
  return a && b && a.uid !== b.uid && a.elem === b.elem;
}

// One readable line per effect, printed big on the card face.
export function cardText(card) {
  const f = card.fx;
  const lines = [];
  if (f.dmg) lines.push(`Deal ${f.dmg} damage`);
  if (f.block) lines.push(`Gain ${f.block} Block`);
  if (f.burn) lines.push(`Apply ${f.burn} Burn`);
  if (f.weak) lines.push(`Enemy Weak ${f.weak}`);
  if (f.draw) lines.push(`Draw ${f.draw}`);
  if (f.energy) lines.push(`+${f.energy} Energy`);
  if (f.heal) lines.push(`Heal ${f.heal} HP`);
  if (f.strength) lines.push(`+${f.strength} Strength`);
  return lines.join('. ') + '.';
}

// Three reward choices: distinct cards, weighted toward the run's elements.
export function rollRewards(rng, count = 3) {
  const picks = [];
  const bag = [...CARD_POOL];
  while (picks.length < count && bag.length) {
    const i = Math.floor(rng() * bag.length);
    picks.push(makeCard(bag.splice(i, 1)[0].id));
  }
  return picks;
}
