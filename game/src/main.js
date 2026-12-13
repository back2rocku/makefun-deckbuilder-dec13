// Emberfall Reliquary — boot, screen flow and input wiring.
// The run engine (run.js) owns the rules; render.js draws them.

import { cardPrice, cardStats, draftPool, makeCard } from './cards.js';
import {
  combatRewards, endTurn, enterRoom, needsTarget, newRun, playCard, startCombat,
} from './run.js';
import {
  el, renderCombat, renderDeckModal, renderEnd, renderMap, renderReward,
  renderShop, renderTopbar, renderUpgradeList, showScreen,
} from './render.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261213);
let run = newRun(seed);
let selectedCard = null;
let pendingRewards = null;
let shopWares = [];

function refresh() {
  renderTopbar(run);
}

function toMap() {
  selectedCard = null;
  showScreen('map');
  renderMap(run, pickRoom);
  refresh();
}

function pickRoom(room) {
  enterRoom(run, room);
  refresh();
  if (room.type === 'battle' || room.type === 'elite' || room.type === 'boss') {
    startCombat(run, room);
    showScreen('combat');
    drawCombat();
  } else if (room.type === 'rest') {
    el('upgrade-list').classList.add('hidden');
    showScreen('rest');
  } else if (room.type === 'shop') {
    shopWares = rollShopWares();
    showScreen('shop');
    renderShop(run, shopWares, buyCard);
  } else {
    stageEvent();
    showScreen('event');
  }
}

function drawCombat() {
  renderCombat(run, selectedCard, clickCard, clickEnemy);
  refresh();
}

function clickCard(index) {
  const card = run.combat.hand[index];
  if (!card || cardStats(card).cost > run.combat.energy) return;
  if (needsTarget(card)) {
    selectedCard = selectedCard === index ? null : index;
    drawCombat();
    return;
  }
  selectedCard = null;
  const won = playCard(run, index, 0);
  afterPlay(won);
}

function clickEnemy(enemyIndex) {
  if (selectedCard === null) return;
  const index = selectedCard;
  selectedCard = null;
  const won = playCard(run, index, enemyIndex);
  afterPlay(won);
}

function afterPlay(won) {
  if (won) return winCombat();
  drawCombat();
}

function winCombat() {
  const room = run.combat.room;
  pendingRewards = combatRewards(run, room);
  run.gold += pendingRewards.gold;
  if (pendingRewards.relic) run.relics.push(pendingRewards.relic);
  if (run.relics.includes('dry_boots')) run.hp = Math.min(run.maxHp, run.hp + 3);
  if (room.type === 'boss') {
    run.over = true;
    run.won = true;
    showScreen('end');
    renderEnd(run);
    refresh();
    return;
  }
  showScreen('reward');
  renderReward(pendingRewards, (card) => {
    run.deck.push(card);
    toMap();
  });
  refresh();
}

function loseRun() {
  run.over = true;
  run.won = false;
  showScreen('end');
  renderEnd(run);
  refresh();
}

function rollShopWares() {
  const pool = draftPool();
  const wares = [];
  const used = new Set();
  while (wares.length < 4) {
    const id = pool[Math.floor(run.rng() * pool.length)];
    if (!used.has(id)) { used.add(id); wares.push(makeCard(id)); }
  }
  return wares;
}

function buyCard(index) {
  const card = shopWares[index];
  if (!card || run.gold < cardPrice(card)) return;
  run.gold -= cardPrice(card);
  run.deck.push(card);
  shopWares[index] = null;
  renderShop(run, shopWares, buyCard);
  refresh();
}

function stageEvent() {
  const events = [
    {
      text: 'A brass reliquary floats in the stairwell, humming faintly. Pry it open, or leave it sealed?',
      a: 'Pry it open (+40 gold, −6 HP)', b: 'Leave it (heal 8 HP)',
      runA: () => { run.gold += 40; run.hp = Math.max(1, run.hp - 6); },
      runB: () => { run.hp = Math.min(run.maxHp, run.hp + 8); },
    },
    {
      text: 'A drowned choir rehearses below. Join the harmony, or slip past in silence?',
      a: 'Join in (gain a random card)', b: 'Slip past (+25 gold)',
      runA: () => {
        const pool = draftPool();
        run.deck.push(makeCard(pool[Math.floor(run.rng() * pool.length)]));
      },
      runB: () => { run.gold += 25; },
    },
  ];
  const event = events[Math.floor(run.rng() * events.length)];
  el('event-text').textContent = event.text;
  el('btn-event-a').textContent = event.a;
  el('btn-event-b').textContent = event.b;
  el('btn-event-a').onclick = () => { event.runA(); toMap(); };
  el('btn-event-b').onclick = () => { event.runB(); toMap(); };
}

