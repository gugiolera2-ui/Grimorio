// Stato dell'app: un unico oggetto versionato in localStorage.
// La migrazione importa il personaggio salvato dalla vecchia versione
// (chiave "character") e il tema (chiave "grimorio_theme") senza perdere
// preparati, preferiti, slot usati, risorse o note.

import { ABILITIES, CLASSES, clamp, resourceDefinitions, slotMaximums } from './rules.js';

export const STORAGE_KEY = 'grimorio_v2';
export const THEMES = ['steampunk', 'bosco', 'drago', 'ghiaccio', 'pergamena'];

function levelMap(raw) {
  const map = {};
  for (let level = 1; level <= 9; level += 1) {
    map[level] = Math.max(0, Math.trunc(Number(raw?.[level])) || 0);
  }
  return map;
}

function stringList(raw) {
  return Array.isArray(raw) ? [...new Set(raw.filter((x) => typeof x === 'string'))] : [];
}

export function defaultCharacter() {
  return {
    name: 'Mago Novizio',
    class: 'Mago',
    race: '',
    alignment: '',
    level: 1,
    stats: { for: 8, des: 14, cos: 14, int: 16, sag: 12, cha: 10 },
    preparedSpells: [
      '5e_luce', '5e_scudo', '5e_individuazione_del_magico',
    ],
    favoriteSpells: [],
    spellAbilityOverrides: {},
    slotsUsed: levelMap(),
    customSlotBonus: levelMap(),
    manualSlotMode: false,
    manualSlots: levelMap(),
    bonusCantrips: 0,
    resources: {},
    lists: {},
    notes: '',
  };
}

export function defaultState() {
  return { version: 2, theme: 'steampunk', concentration: null, character: defaultCharacter() };
}

export function sanitizeCharacter(raw) {
  const fallback = defaultCharacter();
  if (!raw || typeof raw !== 'object') return fallback;
  const stats = {};
  for (const ability of ABILITIES) {
    stats[ability] = clamp(Math.trunc(Number(raw.stats?.[ability])) || 10, 1, 30);
  }
  const overrides = {};
  if (raw.spellAbilityOverrides && typeof raw.spellAbilityOverrides === 'object') {
    for (const [spellId, value] of Object.entries(raw.spellAbilityOverrides)) {
      const ability = typeof value === 'string' ? value : value?.ability;
      if (ABILITIES.includes(ability)) overrides[spellId] = ability;
    }
  }
  const character = {
    name: String(raw.name ?? fallback.name).trim() || fallback.name,
    class: CLASSES[raw.class] ? raw.class : 'Mago',
    race: String(raw.race ?? ''),
    alignment: String(raw.alignment ?? ''),
    level: clamp(Math.trunc(Number(raw.level)) || 1, 1, 20),
    stats,
    preparedSpells: stringList(raw.preparedSpells),
    favoriteSpells: stringList(raw.favoriteSpells),
    spellAbilityOverrides: overrides,
    slotsUsed: levelMap(raw.slotsUsed),
    customSlotBonus: levelMap(raw.customSlotBonus),
    manualSlotMode: raw.manualSlotMode === true,
    manualSlots: levelMap(raw.manualSlots),
    bonusCantrips: Math.max(0, Math.trunc(Number(raw.bonusCantrips)) || 0),
    resources: {},
    lists: {},
    notes: String(raw.notes ?? ''),
  };
  // Gli slot usati non possono superare il massimo corrente.
  const maximums = slotMaximums(character);
  for (let level = 1; level <= 9; level += 1) {
    character.slotsUsed[level] = clamp(character.slotsUsed[level], 0, maximums[level]);
  }
  // Risorse: si conserva il valore corrente, limitato al nuovo massimo.
  for (const def of resourceDefinitions(character)) {
    const saved = Number(raw.resources?.[def.key]);
    character.resources[def.key] = Number.isFinite(saved)
      ? clamp(Math.trunc(saved), 0, def.max) : def.max;
  }
  if (raw.lists && typeof raw.lists === 'object') {
    for (const [key, value] of Object.entries(raw.lists)) {
      character.lists[key] = stringList(value);
    }
  }
  return character;
}

export function sanitizeState(raw) {
  const state = defaultState();
  if (!raw || typeof raw !== 'object') return state;
  state.theme = THEMES.includes(raw.theme) ? raw.theme : 'steampunk';
  state.concentration = typeof raw.concentration === 'string' ? raw.concentration : null;
  state.character = sanitizeCharacter(raw.character);
  return state;
}

/** Converte il personaggio salvato dalla vecchia versione (v3.x). */
export function migrateLegacyCharacter(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const slotsUsed = {};
  for (let level = 1; level <= 9; level += 1) {
    slotsUsed[level] = Math.max(0, Math.trunc(Number(raw.slots?.[level]?.used)) || 0);
  }
  const resources = {};
  const lists = {};
  if (raw.resources && typeof raw.resources === 'object') {
    for (const [key, value] of Object.entries(raw.resources)) {
      if (Array.isArray(value)) {
        lists[key] = stringList(value);
      } else if (value && typeof value === 'object') {
        if (Number.isFinite(Number(value.current))) resources[key] = Number(value.current);
        if (Array.isArray(value.known)) lists[`${key}Known`] = stringList(value.known);
      }
    }
  }
  return sanitizeCharacter({
    ...raw,
    slotsUsed,
    resources,
    lists,
  });
}

function readJson(storage, key) {
  try {
    const text = storage.getItem(key);
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function safeStorage(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}

export function loadState(storage) {
  const store = safeStorage(storage);
  const saved = readJson(store, STORAGE_KEY);
  if (saved) return sanitizeState(saved);

  const state = defaultState();
  const legacyTheme = store.getItem('grimorio_theme');
  if (THEMES.includes(legacyTheme)) state.theme = legacyTheme;
  const legacyCharacter = migrateLegacyCharacter(readJson(store, 'character'));
  if (legacyCharacter) state.character = legacyCharacter;
  return state;
}

export function saveState(state, storage) {
  try {
    safeStorage(storage).setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Export compatibile anche con la vecchia versione. */
export function exportCharacter(state) {
  const c = state.character;
  const maximums = slotMaximums(c);
  const slots = {};
  for (let level = 1; level <= 9; level += 1) {
    slots[level] = { max: maximums[level], used: c.slotsUsed[level] };
  }
  return JSON.stringify({
    ...c,
    slots,
    _version: '4.0.0',
    _exportDate: new Date().toISOString(),
  }, null, 2);
}

/** Importa un export nuovo o della vecchia versione. */
export function importCharacter(jsonText) {
  const data = JSON.parse(jsonText);
  if (!data || typeof data !== 'object' || typeof data.name !== 'string') {
    throw new Error('File personaggio non valido');
  }
  // Gli export vecchi hanno slots {max, used} e resources {max, current}.
  return data.slots && !data.slotsUsed
    ? migrateLegacyCharacter(data)
    : sanitizeCharacter(data);
}
