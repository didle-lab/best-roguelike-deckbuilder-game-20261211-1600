// Boot: builds the run, wires every data-action to its handler, and picks the mode from the URL.
// Normal play: ?seed=N fixes the climb. ?shot=start|play|end stages that screenshot scene.
// ?selftest plays seeded runs with an autopilot and reports the verdict in #status.

import {
  beginRun,
  buyCard,
  createRun,
  enterNode,
  failRun,
  leaveNode,
  removeCard,
  resolveCombatWin,
  restHeal,
  skipReward,
  takeRewardCard,
} from './run.js';
import { endTurn, playCard } from './combat.js';
import { CARDS } from './cards.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const root = document.getElementById('game');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : (Math.floor(Math.random() * 4294967296) || 1);

let run = createRun(seed);

function refresh() {
  render(root, run);
}

/** The screen stays 1280x720 and scales to the window; screenshots run at exactly 1. */
function fitScreen() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  document.documentElement.style.setProperty('--gscale', String(scale));
}
window.addEventListener('resize', fitScreen);
fitScreen();

/** After any combat action the fight may be over: hand the result to the run. */
function afterCombatAction() {
  const combat = run.combat;
  if (!combat) return;
  if (combat.over === 'win') resolveCombatWin(run);
  else if (combat.over === 'lose') failRun(run);
}

const handlers = {
  begin() {
    beginRun(run);
    refresh();
  },
  node(idx) {
    enterNode(run, idx);
    refresh();
  },
  card(idx) {
    const combat = run.combat;
    if (!combat || combat.over) return;
    const card = CARDS[combat.hand[idx]];
    if (!card || card.cost > combat.player.energy) return;
    if (card.target === 'enemy') {
      const living = combat.enemies
        .map((enemy, index) => ({ enemy, index }))
        .filter((entry) => entry.enemy.hp > 0);
      if (living.length === 1) playCard(combat, idx, living[0].index);
      else combat.selected = combat.selected === idx ? -1 : idx;
    } else {
      playCard(combat, idx, 0);
    }
    afterCombatAction();
    refresh();
  },
  target(idx) {
    const combat = run.combat;
    if (!combat || combat.over || combat.selected < 0) return;
    playCard(combat, combat.selected, idx);
    afterCombatAction();
    refresh();
  },
  endturn() {
    const combat = run.combat;
    if (!combat || combat.over) return;
    endTurn(combat);
    afterCombatAction();
    refresh();
  },
  rewardtake(idx) {
    takeRewardCard(run, idx);
    refresh();
  },
  rewardskip() {
    skipReward(run);
    refresh();
  },
  shopbuy(idx) {
    buyCard(run, idx);
    refresh();
  },
  shopremovalopen() {
    run.shop.removalOpen = true;
    refresh();
  },
  shopremovalcancel() {
    run.shop.removalOpen = false;
    refresh();
  },
  shopremove(idx) {
    if (removeCard(run, idx, run.shop.removalCost)) {
      run.shop.removalOpen = false;
      run.shop.removalUsed = true;
    }
    refresh();
  },
  restheal() {
    restHeal(run);
    refresh();
  },
  restremovalopen() {
    run.rest.removeOpen = true;
    refresh();
  },
  restremovalcancel() {
    run.rest.removeOpen = false;
    refresh();
  },
  restremove(idx) {
    if (removeCard(run, idx)) run.rest.removeOpen = false;
    refresh();
  },
  leave() {
    leaveNode(run);
    refresh();
  },
  again() {
    run = createRun(Math.floor(Math.random() * 4294967296) || 1);
    refresh();
  },
};

/** Space/Enter: whatever the current screen is waiting for. */
function primaryAction() {
  if (run.screen === 'title') handlers.begin();
  else if (run.screen === 'combat') handlers.endturn();
  else if (run.screen === 'reward') handlers.rewardskip();
  else if (run.screen === 'shop' || run.screen === 'treasure') handlers.leave();
  else if (run.screen === 'end') handlers.again();
}

function escapeAction() {
  if (run.combat && run.combat.selected >= 0) {
    run.combat.selected = -1;
    refresh();
  }
}

// --- Selftest: an autopilot that plays whole seeded runs, so a bug shows up as a stuck run ---

/** Total damage the living enemies' intents will deal this turn, after weak. */
function incomingDamage(combat) {
  let incoming = 0;
  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0) continue;
    const move = enemy.intent;
    if (move && move.move === 'attack') {
      let dmg = move.value + enemy.attackBonus + enemy.strength;
      if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
      incoming += dmg * (move.hits ?? 1);
    }
  }
  return incoming;
}

/** Index of the living enemy with the lowest HP, or -1. */
function weakestEnemy(combat) {
  let target = -1;
  let lowest = Infinity;
  combat.enemies.forEach((enemy, index) => {
    if (enemy.hp > 0 && enemy.hp < lowest) {
      lowest = enemy.hp;
      target = index;
    }
  });
  return target;
}

/** A reasonable player, not a perfect one: blocks what the intents say is coming, uses
 *  vulnerable and strength before swinging, finishes the weakest enemy, fills with draw/heal. */
