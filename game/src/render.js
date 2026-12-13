// Rendering: turns run state into DOM. Screens are toggled by main.js;
// this module builds the map, the combat arena, cards and summaries.

import { cardPrice, cardStats } from './cards.js';
import { currentIntent } from './enemies.js';
import { RELICS, availableRooms, canPlay } from './run.js';

const ROOM_ICONS = { battle: '⚔️', elite: '💀', rest: '🔥', shop: '🛒', event: '❔', boss: '👑' };
const ROOM_NAMES = { battle: 'Battle', elite: 'Elite battle', rest: 'Rest site', shop: 'Shop', event: 'Mystery', boss: 'Boss' };

export function el(id) { return document.getElementById(id); }

export function showScreen(name) {
  for (const screen of document.querySelectorAll('.screen')) screen.classList.add('hidden');
  el(`screen-${name}`).classList.remove('hidden');
}

/** The top bar: health, gold, floor, deck size and relics. */
export function renderTopbar(run) {
  el('stat-hp').textContent = `❤️ ${Math.max(0, run.hp)}/${run.maxHp}`;
  el('stat-gold').textContent = `🪙 ${run.gold}`;
  el('stat-floor').textContent = `Floor ${Math.max(1, run.floor)}/12`;
  el('stat-deck').textContent = `🃏 Deck ${run.deck.length}`;
  el('stat-relics').textContent = run.relics.map((r) => RELICS[r].art).join(' ');
  el('stat-relics').title = run.relics.map((r) => `${RELICS[r].name}: ${RELICS[r].text}`).join('\n');
}

/**
 * The room map: floors stacked bottom-to-top with connecting edges.
 * Rooms the player can enter glow; cleared rooms dim.
 */
export function renderMap(run, onPick) {
  const board = el('map-board');
  board.innerHTML = '';
  const W = 860, H = 498, ROW = H / 12;
  board.style.width = `${W}px`;
  board.style.height = `${H}px`;
  const available = new Set(availableRooms(run).map((r) => `${r.floor}:${r.index}`));
  const pos = (room) => ({
    x: W / 2 + (room.index - (run.map[room.floor].length - 1) / 2) * 190,
    y: H - ROW * (room.floor + 0.5),
  });
  for (const floor of run.map) {
    for (const room of floor) {
      for (const nextIndex of room.next) {
        const a = pos(room), b = pos(run.map[room.floor + 1][nextIndex]);
        const edge = document.createElement('div');
        edge.className = 'map-edge';
        const dx = b.x - a.x, dy = b.y - a.y;
        edge.style.left = `${a.x}px`; edge.style.top = `${a.y}px`;
        edge.style.width = `${Math.hypot(dx, dy)}px`;
        edge.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
        board.appendChild(edge);
      }
    }
  }
  for (const floor of run.map) {
    for (const room of floor) {
      const node = document.createElement('div');
      const key = `${room.floor}:${room.index}`;
      node.className = 'map-node'
        + (room.done ? ' done' : '')
        + (run.position && run.position.floor === room.floor && run.position.index === room.index ? ' current' : '')
        + (available.has(key) && !run.over ? ' available' : '');
      node.textContent = ROOM_ICONS[room.type];
      node.title = `${ROOM_NAMES[room.type]} — floor ${room.floor + 1}`;
      const p = pos(room);
      node.style.left = `${p.x}px`; node.style.top = `${p.y}px`;
      if (available.has(key) && !run.over) node.addEventListener('click', () => onPick(room));
      board.appendChild(node);
    }
  }
  el('map-title').textContent = run.position === null
    ? 'The floodwater parts — choose your first room'
    : `Floor ${run.floor} cleared — choose your next room`;
}

/** One card as a clickable DOM element. */
export function cardElement(card, options = {}) {
  const s = cardStats(card);
  const node = document.createElement('button');
  node.className = `card ${s.type} rarity-${s.rarity}`
    + (options.unplayable ? ' unplayable' : '')
    + (options.selected ? ' selected' : '');
  node.innerHTML = `
    <span class="card-cost">${s.cost}</span>
    <div class="card-art">${s.art}</div>
    <div class="card-name">${s.name}</div>
    <div class="card-type">${s.type} · ${s.rarity}</div>
    <div class="card-text">${s.text}</div>`;
  if (options.onClick) node.addEventListener('click', options.onClick);
  return node;
}

function statusChips(entity, isHero, block) {
  const chips = [];
  if (block > 0) chips.push(`<span class="chip block">🛡️ ${block} Block</span>`);
  if (!isHero) {
    if (entity.burn > 0) chips.push(`<span class="chip burn">🔥 ${entity.burn} Burn</span>`);
    if (entity.vulnerable > 0) chips.push(`<span class="chip vuln">💜 ${entity.vulnerable} Vulnerable</span>`);
    if (entity.weak > 0) chips.push(`<span class="chip weak">🌫️ ${entity.weak} Weak</span>`);
    if (entity.strength > 0) chips.push(`<span class="chip">💪 +${entity.strength} Str</span>`);
  }
  return chips.join('');
}

/**
 * The combat arena: hero panel with energy orbs, enemies with their
 * telegraphed intents, the hand, piles and the running log.
 */
