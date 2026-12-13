// Enemy definitions: health, portrait, and the intent cycle each enemy
// follows. An intent is what the enemy will do on its next turn, shown to
// the player so every turn is a small planning puzzle.

export const ENEMY_LIBRARY = {
  sump_rat: {
    name: 'Sump Rat', art: '🐀', hp: 22,
    intents: [
      { kind: 'attack', value: 5, label: '⚔️ 5' },
      { kind: 'attack', value: 4, label: '⚔️ 4' },
      { kind: 'buff', value: 2, label: '💪 +2 Str' },
    ],
  },
  drowned_acolyte: {
    name: 'Drowned Acolyte', art: '🧟', hp: 30,
    intents: [
      { kind: 'attack', value: 7, label: '⚔️ 7' },
      { kind: 'debuff', value: 1, label: '🌫️ Weak' },
      { kind: 'attack', value: 9, label: '⚔️ 9' },
    ],
  },
  wax_golem: {
    name: 'Wax Golem', art: '🕯️', hp: 42,
    intents: [
      { kind: 'block', value: 8, label: '🛡️ 8' },
      { kind: 'attack', value: 11, label: '⚔️ 11' },
      { kind: 'attack', value: 6, label: '⚔️ 6' },
    ],
  },
  lantern_moth: {
    name: 'Lantern Moth', art: '🦋', hp: 18,
    intents: [
      { kind: 'multi', value: 3, hits: 2, label: '⚔️ 3×2' },
      { kind: 'attack', value: 6, label: '⚔️ 6' },
      { kind: 'multi', value: 3, hits: 3, label: '⚔️ 3×3' },
    ],
  },
  bell_warden: {
    name: 'Bell Warden', art: '🔱', hp: 58, elite: true,
    intents: [
      { kind: 'attack', value: 12, label: '⚔️ 12' },
      { kind: 'block', value: 12, label: '🛡️ 12' },
      { kind: 'attack', value: 8, label: '⚔️ 8' },
      { kind: 'buff', value: 3, label: '💪 +3 Str' },
    ],
  },
  sunken_cantor: {
    name: 'The Sunken Cantor', art: '👑', hp: 95, boss: true,
    intents: [
      { kind: 'attack', value: 14, label: '⚔️ 14' },
      { kind: 'multi', value: 4, hits: 3, label: '⚔️ 4×3' },
      { kind: 'debuff', value: 2, label: '🌫️ Weak ×2' },
      { kind: 'attack', value: 18, label: '⚔️ 18' },
      { kind: 'block', value: 15, label: '🛡️ 15' },
    ],
  },
};

/** Which enemies can appear on a floor, harder deeper down. */
export function encounterFor(floor, kind, rng) {
  if (kind === 'boss') return [spawnEnemy('sunken_cantor', rng)];
  if (kind === 'elite') return [spawnEnemy('bell_warden', rng), spawnEnemy('lantern_moth', rng)];
  const pool = floor <= 3
    ? ['sump_rat', 'lantern_moth', 'drowned_acolyte']
    : ['sump_rat', 'drowned_acolyte', 'wax_golem', 'lantern_moth'];
  const count = rng() < 0.45 ? 2 : 1;
  const group = [];
  for (let i = 0; i < count; i += 1) {
    group.push(spawnEnemy(pool[Math.floor(rng() * pool.length)], rng));
  }
  return group;
}

/** A fresh combat instance of an enemy, health jittered by the run seed. */
export function spawnEnemy(id, rng) {
  const def = ENEMY_LIBRARY[id];
  const jitter = Math.floor(rng() * 7) - 3;
  return {
    id, name: def.name, art: def.art, elite: !!def.elite, boss: !!def.boss,
    maxHp: def.hp + jitter, hp: def.hp + jitter, block: 0,
    burn: 0, vulnerable: 0, weak: 0, strength: 0,
    intentIndex: Math.floor(rng() * def.intents.length),
    intents: def.intents,
  };
}

/** The intent an enemy is showing right now. */
export function currentIntent(enemy) {
  return enemy.intents[enemy.intentIndex % enemy.intents.length];
}
