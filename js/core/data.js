// Caricamento e ricerca nel database incantesimi (385 incantesimi 5e,
// un file per livello). I file dati sono moduli ES: niente variabili
// globali e un file mancante non blocca gli altri.

import { CLASS_DATA_KEY, normalizeText } from './rules.js';

const SPELL_MODULES = Array.from({ length: 10 }, (_, level) =>
  `../../data/spells/v5_lvl${level}.js`);

export const SCHOOL_ICONS = {
  Ammaliamento: '💫', Divinazione: '🔮', Evocazione: '🔆', Illusione: '🌀',
  Invocazione: '📿', Negromanzia: '💀', Trasmutazione: '⚗️', Abiurazione: '🛡️',
};

function sanitizeSpell(raw, fallbackLevel) {
  if (!raw || typeof raw.nome !== 'string' || !raw.id) return null;
  return {
    id: String(raw.id),
    nome: raw.nome,
    scuola: String(raw.scuola ?? ''),
    livello: Number.isFinite(Number(raw.livello)) ? Number(raw.livello) : fallbackLevel,
    lanciatori: Array.isArray(raw.lanciatori)
      ? raw.lanciatori.map((c) => String(c).toLowerCase().trim()) : [],
    tempoLancio: String(raw.tempoLancio ?? ''),
    gittata: String(raw.gittata ?? ''),
    componenti: String(raw.componenti ?? ''),
    durata: String(raw.durata ?? ''),
    concentrazione: raw.concentrazione === true,
    rituale: raw.rituale === true,
    descrizione: String(raw.descrizione ?? ''),
  };
}

export async function loadSpells(importModule = (path) => import(path)) {
  const settled = await Promise.allSettled(
    SPELL_MODULES.map((path, level) =>
      importModule(path).then((module) => ({ level, file: module.spellFile }))),
  );
  const spells = [];
  const failures = [];
  settled.forEach((result, level) => {
    if (result.status !== 'fulfilled') {
      failures.push(level);
      return;
    }
    for (const raw of result.value.file?.incantesimi ?? []) {
      const spell = sanitizeSpell(raw, level);
      if (spell) spells.push(spell);
    }
  });
  spells.sort((a, b) => a.livello - b.livello || a.nome.localeCompare(b.nome, 'it'));
  return { spells, failures };
}

function haystack(spell) {
  return normalizeText([
    spell.nome, spell.scuola, spell.lanciatori.join(' '), spell.descrizione,
  ].join(' '));
}

/**
 * Filtra per testo, livelli, classe, scuola e flag.
 * `className` è il nome classe del personaggio (es. "Mago") oppure
 * 'all'; il confronto con i dati avviene sulla chiave minuscola.
 */
export function searchSpells(spells, filters, character) {
  const tokens = normalizeText(filters.query).split(/\s+/).filter(Boolean);
  const classKey = filters.className === 'all'
    ? null : CLASS_DATA_KEY[filters.className] ?? filters.className.toLowerCase();
  return spells.filter((spell) => {
    if (filters.levels.length && !filters.levels.includes(spell.livello)) return false;
    if (classKey && !spell.lanciatori.includes(classKey)) return false;
    if (filters.school !== 'all' && spell.scuola !== filters.school) return false;
    if (filters.onlyPrepared && !character.preparedSpells.includes(spell.id)) return false;
    if (filters.onlyFavorites && !character.favoriteSpells.includes(spell.id)) return false;
    if (filters.onlyRitual && !spell.rituale) return false;
    if (filters.onlyConcentration && !spell.concentrazione) return false;
    if (tokens.length) {
      const text = haystack(spell);
      if (!tokens.every((token) => text.includes(token))) return false;
    }
    return true;
  });
}