export function renderCombat(run, selectedIndex, onCard, onEnemy) {
  const c = run.combat;
  el('hero-hp-fill').style.width = `${Math.max(0, (run.hp / run.maxHp) * 100)}%`;
  el('hero-hp-text').textContent = `${Math.max(0, run.hp)} / ${run.maxHp} HP`;
  el('hero-status').innerHTML = statusChips(null, true, c.block);
  el('energy-orbs').textContent = '🔶'.repeat(c.energy) + '▫️'.repeat(Math.max(0, c.maxEnergy - c.energy));
  el('energy-orbs').title = `Energy ${c.energy}/${c.maxEnergy}`;

  const row = el('enemy-row');
  row.innerHTML = '';
  c.enemies.forEach((enemy, i) => {
    const intent = currentIntent(enemy);
    const card = document.createElement('div');
    card.className = 'enemy' + (enemy.hp <= 0 ? ' dead' : '') + (selectedIndex !== null && enemy.hp > 0 ? ' targetable' : '');
    card.innerHTML = `
      <div class="enemy-sprite">${enemy.art}</div>
      <div class="enemy-name">${enemy.name}${enemy.elite ? ' 💀' : ''}${enemy.boss ? ' 👑' : ''}</div>
      <div class="intent ${intent.kind === 'buff' ? 'buff' : intent.kind === 'debuff' ? 'debuff' : ''}">Intent: ${intent.label}</div>
      <div class="hp-bar"><div style="width:${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%"></div><span>${Math.max(0, enemy.hp)} / ${enemy.maxHp} HP</span></div>
      <div class="status-row">${statusChips(enemy, false, enemy.block)}</div>`;
    if (selectedIndex !== null && enemy.hp > 0) card.addEventListener('click', () => onEnemy(i));
    row.appendChild(card);
  });

  const hand = el('hand-row');
  hand.innerHTML = '';
  c.hand.forEach((card, i) => {
    hand.appendChild(cardElement(card, {
      unplayable: !canPlay(run, card),
      selected: selectedIndex === i,
      onClick: () => onCard(i),
    }));
  });
  el('pile-info').textContent =
    `Turn ${c.turn} · Draw pile ${c.drawPile.length} · Discard ${c.discardPile.length} · Exhaust ${c.exhaustPile.length}`;
  el('combat-log').innerHTML = c.log.slice(-3).join('<br>');
}

/** The three-card draft after a won combat. */
export function renderReward(rewards, onPick) {
  const box = el('reward-cards');
  box.innerHTML = '';
  rewards.picks.forEach((card) => {
    box.appendChild(cardElement(card, { onClick: () => onPick(card) }));
  });
  el('reward-title').textContent = rewards.relic
    ? `Elite felled! +${rewards.gold} gold and the ${RELICS[rewards.relic].name} ${RELICS[rewards.relic].art} — choose a card`
    : `Victory! +${rewards.gold} gold — choose a card for your deck`;
}

/** The peddler's wares with prices; unaffordable cards dim. */
export function renderShop(run, wares, onBuy) {
  el('shop-gold').textContent = `You carry 🪙 ${run.gold} gold.`;
  const box = el('shop-cards');
  box.innerHTML = '';
  wares.forEach((card, i) => {
    if (card === null) return;
    const price = cardPrice(card);
    const node = cardElement(card, {
      unplayable: run.gold < price,
      onClick: () => onBuy(i),
    });
    const tag = document.createElement('div');
    tag.className = 'card-text';
    tag.textContent = `🪙 ${price}`;
    node.appendChild(tag);
    box.appendChild(node);
  });
}

/** Cards that can be upgraded at a rest site. */
export function renderUpgradeList(run, onUpgrade) {
  const box = el('upgrade-list');
  box.innerHTML = '';
  box.classList.remove('hidden');
  run.deck.forEach((card, i) => {
    if (card.upgraded) return;
    box.appendChild(cardElement(card, { onClick: () => onUpgrade(i) }));
  });
}

/** The full deck in the modal. */
export function renderDeckModal(run) {
  const box = el('deck-modal-cards');
  box.innerHTML = '';
  const sorted = [...run.deck].sort((a, b) => cardStats(a).name.localeCompare(cardStats(b).name));
  for (const card of sorted) box.appendChild(cardElement(card, {}));
}

/** Run summary on the victory / defeat screen. */
export function renderEnd(run) {
  el('end-title').textContent = run.won ? '🏆 The Cantor falls silent' : '🌊 The lantern goes out';
  el('end-text').textContent = run.won
    ? 'You climb back toward the grey daylight, deck heavy with sparks, the reliquary singing faintly below.'
    : 'The floodwater closes over the last light. Somewhere below, the deck you built drifts apart.';
  const s = run.stats;
  el('end-summary').innerHTML = `
    Floors reached: <b>${run.floor}/12</b><br>
    Rooms cleared: <b>${s.roomsCleared}</b><br>
    Enemies defeated: <b>${s.enemiesDefeated}</b><br>
    Cards played: <b>${s.cardsPlayed}</b><br>
    Damage dealt: <b>${s.damageDealt}</b><br>
    Final deck: <b>${run.deck.length} cards</b> · Gold: <b>${run.gold}</b><br>
    Relics: <b>${run.relics.map((r) => RELICS[r].name).join(', ') || 'none'}</b>`;
}
