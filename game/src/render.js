// Paints every screen into #game from the run state. The renderers only read state and build
// DOM; every decision lives in run.js, combat.js, map.js, cards.js and enemies.js.

import { PLAYER, RUN } from './config.js';
import { CARDS, cardText } from './cards.js';
import { availableNodes } from './run.js';
import { nodeX } from './map.js';

const NODE_ICONS = { battle: '⚔', elite: '☠', rest: '✚', shop: '◈', treasure: '✦', boss: '✒' };
const NODE_NAMES = { battle: 'Battle', elite: 'Elite', rest: 'Rest site', shop: 'Shop', treasure: 'Treasure', boss: 'The Archivist' };

function el(html) {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}

function hpBar(hp, maxHp, cls = '') {
  const pct = Math.max(0, Math.round((hp / maxHp) * 100));
  return `<div class="hpbar ${cls}"><div class="hpfill" style="width:${pct}%"></div>`
    + `<span class="hptext">${hp}/${maxHp}</span></div>`;
}

function statusChips(unit) {
  const chips = [];
  if (unit.block > 0) chips.push(`<span class="chip block">Block ${unit.block}</span>`);
  if (unit.strength > 0) chips.push(`<span class="chip buff">Str +${unit.strength}</span>`);
  if (unit.weak > 0) chips.push(`<span class="chip debuff">Weak ${unit.weak}</span>`);
  if (unit.vulnerable > 0) chips.push(`<span class="chip debuff">Vuln ${unit.vulnerable}</span>`);
  return chips.join('');
}

function cardEl(cardId, opts = {}) {
  const card = CARDS[cardId];
  const classes = ['card', card.type, `art-${card.id}`];
  if (opts.selected) classes.push('selected');
  if (opts.unplayable) classes.push('unplayable');
  if (opts.small) classes.push('small');
  const action = opts.action ? ` data-action="${opts.action}" data-idx="${opts.idx ?? 0}"` : '';
  const rarity = card.rarity === 'basic' ? '' : `<span class="card-rarity ${card.rarity}">${card.rarity}</span>`;
  return el(`<div class="${classes.join(' ')}"${action}>
    <div class="card-cost">${card.cost}</div>
    <div class="card-art"></div>
    <div class="card-name">${card.name} ${rarity}</div>
    <div class="card-desc">${cardText(card)}</div>
    <div class="card-flavor">${card.flavor}</div>
    <div class="card-type">${card.type}</div>
  </div>`);
}

function topBar(run, right = '') {
  return `<div class="topbar">
    <div class="floor-label">Floor ${Math.max(1, run.floor)} of ${RUN.rows} · The Sable Spire</div>
    <div class="topbar-right">${right}
      <span class="gold">◈ ${run.gold}</span>
      ${hpBar(run.hp, run.maxHp, 'player-hp')}
    </div>
  </div>`;
}

/** What the enemy means to do next, with the numbers that will actually land. */
function intentInfo(enemy, player) {
  const move = enemy.intent;
  if (!move) return { label: '', kind: 'none' };
  if (move.move === 'attack') {
    let dmg = move.value + enemy.attackBonus + enemy.strength;
    if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
    if (player.vulnerable > 0) dmg = Math.floor(dmg * 1.25);
    const label = move.hits > 1 ? `Attack ${dmg}×${move.hits}` : `Attack ${dmg}`;
    return { label, kind: 'attack' };
  }
  if (move.move === 'defend') return { label: `Defend ${move.value}`, kind: 'defend' };
  if (move.move === 'buff') return { label: `Strength +${move.value}`, kind: 'buff' };
  const words = [];
  if (move.weak) words.push('Weak');
  if (move.vulnerable) words.push('Vulnerable');
  return { label: `Curse ${words.join(' + ')}`, kind: 'debuff' };
}

function enemyEl(enemy, index, combat) {
  const info = intentInfo(enemy, combat.player);
  const dead = enemy.hp <= 0;
  const classes = ['enemy'];
  if (enemy.elite) classes.push('elite');
  if (enemy.boss) classes.push('boss');
  if (dead) classes.push('dead');
  if (!dead && combat.selected >= 0) classes.push('targetable');
  const action = dead ? '' : ` data-action="target" data-idx="${index}"`;
  return `<div class="${classes.join(' ')}"${action}>
    <div class="intent ${info.kind}">${info.label}</div>
    <div class="enemy-figure" style="--size:${enemy.size}">
      <div class="blob"></div><div class="eyes"><i></i><i></i></div>
    </div>
    <div class="enemy-name">${enemy.name}</div>
    ${hpBar(enemy.hp, enemy.maxHp, 'enemy-hp')}
    <div class="chips">${statusChips(enemy)}</div>
  </div>`;
}

