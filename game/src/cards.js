// Card definitions for Emberfall Reliquary: every card the lantern-keeper
// can draft, with its cost, text and effect numbers. Upgrades add a "+"
// version with stronger numbers, resolved by cardStats().

export const CARD_LIBRARY = {
  kindle_jab: {
    name: 'Kindle Jab', cost: 1, type: 'attack', rarity: 'starter', art: '🗡️',
    text: 'Deal 6 damage.', damage: 6, up: { damage: 9, text: 'Deal 9 damage.' },
  },
  guard_flame: {
    name: 'Guard the Flame', cost: 1, type: 'skill', rarity: 'starter', art: '🛡️',
    text: 'Gain 5 Block.', block: 5, up: { block: 8, text: 'Gain 8 Block.' },
  },
  oil_splash: {
    name: 'Oil Splash', cost: 1, type: 'skill', rarity: 'common', art: '🫗',
    text: 'Apply 3 Burn.', burn: 3, up: { burn: 5, text: 'Apply 5 Burn.' },
  },
  fan_coals: {
    name: 'Fan the Coals', cost: 2, type: 'attack', rarity: 'common', art: '🔥',
    text: 'Deal 4 damage to ALL enemies. Apply 2 Burn to all.',
    damage: 4, burn: 2, all: true, up: { damage: 6, text: 'Deal 6 damage to ALL enemies. Apply 2 Burn to all.' },
  },
  second_wind: {
    name: 'Second Wind', cost: 0, type: 'skill', rarity: 'common', art: '🌬️',
    text: 'Draw 2 cards.', draw: 2, up: { draw: 3, text: 'Draw 3 cards.' },
  },
  heavy_censer: {
    name: 'Heavy Censer', cost: 2, type: 'attack', rarity: 'common', art: '⚱️',
    text: 'Deal 11 damage.', damage: 11, up: { damage: 15, text: 'Deal 15 damage.' },
  },
  ash_veil: {
    name: 'Ash Veil', cost: 1, type: 'skill', rarity: 'common', art: '🌫️',
    text: 'Gain 4 Block. Draw 1 card.', block: 4, draw: 1,
    up: { block: 6, text: 'Gain 6 Block. Draw 1 card.' },
  },
  spark_volley: {
    name: 'Spark Volley', cost: 2, type: 'attack', rarity: 'uncommon', art: '✨',
    text: 'Deal 3 damage 3 times to random enemies.', damage: 3, hits: 3, random: true,
    up: { hits: 4, text: 'Deal 3 damage 4 times to random enemies.' },
  },
  mend_wick: {
    name: 'Mend the Wick', cost: 1, type: 'skill', rarity: 'uncommon', art: '🕯️',
    text: 'Heal 5 HP. Exhaust.', heal: 5, exhaust: true, up: { heal: 8, text: 'Heal 8 HP. Exhaust.' },
  },
  bell_toll: {
    name: 'Bell Toll', cost: 3, type: 'attack', rarity: 'rare', art: '🔔',
    text: 'Deal 18 damage. Apply 2 Vulnerable.', damage: 18, vulnerable: 2,
    up: { damage: 24, text: 'Deal 24 damage. Apply 2 Vulnerable.' },
  },
  lantern_oil: {
    name: 'Lantern Oil', cost: 1, type: 'power', rarity: 'rare', art: '🏮',
    text: 'Gain 1 Energy now and at the start of next turn.', energy: 1, energyNext: 1,
    up: { energy: 2, text: 'Gain 2 Energy now and 1 at the start of next turn.' },
  },
  soot_step: {
    name: 'Soot Step', cost: 1, type: 'attack', rarity: 'uncommon', art: '👣',
    text: 'Deal 5 damage. Apply 1 Weak.', damage: 5, weak: 1,
    up: { damage: 7, weak: 2, text: 'Deal 7 damage. Apply 2 Weak.' },
  },
  wick_wall: {
    name: 'Wick Wall', cost: 2, type: 'skill', rarity: 'uncommon', art: '🧱',
    text: 'Gain 11 Block.', block: 11, up: { block: 15, text: 'Gain 15 Block.' },
  },
  ember_dance: {
    name: 'Ember Dance', cost: 1, type: 'attack', rarity: 'uncommon', art: '💃',
    text: 'Deal 4 damage. If the enemy is Burning, draw 1 card.', damage: 4, drawIfBurning: 1,
    up: { damage: 6, text: 'Deal 6 damage. If the enemy is Burning, draw 1 card.' },
  },
  floodgate: {
    name: 'Floodgate Slam', cost: 2, type: 'attack', rarity: 'rare', art: '🌊',
    text: 'Deal damage equal to your Block.', damageFromBlock: true,
    up: { damageFromBlockPlus: 4, text: 'Deal damage equal to your Block + 4.' },
  },
  quiet_prayer: {
    name: 'Quiet Prayer', cost: 1, type: 'skill', rarity: 'common', art: '🙏',
    text: 'Apply 2 Vulnerable to ALL enemies.', vulnerable: 2, all: true,
    up: { vulnerable: 3, text: 'Apply 3 Vulnerable to ALL enemies.' },
  },
};

/** The ten cards every run starts with. */
export function starterDeck() {
  return [
    'kindle_jab', 'kindle_jab', 'kindle_jab', 'kindle_jab', 'kindle_jab',
    'guard_flame', 'guard_flame', 'guard_flame', 'guard_flame',
    'oil_splash',
  ].map((id) => makeCard(id));
}

/** One card instance: a library id plus whether it has been upgraded. */
export function makeCard(id, upgraded = false) {
  return { id, upgraded };
}

/** Effective numbers for a card instance (upgrade overrides applied). */
export function cardStats(card) {
  const base = CARD_LIBRARY[card.id];
  if (!card.upgraded) return base;
  return { ...base, ...base.up, name: base.name + '+' };
}

/** Cards that can appear as rewards and in the shop, weighted by rarity. */
export function draftPool() {
  return Object.keys(CARD_LIBRARY).filter((id) => CARD_LIBRARY[id].rarity !== 'starter');
}

/** Shop price in gold for a card instance. */
export function cardPrice(card) {
  const rarity = CARD_LIBRARY[card.id].rarity;
  return rarity === 'rare' ? 95 : rarity === 'uncommon' ? 65 : 45;
}