function autopilotCombat(combat) {
  let guard = 0;
  while (!combat.over && guard < 300) {
    guard += 1;
    const threatened = incomingDamage(combat) > combat.player.block;
    let played = false;
    if (threatened) {
      for (let i = 0; i < combat.hand.length && !played; i += 1) {
        const card = CARDS[combat.hand[i]];
        if (card && card.block && card.cost <= combat.player.energy) {
          playCard(combat, i, 0);
          played = true;
        }
      }
    }
    if (!played) {
      for (let i = 0; i < combat.hand.length && !played; i += 1) {
        const card = CARDS[combat.hand[i]];
        if (!card || card.cost > combat.player.energy) continue;
        if (card.vulnerable && !combat.enemies.some((enemy) => enemy.hp > 0 && enemy.vulnerable > 0)) {
          playCard(combat, i, 0);
          played = true;
        } else if (card.strength) {
          playCard(combat, i, 0);
          played = true;
        } else if (card.damage) {
          playCard(combat, i, weakestEnemy(combat));
          played = true;
        } else if (card.weak && weakestEnemy(combat) >= 0) {
          playCard(combat, i, weakestEnemy(combat));
          played = true;
        } else if (card.draw || card.heal) {
          playCard(combat, i, 0);
          played = true;
        }
      }
    }
    if (!played) endTurn(combat);
  }
}

function autopilotRun(baseSeed, runIndex, trace) {
  const seeded = createRun((baseSeed + runIndex * 7919) >>> 0);
  beginRun(seeded);
  let guard = 0;
  while (seeded.screen !== 'end' && guard < 5000) {
    guard += 1;
    if (seeded.screen === 'map') {
      const options = [];
      if (seeded.node === null) {
        for (let i = 0; i < seeded.map.rows[0].length; i += 1) options.push(i);
      } else {
        for (const next of seeded.map.rows[seeded.node.row][seeded.node.index].next) options.push(next);
      }
      enterNode(seeded, options[Math.floor(seeded.rng() * options.length)]);
    } else if (seeded.screen === 'combat') {
      if (trace) {
        const foes = seeded.combat.enemies.map((enemy) => `${enemy.name}(${enemy.hp})`).join('+');
        trace.push(`f${seeded.floor} ${seeded.node.type} [${foes}] hp=${seeded.combat.player.hp} deck=${seeded.deck.length}`);
      }
      autopilotCombat(seeded.combat);
      if (trace) trace.push(`->${seeded.combat.over}`);
      if (seeded.combat.over === 'win') resolveCombatWin(seeded);
      else if (seeded.combat.over === 'lose') failRun(seeded);
    } else if (seeded.screen === 'reward') {
      let best = 0;
      let bestScore = -1;
      seeded.reward.choices.forEach((card, index) => {
        const score = (card.damage ?? 0) * (card.hits ?? 1)
          + (card.block ?? 0)
          + (card.strength ?? 0) * 4
          + (card.draw ?? 0)
          + (card.rarity === 'rare' ? 3 : card.rarity === 'uncommon' ? 1 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = index;
        }
      });
      if (seeded.rng() < 0.8) takeRewardCard(seeded, best);
      else skipReward(seeded);
    } else if (seeded.screen === 'shop') {
      for (let i = 0; i < seeded.shop.items.length; i += 1) buyCard(seeded, i);
      leaveNode(seeded);
    } else if (seeded.screen === 'rest') {
      if (seeded.hp < seeded.maxHp * 0.7) restHeal(seeded);
      else {
        removeCard(seeded, 0);
        leaveNode(seeded);
      }
    } else if (seeded.screen === 'treasure') {
      leaveNode(seeded);
    }
  }
  if (seeded.screen !== 'end' || !seeded.over) {
    throw new Error(`run ${runIndex} stuck on screen ${seeded.screen}`);
  }
  return seeded;
}

function runSelftest() {
  const results = [];
  const report = [];
  let failures = 0;
  const runs = 24;
  for (let i = 0; i < runs; i += 1) {
    const trace = [];
    try {
      const done = autopilotRun(12345, i, trace);
      results.push(done.over.won ? 'W' : 'L');
      report.push(`r${i} ${done.over.won ? 'WIN' : `died f${done.over.floor}`} :: ${trace.join(' | ')}`);
    } catch (error) {
      failures += 1;
      results.push(`E:${error.message}`);
      report.push(`r${i} ERROR ${error.message} :: ${trace.join(' | ')}`);
    }
  }
  const verdict = failures === 0 ? `SELFTEST PASS ${runs}/${runs}` : `SELFTEST FAIL ${failures}/${runs}`;
  status.textContent = `${verdict} [${results.join(' ')}]\n${report.join('\n')}`;
  window.__selftest = verdict;
  refresh();
}

function runShot(name) {
  stageShot(name, run);
  let painted = 0;
  function paint() {
    render(root, run);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (params.get('shot')) runShot(params.get('shot'));
else if (params.has('selftest')) runSelftest();
else {
  createInput(root, handlers);
  refresh();
}