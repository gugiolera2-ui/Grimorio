// Regole D&D 5e pure: nessuna dipendenza da DOM o storage, così sono
// testabili. Tabelle slot standard: incantatore completo, mezzo
// (Paladino/Ranger), Artificiere, terzo (Eldritch Knight/Arcane
// Trickster) e Patto del Warlock.

export const ABILITIES = ['for', 'des', 'cos', 'int', 'sag', 'cha'];
export const ABILITY_LABELS = {
  for: 'FOR', des: 'DES', cos: 'COS', int: 'INT', sag: 'SAG', cha: 'CAR',
};
export const ABILITY_NAMES = {
  for: 'Forza', des: 'Destrezza', cos: 'Costituzione',
  int: 'Intelligenza', sag: 'Saggezza', cha: 'Carisma',
};

export const CLASSES = {
  Mago: { type: 'full', ability: 'int', cantrips: [3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5] },
  Stregone: { type: 'full', ability: 'cha', cantrips: [4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6] },
  Chierico: { type: 'full', ability: 'sag', cantrips: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5] },
  Druido: { type: 'full', ability: 'sag', cantrips: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4] },
  Bardo: { type: 'full', ability: 'cha', cantrips: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4] },
  Warlock: { type: 'warlock', ability: 'cha', cantrips: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4] },
  Paladino: { type: 'half', ability: 'cha', cantrips: Array(20).fill(0) },
  Ranger: { type: 'half', ability: 'sag', cantrips: Array(20).fill(0) },
  Artificiere: { type: 'artificer', ability: 'int', cantrips: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4] },
  'Guerriero (Eldritch Knight)': { type: 'third', ability: 'int', cantrips: [0, 0, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3] },
  'Ladro (Arcane Trickster)': { type: 'third', ability: 'int', cantrips: [0, 0, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3] },
};

// Chiave nei dati incantesimi (minuscola) per classe.
export const CLASS_DATA_KEY = {
  Mago: 'mago', Stregone: 'stregone', Chierico: 'chierico', Druido: 'druido',
  Bardo: 'bardo', Warlock: 'warlock', Paladino: 'paladino', Ranger: 'ranger',
  Artificiere: 'artificiere',
  'Guerriero (Eldritch Knight)': 'mago',
  'Ladro (Arcane Trickster)': 'mago',
};

const SLOT_TABLES = {
  full: [
    { 1: 2 }, { 1: 3 }, { 1: 4, 2: 2 }, { 1: 4, 2: 3 }, { 1: 4, 2: 3, 3: 2 },
    { 1: 4, 2: 3, 3: 3 }, { 1: 4, 2: 3, 3: 3, 4: 1 }, { 1: 4, 2: 3, 3: 3, 4: 2 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 }, { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1 }, { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1, 7: 1 }, { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1, 7: 1 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1, 7: 1, 8: 1 }, { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1, 7: 1, 8: 1 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1, 7: 1, 8: 1, 9: 1 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 1, 7: 1, 8: 1, 9: 1 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 2, 7: 1, 8: 1, 9: 1 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 2, 7: 2, 8: 1, 9: 1 },
  ],
  half: [
    {}, { 1: 2 }, { 1: 3 }, { 1: 3 }, { 1: 4, 2: 2 }, { 1: 4, 2: 2 },
    { 1: 4, 2: 3 }, { 1: 4, 2: 3 }, { 1: 4, 2: 3, 3: 2 }, { 1: 4, 2: 3, 3: 2 },
    { 1: 4, 2: 3, 3: 3 }, { 1: 4, 2: 3, 3: 3 }, { 1: 4, 2: 3, 3: 3, 4: 1 },
    { 1: 4, 2: 3, 3: 3, 4: 1 }, { 1: 4, 2: 3, 3: 3, 4: 2 }, { 1: 4, 2: 3, 3: 3, 4: 2 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 }, { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2 }, { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2 },
  ],
  artificer: [
    { 1: 2 }, { 1: 2 }, { 1: 3 }, { 1: 3 }, { 1: 4, 2: 2 }, { 1: 4, 2: 2 },
    { 1: 4, 2: 3 }, { 1: 4, 2: 3 }, { 1: 4, 2: 3, 3: 2 }, { 1: 4, 2: 3, 3: 2 },
    { 1: 4, 2: 3, 3: 3 }, { 1: 4, 2: 3, 3: 3 }, { 1: 4, 2: 3, 3: 3, 4: 1 },
    { 1: 4, 2: 3, 3: 3, 4: 1 }, { 1: 4, 2: 3, 3: 3, 4: 2 }, { 1: 4, 2: 3, 3: 3, 4: 2 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 }, { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 },
    { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2 }, { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2 },
  ],
  third: [
    {}, {}, { 1: 2 }, { 1: 3 }, { 1: 3 }, { 1: 3 }, { 1: 4, 2: 2 }, { 1: 4, 2: 2 },
    { 1: 4, 2: 2 }, { 1: 4, 2: 3 }, { 1: 4, 2: 3 }, { 1: 4, 2: 3 },
    { 1: 4, 2: 3, 3: 2 }, { 1: 4, 2: 3, 3: 2 }, { 1: 4, 2: 3, 3: 2 },
    { 1: 4, 2: 3, 3: 3 }, { 1: 4, 2: 3, 3: 3 }, { 1: 4, 2: 3, 3: 3 },
    { 1: 4, 2: 3, 3: 3, 4: 1 }, { 1: 4, 2: 3, 3: 3, 4: 1 },
  ],
  warlock: [
    { 1: 1 }, { 1: 2 }, { 2: 2 }, { 2: 2 }, { 3: 2 }, { 3: 2 }, { 4: 2 }, { 4: 2 },
    { 5: 2 }, { 5: 2 }, { 5: 3 }, { 5: 3 }, { 5: 3 }, { 5: 3 }, { 5: 3 }, { 5: 3 },
    { 5: 4 }, { 5: 4 }, { 5: 4 }, { 5: 4 },
  ],
};

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function abilityMod(score) {
  const value = Number.isFinite(Number(score)) ? Number(score) : 10;
  return Math.floor((value - 10) / 2);
}