function renderCombat(run) {
  const combat = run.combat;
  const hand = combat.hand.map((cardId, index) => {
    const card = CARDS[cardId];
    return cardEl(cardId, {
      action: 'card',
      idx: index,
      selected: combat.selected === index,
      unplayable: card.cost > combat.player.energy,
    }).outerHTML;
  }).join('');
  const log = combat.log.slice(-7).map((line) => `<div class="log-line ${line.tone}">${line.text}</div>`).join('');
  const targeting = combat.selected >= 0 ? '<div class="targeting-hint">Choose a target</div>' : '';
  return el(`<div class="screen combat-screen">
    ${topBar(run)}
    <div class="battlefield">
      <div class="player-side">
        <div class="player-figure"><div class="scribe"></div></div>
        <div class="player-plate">
          <div class="player-name">The Scribe</div>
          ${hpBar(combat.player.hp, combat.player.maxHp)}
          <div class="chips">${statusChips(combat.player)}</div>
        </div>
      </div>
      <div class="enemies">${combat.enemies.map((enemy, index) => enemyEl(enemy, index, combat)).join('')}</div>
      <div class="combat-log">${targeting}${log}</div>
    </div>
    <div class="hand-area">
      <div class="pile"><span>${combat.draw.length}</span><em>Draw</em></div>
      <div class="hand">${hand}</div>
      <div class="energy-orb">${combat.player.energy}<i>/${PLAYER.energy}</i></div>
      <button class="btn end-turn" data-action="endturn">End Turn</button>
      <div class="pile"><span>${combat.discard.length}</span><em>Discard</em></div>
    </div>
  </div>`);
}

function renderMap(run) {
  const available = availableNodes(run);
  const nextRow = run.node === null ? 0 : run.node.row + 1;
  const yFor = (row) => 100 - (8 + row * (84 / (RUN.rows - 1)));
  const paths = [];
  for (const row of run.map.rows) {
    for (const node of row) {
      for (const nextIndex of node.next) {
        const hot = run.node !== null && run.node.row === node.row && run.node.index === node.index;
        paths.push(`<line x1="${nodeX(row, node.index) * 100}" y1="${yFor(node.row)}" x2="${nodeX(run.map.rows[node.row + 1], nextIndex) * 100}" y2="${yFor(node.row + 1)}" class="${hot ? 'hot' : ''}"/>`);
      }
    }
  }
  const nodes = run.map.rows.flatMap((row) => row.map((node) => {
    const classes = ['node', node.type];
    if (run.node !== null && run.node.row === node.row && run.node.index === node.index) classes.push('current');
    if (node.row === nextRow && available.includes(node.index)) classes.push('available');
    return `<button class="${classes.join(' ')}" data-action="node" data-idx="${node.index}" data-row="${node.row}" `
      + `style="left:${nodeX(row, node.index) * 100}%; bottom:${8 + node.row * (84 / (RUN.rows - 1))}%" `
      + `title="${NODE_NAMES[node.type]}"><span class="node-icon">${NODE_ICONS[node.type]}</span></button>`;
  })).join('');
  return el(`<div class="screen map-screen">
    ${topBar(run, `<span class="deck-mini">Deck ${run.deck.length}</span>`)}
    <div class="map-body">
      <svg class="map-paths" viewBox="0 0 100 100" preserveAspectRatio="none">${paths.join('')}</svg>
      ${nodes}
    </div>
  </div>`);
}

function renderTitle(run) {
  const screen = el(`<div class="screen title-screen">
    <div class="title-panel">
      <div class="title-flourish">✦ ✦ ✦</div>
      <h1>Sable Spire</h1>
      <p class="subtitle">A deckbuilding roguelike of ink and paper</p>
      <button class="btn primary" data-action="begin">Begin the Ascent</button>
      <p class="hint">Climb ${RUN.rows} floors. Draft a card after every fight. Undo the Archivist at the top.</p>
    </div>
  </div>`);
  if (run.titlePreview && run.map) {
    const map = renderMap(run);
    map.classList.add('dimmed');
    screen.prepend(map);
  }
  return screen;
}

