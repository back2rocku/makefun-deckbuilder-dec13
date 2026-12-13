// Run engine: seeded randomness, the room map, and turn-based combat.
// Pure state transitions live here; render.js only draws the result.

import { cardStats, draftPool, makeCard, starterDeck } from './cards.js';
import { currentIntent, encounterFor } from './enemies.js';

/** Small deterministic PRNG so screenshot scenes and runs are reproducible. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const RELICS = {
  brass_key: { name: 'Brass Key', art: '🗝️', text: 'Start each combat with 4 Block.' },
  oil_flask: { name: 'Oil Flask', art: '🧴', text: 'Your first attack each combat applies 2 Burn.' },
  dry_boots: { name: 'Dry Boots', art: '🥾', text: 'Heal 3 HP after each combat.' },
  wide_lens: { name: 'Wide Lens', art: '🔭', text: 'Draw 6 cards on turn 1.' },
};

/** A brand-new run: hero, deck, gold and a generated room map. */
export function newRun(seed) {
  const rng = makeRng(seed);
  return {
    seed, rng,
    hp: 70, maxHp: 70, gold: 40,
    deck: starterDeck(),
    relics: [],
    map: generateMap(rng),
    position: null,
    floor: 0,
    stats: { cardsPlayed: 0, enemiesDefeated: 0, damageDealt: 0, roomsCleared: 0 },
    combat: null,
    over: false, won: false,
  };
}

/**
 * Twelve floors of rooms. Each floor has 2–3 rooms; every room links to
 * 1–2 rooms on the next floor. Floor 12 is the boss. Types are rolled so
 * rests and the shop appear often enough to plan around.
 */
export function generateMap(rng) {
  const floors = [];
  const FLOOR_COUNT = 12;
  for (let f = 0; f < FLOOR_COUNT; f += 1) {
    const width = f === FLOOR_COUNT - 1 ? 1 : 2 + Math.floor(rng() * 2);
    const row = [];
    for (let i = 0; i < width; i += 1) {
      row.push({ floor: f, index: i, type: roomType(f, rng), next: [], done: false });
    }
    floors.push(row);
  }
  for (let f = 0; f < FLOOR_COUNT - 1; f += 1) {
    for (const room of floors[f]) {
      const targets = floors[f + 1];
      const first = Math.min(targets.length - 1, Math.max(0, room.index + Math.floor(rng() * 3) - 1));
      room.next.push(first);
      if (rng() < 0.4 && targets.length > 1) {
        const second = (first + 1) % targets.length;
        if (!room.next.includes(second)) room.next.push(second);
      }
    }
    // Guarantee every room above is reachable from somewhere below.
    for (let t = 0; t < floors[f + 1].length; t += 1) {
      if (!floors[f].some((r) => r.next.includes(t))) {
        floors[f][Math.floor(rng() * floors[f].length)].next.push(t);
      }
    }
  }
  return floors;
}

function roomType(floor, rng) {
  if (floor === 11) return 'boss';
  if (floor === 0) return 'battle';
  const roll = rng();
  if (floor === 5 || floor === 9) return roll < 0.5 ? 'rest' : 'battle';
  if (roll < 0.52) return 'battle';
  if (roll < 0.64) return 'elite';
  if (roll < 0.78) return 'event';
  if (roll < 0.89) return 'rest';
  return 'shop';
}

/** Rooms the player may enter next (floor 0 at the start). */
export function availableRooms(run) {
  if (run.position === null) return run.map[0];
  const here = run.map[run.position.floor][run.position.index];
  return here.next.map((i) => run.map[run.position.floor + 1][i]);
}

/** Begin a combat in the given room. */
export function startCombat(run, room) {
  const enemies = encounterFor(room.floor, room.type, run.rng);
  run.combat = {
    room,
    enemies,
    drawPile: shuffle([...run.deck], run.rng),
    hand: [], discardPile: [], exhaustPile: [],
    energy: 3, maxEnergy: 3, energyNext: 0,
    block: run.relics.includes('brass_key') ? 4 : 0,
    turn: 0, firstAttackDone: false,
    log: [`${enemies.map((e) => e.name).join(' and ')} block${enemies.length > 1 ? '' : 's'} the flooded stair.`],
  };
  startPlayerTurn(run);
  return run.combat;
}

