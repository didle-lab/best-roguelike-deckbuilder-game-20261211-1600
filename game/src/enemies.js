// The bestiary: every creature, the moves it can choose, and how it picks the next intent.
// Intents are visible before they land — reading them is the core of the fight.

import { ATTACK_BONUS_PER_FLOORS, ELITE_HP_SCALE, FLOOR_HP_SCALE } from './config.js';
import { pick } from './random.js';

export const ENEMIES = {
  blot: {
    id: 'blot', name: 'Blot', hp: 22, size: 1,
    moves: [
      { move: 'attack', value: 8, weight: 3 },
      { move: 'attack', value: 5, hits: 2, weight: 2 },
      { move: 'defend', value: 6, weight: 1 },
    ],
  },
  splatterling: {
    id: 'splatterling', name: 'Splatterling', hp: 15, size: 0.75,
    moves: [
      { move: 'attack', value: 4, hits: 2, weight: 3 },
      { move: 'attack', value: 7, weight: 2 },
      { move: 'defend', value: 4, weight: 1 },
    ],
  },
  inkghoul: {
    id: 'inkghoul', name: 'Ink Ghoul', hp: 26, size: 1.05,
    moves: [
      { move: 'attack', value: 10, weight: 3 },
      { move: 'defend', value: 7, weight: 2 },
      { move: 'debuff', weak: 1, weight: 2 },
    ],
  },
  smudge: {
    id: 'smudge', name: 'Smudge', hp: 20, size: 0.85,
    moves: [
      { move: 'attack', value: 7, weight: 3 },
      { move: 'debuff', weak: 1, weight: 2 },
      { move: 'defend', value: 6, weight: 2 },
    ],
  },
  quillwraith: {
    id: 'quillwraith', name: 'Quill Wraith', hp: 24, size: 1,
    moves: [
      { move: 'buff', value: 2, weight: 2 },
      { move: 'attack', value: 9, weight: 3 },
      { move: 'defend', value: 5, weight: 1 },
    ],
  },
  marginalia: {
    id: 'marginalia', name: 'Marginalia', hp: 26, size: 0.95,
    moves: [
      { move: 'debuff', vulnerable: 2, weight: 2 },
      { move: 'attack', value: 8, weight: 3 },
      { move: 'attack', value: 5, hits: 2, weight: 2 },
    ],
  },
  papergolem: {
    id: 'papergolem', name: 'Paper Golem', hp: 32, size: 1.25,
    moves: [
      { move: 'defend', value: 7, weight: 2 },
      { move: 'attack', value: 11, weight: 3 },
      { move: 'attack', value: 9, vulnerable: 1, weight: 1 },
    ],
  },
  archivist: {
    id: 'archivist', name: 'The Archivist', hp: 66, size: 1.6, boss: true,
    moves: [
      { move: 'attack', value: 10, weight: 3 },
      { move: 'attack', value: 7, hits: 2, weight: 2 },
      { move: 'defend', value: 10, weight: 1 },
      { move: 'debuff', weak: 2, weight: 1 },
      { move: 'attack', value: 13, weight: 2 },
      { move: 'buff', value: 2, weight: 1 },
    ],
  },
};

const ELITE_POOL = ['blot', 'inkghoul', 'quillwraith', 'marginalia', 'papergolem'];
const NORMAL_POOL = ['blot', 'splatterling', 'inkghoul', 'smudge', 'quillwraith', 'marginalia'];
const DEEP_POOL = ['papergolem'];

export function makeEnemy(rng, id, floor, elite = false) {
  const base = ENEMIES[id];
  const scale = base.boss ? 1 : 1 + FLOOR_HP_SCALE * (floor - 1);
  const hp = Math.round(base.hp * scale * (elite ? ELITE_HP_SCALE : 1));
  const enemy = {
    id,
    name: elite ? `Elder ${base.name}` : base.name,
    hp,
    maxHp: hp,
    size: base.size * (elite ? 1.15 : 1),
    boss: !!base.boss,
    elite,
    block: 0,
    strength: 0,
    weak: 0,
    vulnerable: 0,
    moves: base.moves,
    history: [],
    attackBonus: Math.floor((floor - 1) / ATTACK_BONUS_PER_FLOORS),
    intent: null,
  };
  chooseIntent(enemy, rng);
  return enemy;
}

/** Picks the next move, avoiding the one it just used twice in a row when possible. */
export function chooseIntent(enemy, rng) {
  const recent = enemy.history.slice(-2);
  let candidates = enemy.moves;
  if (recent.length === 2 && recent[0] === recent[1]) {
    const notRecent = enemy.moves.filter((move) => move !== recent[0]);
    if (notRecent.length > 0) candidates = notRecent;
  }
  const total = candidates.reduce((sum, move) => sum + move.weight, 0);
  let roll = rng() * total;
  for (const move of candidates) {
    roll -= move.weight;
    if (roll < 0) {
      enemy.intent = move;
      return;
    }
  }
  enemy.intent = candidates[candidates.length - 1];
}

/** Builds the list of foes for a node: one boss, an elite with a bodyguard, or a plain fight. */
export function makeEncounter(rng, floor, kind) {
  if (kind === 'boss') return [makeEnemy(rng, 'archivist', floor)];
  if (kind === 'elite') {
    const list = [makeEnemy(rng, pick(rng, ELITE_POOL), floor, true)];
    if (rng() < 0.5) list.push(makeEnemy(rng, pick(rng, ['splatterling', 'smudge']), floor));
    return list;
  }
  const pool = NORMAL_POOL.concat(floor >= 4 ? DEEP_POOL : []);
  const count = floor >= 2 && rng() < 0.45 ? 2 : 1;
  const list = [];
  for (let i = 0; i < count; i += 1) {
    // A second foe never doubles up on the heavy golem: one wall per fight, never two.
    const candidates = i > 0 ? NORMAL_POOL : pool;
    list.push(makeEnemy(rng, pick(rng, candidates), floor));
  }
  return list;
}