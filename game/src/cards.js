// The card pool: every card a deck can contain, the description built from its numbers, and the
// rolls that offer new cards after a fight. Cards are pure data — effects are read by combat.js.

import { RARITY_WEIGHTS } from './config.js';

export const CARDS = {
  strike: {
    id: 'strike', name: 'Strike', cost: 1, type: 'attack', rarity: 'basic', target: 'enemy',
    damage: 6, hits: 1, flavor: 'A clean stroke. Nothing wasted.',
  },
  guard: {
    id: 'guard', name: 'Guard', cost: 1, type: 'skill', rarity: 'basic', target: 'self',
    block: 5, flavor: 'Ink hardens where you draw it.',
  },
  jab: {
    id: 'jab', name: 'Jab', cost: 1, type: 'attack', rarity: 'common', target: 'enemy',
    damage: 4, hits: 2, flavor: 'Quick, mean, and to the point.',
  },
  splatter: {
    id: 'splatter', name: 'Splatter', cost: 1, type: 'attack', rarity: 'common', target: 'all',
    damage: 4, hits: 1, flavor: 'The page fights back.',
  },
  feint: {
    id: 'feint', name: 'Feint', cost: 1, type: 'skill', rarity: 'common', target: 'enemy',
    weak: 1, flavor: 'Show a phantom; it flinches.',
  },
  inkwell: {
    id: 'inkwell', name: 'Ink Well', cost: 1, type: 'skill', rarity: 'common', target: 'self',
    draw: 2, flavor: 'Dip deep. Draw deeper.',
  },
  veil: {
    id: 'veil', name: 'Veil', cost: 1, type: 'skill', rarity: 'common', target: 'self',
    block: 7, flavor: 'A page turns between you.',
  },
  squall: {
    id: 'squall', name: 'Squall', cost: 1, type: 'attack', rarity: 'common', target: 'enemy',
    damage: 5, hits: 1, draw: 1, flavor: 'A sudden gust across the wet ink.',
  },
  siphon: {
    id: 'siphon', name: 'Siphon Script', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy',
    damage: 5, hits: 1, heal: 3, flavor: 'What spills from them feeds you.',
  },
  blinding: {
    id: 'blinding', name: 'Blinding Haze', cost: 1, type: 'skill', rarity: 'uncommon', target: 'all',
    vulnerable: 2, flavor: 'Too much ink, not enough light.',
  },
  sablecloak: {
    id: 'sablecloak', name: 'Sable Cloak', cost: 2, type: 'skill', rarity: 'uncommon', target: 'self',
    block: 12, flavor: 'Woven from the darkest stroke.',
  },
  crimson: {
    id: 'crimson', name: 'Crimson Sigil', cost: 1, type: 'power', rarity: 'uncommon', target: 'self',
    strength: 2, flavor: 'The old sigils still burn.',
  },
  quillstorm: {
    id: 'quillstorm', name: 'Quillstorm', cost: 2, type: 'attack', rarity: 'uncommon', target: 'all',
    damage: 3, hits: 3, flavor: 'A hundred nibs at once.',
  },
  grand: {
    id: 'grand', name: 'Grand Flourish', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy',
    damage: 10, hits: 1, block: 6, flavor: 'A flourish bold enough to stop a blow.',
  },
  inkflood: {
    id: 'inkflood', name: 'Ink Flood', cost: 3, type: 'attack', rarity: 'rare', target: 'all',
    damage: 12, hits: 1, weak: 1, flavor: 'The margins overflow.',
  },
  sigilquill: {
    id: 'sigilquill', name: 'Sigil of the Quill', cost: 2, type: 'power', rarity: 'rare', target: 'self',
    strength: 3, flavor: 'Every stroke lands true.',
  },
  finaldraft: {
    id: 'finaldraft', name: 'Final Draft', cost: 2, type: 'attack', rarity: 'rare', target: 'enemy',
    damage: 16, hits: 1, flavor: 'One line. The only one that matters.',
  },
};

/** The nine cards every climb starts with. */
export function startingDeck() {
  return ['strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard', 'splatter'];
}

/** Builds the text a card shows from its numbers, so description and effect can never drift. */
export function cardText(card) {
  const parts = [];
  if (card.damage) {
    const to = card.target === 'all' ? 'all enemies' : 'an enemy';
    parts.push(card.hits > 1
      ? `Deal ${card.damage} damage ${card.hits} times to ${to}.`
      : `Deal ${card.damage} damage to ${to}.`);
  }
  if (card.block) parts.push(`Gain ${card.block} Block.`);
  if (card.draw) parts.push(`Draw ${card.draw} card${card.draw > 1 ? 's' : ''}.`);
  if (card.heal) parts.push(`Restore ${card.heal} HP.`);
  if (card.strength) parts.push(`Gain ${card.strength} Strength.`);
  if (card.weak) parts.push(`Apply ${card.weak} Weak.`);
  if (card.vulnerable) parts.push(`Apply ${card.vulnerable} Vulnerable.`);
  return parts.join(' ');
}

/** Offers `count` distinct non-basic cards; the deeper the floor, the likelier a rare shows up. */
export function rewardChoices(rng, floor, count = 3) {
  const pool = Object.values(CARDS).filter((card) => card.rarity !== 'basic');
  const floorBonus = Math.min(6, floor);
  const out = [];
  let guard = 0;
  while (out.length < count && guard < 300) {
    guard += 1;
    const card = pool[Math.floor(rng() * pool.length)];
    if (out.some((taken) => taken.id === card.id)) continue;
    const weight = RARITY_WEIGHTS[card.rarity] + (card.rarity === 'rare' ? floorBonus : 0);
    // Acceptance sampling against the heaviest weight: cheap, exact enough, and seeded.
    if (rng() * 72 <= weight) out.push(card);
  }
  return out;
}