function shuffle(cards, rng) {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Draw cards, reshuffling the discard pile when the draw pile runs out. */
export function drawCards(run, count) {
  const c = run.combat;
  for (let n = 0; n < count; n += 1) {
    if (c.drawPile.length === 0) {
      if (c.discardPile.length === 0) return;
      c.drawPile = shuffle(c.discardPile, run.rng);
      c.discardPile = [];
      c.log.push('The discard pile is shuffled back into the deck.');
    }
    c.hand.push(c.drawPile.pop());
  }
}

function startPlayerTurn(run) {
  const c = run.combat;
  c.turn += 1;
  c.block = c.turn === 1 ? c.block : 0;
  c.energy = c.maxEnergy + c.energyNext;
  c.energyNext = 0;
  drawCards(run, c.turn === 1 && run.relics.includes('wide_lens') ? 6 : 5);
  c.log.push(`— Turn ${c.turn}: your move. —`);
}

/** Damage after Vulnerable (×1.5, rounded down) is applied. */
function modifiedDamage(amount, target) {
  return target.vulnerable > 0 ? Math.floor(amount * 1.5) : amount;
}

function dealDamage(run, enemy, amount, sourceLabel) {
  const c = run.combat;
  const dealt = modifiedDamage(amount, enemy);
  const blocked = Math.min(enemy.block, dealt);
  enemy.block -= blocked;
  const through = dealt - blocked;
  enemy.hp -= through;
  run.stats.damageDealt += through;
  c.log.push(`${sourceLabel} hits ${enemy.name} for ${through}${blocked ? ` (${blocked} blocked)` : ''}.`);
  if (enemy.hp <= 0 && !enemy.counted) {
    enemy.counted = true;
    run.stats.enemiesDefeated += 1;
    c.log.push(`${enemy.name} sinks beneath the floodwater.`);
  }
}

function livingEnemies(run) {
  return run.combat.enemies.filter((e) => e.hp > 0);
}

/** Can this hand card be played right now? */
export function canPlay(run, card) {
  return run.combat && cardStats(card).cost <= run.combat.energy;
}

/** Does this card need a chosen enemy target? */
export function needsTarget(card) {
  const s = cardStats(card);
  return (s.damage || s.burn || s.vulnerable || s.weak || s.damageFromBlock || s.damageFromBlockPlus)
    && !s.all && !s.random;
}

/**
 * Play a card from hand. `targetIndex` picks the enemy for targeted cards.
 * Returns true when the combat is over (all enemies defeated).
 */
export function playCard(run, handIndex, targetIndex) {
  const c = run.combat;
  const card = c.hand[handIndex];
  if (!card || !canPlay(run, card)) return false;
  const s = cardStats(card);
  c.energy -= s.cost;
  c.hand.splice(handIndex, 1);
  run.stats.cardsPlayed += 1;
  const targets = s.all || s.random
    ? livingEnemies(run)
    : [c.enemies[targetIndex]].filter((e) => e && e.hp > 0);

  if (s.block) { c.block += s.block; c.log.push(`You gain ${s.block} Block.`); }
  if (s.heal) {
    run.hp = Math.min(run.maxHp, run.hp + s.heal);
    c.log.push(`You mend the wick and heal ${s.heal} HP.`);
  }
  if (s.energy) c.energy += s.energy;
  if (s.energyNext) c.energyNext += s.energyNext;

  const firstAttack = s.type === 'attack' && !c.firstAttackDone;
  if (s.type === 'attack') c.firstAttackDone = true;

  if (s.random) {
    for (let h = 0; h < (s.hits || 1); h += 1) {
      const pool = livingEnemies(run);
      if (pool.length === 0) break;
      dealDamage(run, pool[Math.floor(run.rng() * pool.length)], s.damage, s.name);
    }
  } else if (s.damageFromBlock || s.damageFromBlockPlus) {
    const amount = c.block + (s.damageFromBlockPlus || 0);
    for (const t of targets) dealDamage(run, t, amount, s.name);
  } else if (s.damage) {
    for (const t of targets) dealDamage(run, t, s.damage, s.name);
  }
  for (const t of targets) {
    if (t.hp <= 0) continue;
    if (s.burn) { t.burn += s.burn; c.log.push(`${t.name} catches ${s.burn} Burn.`); }
    if (firstAttack && run.relics.includes('oil_flask')) { t.burn += 2; c.log.push(`Oil Flask: ${t.name} catches 2 Burn.`); }
    if (s.vulnerable) t.vulnerable += s.vulnerable;
    if (s.weak) t.weak += s.weak;
  }
  if (s.draw) drawCards(run, s.draw);
  if (s.drawIfBurning && targets.some((t) => t.burn > 0)) drawCards(run, s.drawIfBurning);

  if (s.exhaust) c.exhaustPile.push(card); else c.discardPile.push(card);
  return livingEnemies(run).length === 0;
}

/**
 * End the player turn: enemies act on their intents (Burn ticks first),
 * statuses decay, then a fresh hand is drawn. Returns 'lost' | 'won' | 'continue'.
 */
export function endTurn(run) {
  const c = run.combat;
  c.discardPile.push(...c.hand);
  c.hand = [];
  for (const enemy of livingEnemies(run)) {
    if (enemy.burn > 0) {
      enemy.hp -= enemy.burn;
      c.log.push(`Burn sears ${enemy.name} for ${enemy.burn}.`);
      enemy.burn -= 1;
      if (enemy.hp <= 0) {
        if (!enemy.counted) { enemy.counted = true; run.stats.enemiesDefeated += 1; }
        c.log.push(`${enemy.name} burns out.`);
        continue;
      }
    }
    const intent = currentIntent(enemy);
    enemy.intentIndex += 1;
    enemy.block = 0;
    if (intent.kind === 'attack' || intent.kind === 'multi') {
      const hits = intent.hits || 1;
      for (let h = 0; h < hits; h += 1) {
        let amount = intent.value + enemy.strength;
        if (enemy.weak > 0) amount = Math.floor(amount * 0.75);
        const blocked = Math.min(c.block, amount);
        c.block -= blocked;
        const through = amount - blocked;
        run.hp -= through;
        c.log.push(`${enemy.name} strikes for ${through}${blocked ? ` (${blocked} blocked)` : ''}.`);
        if (run.hp <= 0) return 'lost';
      }
    } else if (intent.kind === 'block') {
      enemy.block += intent.value;
      c.log.push(`${enemy.name} raises ${intent.value} Block.`);
    } else if (intent.kind === 'buff') {
      enemy.strength += intent.value;
      c.log.push(`${enemy.name} gathers strength (+${intent.value}).`);
    } else if (intent.kind === 'debuff') {
      c.block = Math.max(0, c.block - 3);
      c.log.push(`${enemy.name}'s drowned hymn shakes your guard (−3 Block).`);
    }
    if (enemy.vulnerable > 0) enemy.vulnerable -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
  }
  if (livingEnemies(run).length === 0) return 'won';
  startPlayerTurn(run);
  return 'continue';
}

/** Gold and card choices after a won combat. */
export function combatRewards(run, room) {
  const gold = room.type === 'elite' ? 35 : room.type === 'boss' ? 0 : 14 + Math.floor(run.rng() * 10);
  const pool = draftPool();
  const picks = [];
  const used = new Set();
  while (picks.length < 3) {
    const id = pool[Math.floor(run.rng() * pool.length)];
    if (!used.has(id)) { used.add(id); picks.push(makeCard(id)); }
  }
  const relic = room.type === 'elite'
    ? Object.keys(RELICS).filter((r) => !run.relics.includes(r))[0] || null
    : null;
  return { gold, picks, relic };
}

/** Mark a room cleared and move the run onto it. */
export function enterRoom(run, room) {
  room.done = true;
  run.position = { floor: room.floor, index: room.index };
  run.floor = room.floor + 1;
  run.stats.roomsCleared += 1;
}
