// The three screenshot scenes behind ?shot=start|play|end. Each one sets the run to a state a
// real player would recognise on that screen, so the same seed always gives the same frame.

import { beginRun } from './run.js';
import { createCombat } from './combat.js';
import { makeEnemy } from './enemies.js';

export function stageShot(name, run) {
  beginRun(run);
  if (name === 'play') stagePlay(run);
  else if (name === 'end') stageEnd(run);
  else stageStart(run);
}

function stageStart(run) {
  run.screen = 'title';
  run.titlePreview = true;
}

/** Mid-fight on floor 3: a card selected, two intents shown, a little strength already up. */
function stagePlay(run) {
  run.floor = 3;
  run.gold = 47;
  run.hp = 44;

  const ghoul = makeEnemy(run.rng, 'inkghoul', 3);
  const splat = makeEnemy(run.rng, 'splatterling', 3);
  ghoul.attackBonus = 0;
  ghoul.hp = 13;
  ghoul.intent = { move: 'attack', value: 12 };
  splat.attackBonus = 0;
  splat.hp = 9;
  splat.intent = { move: 'defend', value: 6 };

  const combat = createCombat(run.rng, [ghoul, splat], 3, ['guard', 'strike'], 44, 65);
  combat.turn = 3;
  combat.hand = ['splatter', 'feint', 'veil', 'jab', 'inkwell'];
  combat.draw = ['squall', 'siphon', 'strike', 'guard', 'strike'];
  combat.discard = ['guard', 'strike'];
  combat.player.energy = 2;
  combat.player.strength = 1;
  combat.selected = 0;
  combat.log = [
    { text: 'Turn 3: your move.', tone: 'turn' },
    { text: 'You play Guard. You gain 5 Block.', tone: 'play' },
    { text: 'Ink Ghoul hits you for 9.', tone: 'hurt' },
    { text: 'You end the turn.', tone: 'muted' },
  ];
  run.combat = combat;
  run.screen = 'combat';
}

function stageEnd(run) {
  run.floor = 8;
  run.gold = 63;
  run.over = {
    won: true,
    floor: 8,
    kills: 9,
    goldEarned: 128,
    deckSize: 14,
    hp: 38,
    maxHp: 65,
  };
  run.screen = 'end';
}