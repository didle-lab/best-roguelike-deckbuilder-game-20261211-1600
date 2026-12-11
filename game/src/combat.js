// Combat rules as a pure state machine: play cards, end the turn, the enemies answer. No DOM,
// no timers — main.js and render.js only read and show what this module decides.

import { PLAYER, STATUS } from './config.js';
import { CARDS } from './cards.js';
import { chooseIntent } from './enemies.js';
import { shuffle } from './random.js';

export function createCombat(rng, enemies, floor, deck, hp, maxHp) {
  const state = {
    rng,
    floor,
    turn: 1,
    over: null,
    player: {
      hp, maxHp,
      block: 0, energy: PLAYER.energy,
      strength: 0, weak: 0, vulnerable: 0,
    },
    enemies,
    draw: shuffle(rng, deck),
    hand: [],
    discard: [],
    log: [],
    selected: -1,
  };
  return state;
}

function log(state, text, tone = 'plain') {
  state.log.push({ text, tone });
  if (state.log.length > 40) state.log.shift();
}

function living(enemies) {
  return enemies.filter((enemy) => enemy.hp > 0);
}

function drawCards(state, count) {
  for (let i = 0; i < count; i += 1) {
    if (state.hand.length >= PLAYER.maxHand) break;
    if (state.draw.length === 0) {
      if (state.discard.length === 0) break;
      state.draw = shuffle(state.rng, state.discard);
      state.discard = [];
      log(state, 'The discard pile becomes the draw pile again.', 'muted');
    }
    state.hand.push(state.draw.pop());
  }
}

export function startPlayerTurn(state) {
  state.player.block = 0;
  state.player.energy = PLAYER.energy;
  drawCards(state, PLAYER.handSize);
  log(state, `Turn ${state.turn}: your move.`, 'turn');
}

export function canPlay(state, handIndex) {
  const card = CARDS[state.hand[handIndex]];
  return !!card && card.cost <= state.player.energy;
}

export function playCard(state, handIndex, targetIndex = 0) {
  if (state.over) return false;
  const cardId = state.hand[handIndex];
  const card = CARDS[cardId];
  if (!card || card.cost > state.player.energy) return false;
  state.player.energy -= card.cost;
  state.hand.splice(handIndex, 1);
  state.discard.push(cardId);
  state.selected = -1;
  applyCard(state, card, targetIndex);
  checkOver(state);
  return true;
}

function attackDamage(state, base, attacker, target) {
  let dmg = base + attacker.strength;
  if (attacker.weak > 0) dmg = Math.floor(dmg * STATUS.weakFactor);
  if (target.vulnerable > 0) dmg = Math.floor(dmg * STATUS.vulnerableFactor);
  return Math.max(0, dmg);
}

function hitEnemy(state, enemy, dmg) {
  const absorbed = Math.min(enemy.block, dmg);
  enemy.block -= absorbed;
  enemy.hp = Math.max(0, enemy.hp - (dmg - absorbed));
}

function applyCard(state, card, targetIndex) {
  const player = state.player;
  log(state, `You play ${card.name}.`, 'play');
  const targets = card.target === 'all'
    ? living(state.enemies)
    : card.target === 'enemy'
      ? [state.enemies[targetIndex]].filter((enemy) => enemy && enemy.hp > 0)
      : [];
  if (card.damage) {
    for (const enemy of targets) {
      for (let hit = 0; hit < (card.hits ?? 1); hit += 1) {
        const dmg = attackDamage(state, card.damage, player, enemy);
        hitEnemy(state, enemy, dmg);
        log(state, `${card.name} hits ${enemy.name} for ${dmg}.`, 'dmg');
      }
    }
  }
  if (card.block) {
    player.block += card.block;
    log(state, `You gain ${card.block} Block.`, 'block');
  }
  if (card.draw) drawCards(state, card.draw);
  if (card.heal) {
    player.hp = Math.min(player.maxHp, player.hp + card.heal);
    log(state, `You restore ${card.heal} HP.`, 'heal');
  }
  if (card.strength) {
    player.strength += card.strength;
    log(state, `You gain ${card.strength} Strength.`, 'power');
  }
  if (card.weak) for (const enemy of targets) enemy.weak += card.weak;
  if (card.vulnerable) for (const enemy of targets) enemy.vulnerable += card.vulnerable;
}

function resolveIntent(state, enemy) {
  const move = enemy.intent;
  enemy.history.push(move);
  if (enemy.history.length > 4) enemy.history.shift();
  if (move.move === 'attack') {
    const hits = move.hits ?? 1;
    for (let i = 0; i < hits; i += 1) {
      let dmg = move.value + enemy.attackBonus + enemy.strength;
      if (enemy.weak > 0) dmg = Math.floor(dmg * STATUS.weakFactor);
      if (state.player.vulnerable > 0) dmg = Math.floor(dmg * STATUS.vulnerableFactor);
      dmg = Math.max(0, dmg);
      const absorbed = Math.min(state.player.block, dmg);
      state.player.block -= absorbed;
      state.player.hp = Math.max(0, state.player.hp - (dmg - absorbed));
      log(state, `${enemy.name} hits you for ${dmg}.`, 'hurt');
      if (state.player.hp <= 0) break;
    }
  } else if (move.move === 'defend') {
    enemy.block += move.value;
    log(state, `${enemy.name} braces. +${move.value} Block.`, 'muted');
  } else if (move.move === 'buff') {
    enemy.strength += move.value;
    log(state, `${enemy.name} swells with power. +${move.value} Strength.`, 'muted');
  } else if (move.move === 'debuff') {
    if (move.weak) state.player.weak += move.weak;
    if (move.vulnerable) state.player.vulnerable += move.vulnerable;
    const words = [];
    if (move.weak) words.push(`${move.weak} Weak`);
    if (move.vulnerable) words.push(`${move.vulnerable} Vulnerable`);
    log(state, `${enemy.name} curses you: ${words.join(', ')}.`, 'hurt');
  }
  chooseIntent(enemy, state.rng);
}

function tickStatuses(unit) {
  if (unit.weak > 0) unit.weak -= 1;
  if (unit.vulnerable > 0) unit.vulnerable -= 1;
}

function checkOver(state) {
  if (living(state.enemies).length === 0) {
    state.over = 'win';
    return true;
  }
  if (state.player.hp <= 0) {
    state.over = 'lose';
    return true;
  }
  return false;
}

export function isOver(state) {
  return state.over !== null;
}

export function endTurn(state) {
  if (state.over) return;
  state.discard.push(...state.hand);
  state.hand = [];
  state.selected = -1;
  log(state, 'You end the turn.', 'muted');
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    enemy.block = 0;
    resolveIntent(state, enemy);
    if (state.player.hp <= 0) {
      checkOver(state);
      return;
    }
  }
  tickStatuses(state.player);
  for (const enemy of state.enemies) tickStatuses(enemy);
  state.turn += 1;
  startPlayerTurn(state);
}