function bindControls() {
  el('btn-start').addEventListener('click', toMap);
  el('btn-restart').addEventListener('click', () => { run = newRun(seed + Math.floor(Math.random() * 1e9)); showScreen('title'); refresh(); });
  el('btn-again').addEventListener('click', () => { run = newRun(seed + Math.floor(Math.random() * 1e9)); showScreen('title'); refresh(); });
  el('btn-endturn').addEventListener('click', () => {
    selectedCard = null;
    const result = endTurn(run);
    if (result === 'lost') loseRun();
    else if (result === 'won') winCombat();
    else drawCombat();
  });
  el('btn-skip-reward').addEventListener('click', toMap);
  el('btn-rest-heal').addEventListener('click', () => {
    run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.3));
    toMap();
  });
  el('btn-rest-upgrade').addEventListener('click', () => {
    renderUpgradeList(run, (deckIndex) => {
      run.deck[deckIndex] = makeCard(run.deck[deckIndex].id, true);
      toMap();
    });
  });
  el('btn-leave-shop').addEventListener('click', toMap);
  el('btn-deckview').addEventListener('click', () => {
    renderDeckModal(run);
    el('deck-modal').classList.remove('hidden');
  });
  el('btn-close-deck').addEventListener('click', () => el('deck-modal').classList.add('hidden'));
  document.addEventListener('keydown', (event) => {
    if (el('screen-combat').classList.contains('hidden')) return;
    if (event.key === 'e' || event.key === 'E') el('btn-endturn').click();
    const n = Number(event.key);
    if (n >= 1 && n <= 9 && run.combat && run.combat.hand[n - 1]) clickCard(n - 1);
    if (event.key === 'Escape') { selectedCard = null; drawCombat(); }
  });
}

/** Greedy autopilot used only to stage screenshot scenes with real play. */
function autopilotTurn() {
  const c = run.combat;
  let guard = 0;
  while (guard < 12) {
    guard += 1;
    const index = c.hand.findIndex((card) => cardStats(card).cost <= c.energy);
    if (index === -1) break;
    const target = c.enemies.findIndex((e) => e.hp > 0);
    if (playCard(run, index, Math.max(0, target))) return 'won';
  }
  return endTurn(run);
}

function stageShot(name) {
  if (name === 'map') {
    for (let f = 0; f < 4; f += 1) {
      const room = run.map[f][0];
      room.done = true;
      run.position = { floor: f, index: 0 };
    }
    run.floor = 4;
    run.gold = 86;
    run.deck.push(makeCard('fan_coals'), makeCard('heavy_censer'), makeCard('ash_veil', true));
    run.relics.push('brass_key');
    toMap();
    return;
  }
  if (name === 'reward') {
    run.deck.push(makeCard('oil_splash'), makeCard('second_wind'));
    run.gold = 63;
    pendingRewards = combatRewards(run, { type: 'battle', floor: 3 });
    run.gold += pendingRewards.gold;
    showScreen('reward');
    renderReward(pendingRewards, () => {});
    refresh();
    return;
  }
  if (name === 'boss') {
    run.deck.push(makeCard('bell_toll'), makeCard('fan_coals', true), makeCard('wick_wall'), makeCard('ember_dance'));
    run.relics.push('brass_key', 'wide_lens');
    run.hp = 54;
    run.floor = 12;
    const room = { floor: 11, index: 0, type: 'boss', next: [], done: true };
    run.position = { floor: 11, index: 0 };
    startCombat(run, room);
    autopilotTurn();
    showScreen('combat');
    drawCombat();
    return;
  }
  // Default scene: a mid-combat frame against two enemies on turn two.
  run.deck.push(makeCard('fan_coals'), makeCard('ash_veil'), makeCard('spark_volley'), makeCard('quiet_prayer'), makeCard('ember_dance'));
  run.relics.push('oil_flask');
  run.gold = 57;
  run.floor = 3;
  const room = { floor: 2, index: 0, type: 'battle', next: [], done: true };
  run.position = { floor: 2, index: 0 };
  startCombat(run, room);
  // Force a two-enemy frame: add a moth beside whatever spawned.
  if (run.combat.enemies.length === 1) {
    startCombat(run, { floor: 4, index: 0, type: 'elite', next: [], done: true });
  }
  autopilotTurn();
  showScreen('combat');
  drawCombat();
}

bindControls();
refresh();
const shot = params.get('shot');
if (shot) stageShot(shot);
else showScreen('title');