function renderReward(run) {
  const cards = run.reward.choices.map((card, index) =>
    cardEl(card.id, { action: 'rewardtake', idx: index }).outerHTML).join('');
  return el(`<div class="screen reward-screen"><div class="panel">
    <h2>The page turns</h2>
    <p class="reward-gold">◈ +${run.reward.gold} gold</p>
    <p class="panel-sub">Take one card, or leave the page blank.</p>
    <div class="reward-cards">${cards}</div>
    <button class="btn" data-action="rewardskip">Leave it for later</button>
  </div></div>`);
}

function deckGrid(run, action) {
  return run.deck.map((cardId, index) => cardEl(cardId, { action, idx: index, small: true }).outerHTML).join('');
}

function renderShop(run) {
  const shop = run.shop;
  let body;
  if (shop.removalOpen) {
    body = `<p class="panel-sub">Choose a card to tear out — ◈ ${shop.removalCost}</p>
      <div class="deck-grid">${deckGrid(run, 'shopremove')}</div>
      <button class="btn" data-action="shopremovalcancel">Cancel</button>`;
  } else {
    const items = shop.items.map((item, index) => {
      const classes = ['shop-item'];
      if (item.sold) classes.push('sold');
      else if (run.gold < item.price) classes.push('unaffordable');
      return `<div class="${classes.join(' ')}" ${item.sold ? '' : `data-action="shopbuy" data-idx="${index}"`}>
        ${cardEl(item.cardId, {}).outerHTML}
        <div class="price-tag">${item.sold ? 'Sold' : `◈ ${item.price}`}</div>
      </div>`;
    }).join('');
    const removal = shop.removalUsed
      ? '<button class="btn" disabled>Removal used</button>'
      : `<button class="btn" data-action="shopremovalopen">Remove a card — ◈ ${shop.removalCost}</button>`;
    body = `<div class="shop-items">${items}</div><div class="shop-actions">${removal}</div>`;
  }
  return el(`<div class="screen shop-screen"><div class="panel wide">
    <h2>The Ink Peddler</h2>
    ${body}
    <button class="btn" data-action="leave">Leave the shop</button>
  </div></div>`);
}

function renderRest(run) {
  let body;
  if (run.rest.removeOpen) {
    body = `<p class="panel-sub">Choose a card to tear out.</p>
      <div class="deck-grid">${deckGrid(run, 'restremove')}</div>
      <button class="btn" data-action="restremovalcancel">Cancel</button>`;
  } else {
    const heal = Math.round(run.maxHp * RUN.restHealPct);
    body = `<div class="rest-choices">
      <button class="btn choice" data-action="restheal">Rest<br><small>Restore ${heal} HP</small></button>
      <button class="btn choice" data-action="restremovalopen">Tear out a page<br><small>Remove a card from the deck</small></button>
    </div>`;
  }
  return el(`<div class="screen rest-screen"><div class="panel">
    <h2>A quiet corner of the spire</h2>
    ${body}
  </div></div>`);
}

function renderTreasure(run) {
  return el(`<div class="screen treasure-screen"><div class="panel">
    <h2>${run.message}</h2>
    <button class="btn primary" data-action="leave">Continue</button>
  </div></div>`);
}

function renderEnd(run) {
  const over = run.over;
  const rows = [
    ['Floor reached', `${over.floor} of ${RUN.rows}`],
    ['Foes undone', over.kills],
    ['Gold earned', `◈ ${over.goldEarned}`],
    ['Cards in deck', over.deckSize],
    ['Health left', over.won ? `${over.hp}/${over.maxHp}` : '0'],
  ].map(([label, value]) => `<div class="stat-row"><span>${label}</span><b>${value}</b></div>`).join('');
  return el(`<div class="screen end-screen"><div class="panel">
    <h2>${over.won ? 'The Archivist is undone.' : 'The ink runs dry.'}</h2>
    <p class="panel-sub">${over.won
      ? 'The spire is quiet. The last page is yours.'
      : `You fall on floor ${over.floor}. The spire keeps its secrets.`}</p>
    <div class="end-stats">${rows}</div>
    <button class="btn primary" data-action="again">Climb again</button>
  </div></div>`);
}

export function render(root, run) {
  root.innerHTML = '';
  const builders = {
    title: renderTitle,
    map: renderMap,
    combat: renderCombat,
    reward: renderReward,
    shop: renderShop,
    rest: renderRest,
    treasure: renderTreasure,
    end: renderEnd,
  };
  root.appendChild((builders[run.screen] ?? renderTitle)(run));
}