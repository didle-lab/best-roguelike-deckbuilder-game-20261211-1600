// The climb itself: deck, gold, health carried between fights, the map, and which screen is up.
// Every screen change goes through this module, so the run can never hold two truths at once.

import { PLAYER, RUN } from './config.js';
import { CARDS, rewardChoices, startingDeck } from './cards.js';
import { makeEncounter } from './enemies.js';
import { generateMap } from './map.js';
import { createRandom, pick, randInt } from './random.js';
import { createCombat, startPlayerTurn } from './combat.js';

export function createRun(seed) {
  return {
    seed,
    rng: createRandom(seed),
    screen: 'title',
    /** Staged only for the screenshot: the title floats over a dimmed map. */
    titlePreview: false,
    floor: 0,
    gold: RUN.startGold,
    hp: PLAYER.maxHp,
    maxHp: PLAYER.maxHp,
    deck: startingDeck(),
    map: null,
    node: null,
    combat: null,
    reward: null,
    shop: null,
    rest: null,
    message: '',
    stats: { kills: 0, goldEarned: 0, cardsEarned: 0 },
    over: null,
  };
}

export function beginRun(run) {
  run.map = generateMap(run.rng);
  run.screen = 'map';
}

/** The nodes the player may click right now: the bottom row at the start, else the current one's paths. */
export function availableNodes(run) {
  if (!run.map) return [];
  if (run.node === null) return run.map.rows[0].map((_, index) => index);
  return run.map.rows[run.node.row][run.node.index].next;
}

export function enterNode(run, index) {
  const rowIndex = run.node === null ? 0 : run.node.row + 1;
  const node = run.map.rows[rowIndex][index];
  run.node = node;
  run.floor = rowIndex + 1;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    const kind = node.type === 'battle' ? 'normal' : node.type;
    const enemies = makeEncounter(run.rng, run.floor, kind);
    run.combat = createCombat(run.rng, enemies, run.floor, run.deck, run.hp, run.maxHp);
    startPlayerTurn(run.combat);
    run.screen = 'combat';
  } else if (node.type === 'rest') {
    run.rest = { removeOpen: false };
    run.screen = 'rest';
  } else if (node.type === 'shop') {
    run.shop = makeShop(run.rng, run.floor);
    run.screen = 'shop';
  } else if (node.type === 'treasure') {
    const gold = randInt(run.rng, RUN.treasureGold[0], RUN.treasureGold[1]);
    run.gold += gold;
    run.stats.goldEarned += gold;
    run.message = `An ink-sealed cache: +${gold} gold.`;
    run.screen = 'treasure';
  }
}

function makeShop(rng, floor) {
  const pool = Object.values(CARDS).filter((card) => card.rarity !== 'basic');
  const items = [];
  let guard = 0;
  while (items.length < 3 && guard < 100) {
    guard += 1;
    const card = pick(rng, pool);
    if (items.some((item) => item.cardId === card.id)) continue;
    const price = RUN.cardPrices[card.rarity]
      + randInt(rng, -RUN.priceJitter, RUN.priceJitter)
      + floor * 2;
    items.push({ cardId: card.id, price, sold: false });
  }
  return { items, removalCost: RUN.removalCost, removalOpen: false, removalUsed: false };
}

export function buyCard(run, itemIndex) {
  const item = run.shop.items[itemIndex];
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price;
  run.deck.push(item.cardId);
  run.stats.cardsEarned += 1;
  item.sold = true;
  return true;
}

/** Tears one card out of the deck. `cost` is what the shop charges; rest sites are free. */
export function removeCard(run, deckIndex, cost = 0) {
  if (run.gold < cost) return false;
  run.gold -= cost;
  run.deck.splice(deckIndex, 1);
  return true;
}

export function restHeal(run) {
  const amount = Math.round(run.maxHp * RUN.restHealPct);
  run.hp = Math.min(run.maxHp, run.hp + amount);
  leaveNode(run);
}

export function leaveNode(run) {
  run.shop = null;
  run.rest = null;
  run.message = '';
  run.screen = 'map';
}

/** Called the moment combat ends in victory: gold, rewards, or the final page. */
export function resolveCombatWin(run) {
  run.hp = run.combat.player.hp;
  run.stats.kills += run.combat.enemies.length;
  if (run.node.type === 'boss') {
    run.over = {
      won: true,
      floor: run.floor,
      kills: run.stats.kills,
      goldEarned: run.stats.goldEarned,
      deckSize: run.deck.length,
      hp: run.hp,
      maxHp: run.maxHp,
    };
    run.combat = null;
    run.screen = 'end';
    return;
  }
  const range = run.node.type === 'elite' ? RUN.rewardGoldElite : RUN.rewardGold;
  const gold = randInt(run.rng, range[0], range[1]);
  run.gold += gold;
  run.stats.goldEarned += gold;
  run.reward = { gold, choices: rewardChoices(run.rng, run.floor) };
  run.screen = 'reward';
}

export function takeRewardCard(run, choiceIndex) {
  run.deck.push(run.reward.choices[choiceIndex].id);
  run.stats.cardsEarned += 1;
  leaveReward(run);
}

export function skipReward(run) {
  leaveReward(run);
}

function leaveReward(run) {
  run.reward = null;
  run.combat = null;
  run.screen = 'map';
}

/** Called the moment combat ends in defeat: the run is over, the page closes. */
export function failRun(run) {
  run.over = {
    won: false,
    floor: run.floor,
    kills: run.stats.kills,
    goldEarned: run.stats.goldEarned,
    deckSize: run.deck.length,
    hp: 0,
    maxHp: run.maxHp,
  };
  run.combat = null;
  run.screen = 'end';
}