export function proficiencyBonus(level) {
  return 2 + Math.floor((clamp(level, 1, 20) - 1) / 4);
}

export function classInfo(className) {
  return CLASSES[className] ?? CLASSES.Mago;
}

export function primaryAbility(className) {
  return classInfo(className).ability;
}

export function spellSaveDc(character, abilityKey = primaryAbility(character.class)) {
  return 8 + proficiencyBonus(character.level) + abilityMod(character.stats[abilityKey]);
}

export function spellAttackBonus(character, abilityKey = primaryAbility(character.class)) {
  return proficiencyBonus(character.level) + abilityMod(character.stats[abilityKey]);
}

export function maxCantrips(character) {
  const table = classInfo(character.class).cantrips;
  return (table[clamp(character.level, 1, 20) - 1] ?? 0) + (character.bonusCantrips || 0);
}

/**
 * Numero di incantesimi preparabili secondo le regole base.
 * È un riferimento informativo: l'app non blocca la preparazione oltre
 * il limite, per restare flessibile con talenti e oggetti.
 */
export function maxPrepared(character) {
  const mod = abilityMod(character.stats[primaryAbility(character.class)]);
  const level = character.level;
  switch (character.class) {
    case 'Paladino':
    case 'Artificiere':
      return Math.max(1, Math.floor(level / 2) + mod);
    case 'Mago': case 'Chierico': case 'Druido':
      return Math.max(1, level + mod);
    default:
      return null; // classi che "conoscono" incantesimi: niente preparazione
  }
}

/** Slot massimi per livello (1-9), tenendo conto di bonus e modalità manuale. */
export function slotMaximums(character) {
  const maximums = {};
  const base = SLOT_TABLES[classInfo(character.class).type][clamp(character.level, 1, 20) - 1] ?? {};
  for (let level = 1; level <= 9; level += 1) {
    maximums[level] = character.manualSlotMode
      ? Math.max(0, character.manualSlots?.[level] || 0)
      : (base[level] || 0) + Math.max(0, character.customSlotBonus?.[level] || 0);
  }
  return maximums;
}

/**
 * Risorse di classe con contatore: massimo e tipo di riposo che le
 * ricarica ('short' = riposo breve o lungo, 'long' = solo lungo).
 */
export function resourceDefinitions(character) {
  const { class: cls, level, stats } = character;
  const defs = [];
  const add = (key, label, max, recharge) => {
    if (max > 0) defs.push({ key, label, max, recharge });
  };

  switch (cls) {
    case 'Stregone':
      add('sorceryPoints', 'Punti Stregoneria', level >= 2 ? level : 0, 'long');
      break;
    case 'Chierico':
      add('channelDivinity', 'Incanalare Divinità',
        level < 2 ? 0 : level < 6 ? 1 : level < 18 ? 2 : 3, 'short');
      break;
    case 'Paladino':
      add('channelDivinity', 'Incanalare Divinità', level >= 3 ? 1 : 0, 'short');
      break;
    case 'Druido':
      add('wildShape', 'Forma Selvatica', level >= 2 ? 2 : 0, 'short');
      break;
    case 'Bardo':
      add('bardicInspiration', 'Ispirazione Bardica',
        Math.max(1, abilityMod(stats.cha)), level >= 5 ? 'short' : 'long');
      break;
    case 'Artificiere':
      add('infusions', 'Oggetti infusi',
        level < 2 ? 0 : level < 6 ? 2 : level < 10 ? 3 : level < 14 ? 4 : level < 18 ? 5 : 6,
        'long');
      break;
    case 'Guerriero (Eldritch Knight)':
      add('actionSurge', 'Azione Impetuosa', level >= 17 ? 2 : 1, 'short');
      add('secondWind', 'Secondo Fiato', 1, 'short');
      break;
    default:
      break;
  }
  return defs;
}

/** Liste libere associate alla classe (metamagie, invocazioni, ...). */
export function listDefinitions(className) {
  switch (className) {
    case 'Stregone': return [{ key: 'metamagic', label: 'Metamagie' }];
    case 'Warlock': return [
      { key: 'invocations', label: 'Invocazioni occulte' },
      { key: 'mysticArcanum', label: 'Arcanum Mistico' },
    ];
    case 'Artificiere': return [{ key: 'infusionsKnown', label: 'Infusioni conosciute' }];
    case 'Bardo': return [{ key: 'magicalSecrets', label: 'Segreti Magici' }];
    case 'Ranger': return [
      { key: 'favoredEnemy', label: 'Nemici Prescelti' },
      { key: 'naturalExplorer', label: 'Esploratore Nato' },
    ];
    default: return [];
  }
}

/** Ricerca tollerante: minuscole e senza accenti. */
export function normalizeText(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}
