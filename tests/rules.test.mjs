import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  maxCantrips, maxPrepared, proficiencyBonus, resourceDefinitions,
  slotMaximums, spellAttackBonus, spellSaveDc,
} from '../js/core/rules.js';
import {
  defaultCharacter, exportCharacter, importCharacter, loadState,
  migrateLegacyCharacter, sanitizeCharacter,
} from '../js/core/state.js';
import { searchSpells } from '../js/core/data.js';

function character(overrides = {}) {
  return sanitizeCharacter({ ...defaultCharacter(), ...overrides });
}

test('CD e attacco magico dalla caratteristica di classe', () => {
  const wizard = character({ level: 5, stats: { int: 18 } });
  assert.equal(proficiencyBonus(5), 3);
  assert.equal(spellSaveDc(wizard), 15);
  assert.equal(spellAttackBonus(wizard), 7);
  const cleric = character({ class: 'Chierico', level: 5, stats: { sag: 16, int: 8 } });
  assert.equal(spellSaveDc(cleric), 14);
});

test('tabelle slot corrette per tipo di incantatore', () => {
  assert.equal(slotMaximums(character({ level: 1 }))[1], 2);
  // Paladino: slot dal 2° livello, massimo incantesimo di 5° al 17°
  const paladin2 = character({ class: 'Paladino', level: 2 });
  assert.equal(slotMaximums(paladin2)[1], 2);
  const paladin17 = character({ class: 'Paladino', level: 17 });
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((l) => slotMaximums(paladin17)[l]), [4, 3, 3, 3, 1]);
  // Eldritch Knight: terzo incantatore, niente slot prima del 3°
  assert.equal(slotMaximums(character({
    class: 'Guerriero (Eldritch Knight)', level: 2,
  }))[1], 0);
  assert.equal(slotMaximums(character({
    class: 'Guerriero (Eldritch Knight)', level: 7,
  }))[2], 2);
  // Warlock: slot del Patto, tutti dello stesso livello
  const warlock5 = slotMaximums(character({ class: 'Warlock', level: 5 }));
  assert.equal(warlock5[3], 2);
  assert.equal(warlock5[1], 0);
  // Artificiere: slot dal 1° livello
  assert.equal(slotMaximums(character({ class: 'Artificiere', level: 1 }))[1], 2);
});

test('slot bonus e modalità manuale', () => {
  const withBonus = character({ level: 1, customSlotBonus: { 1: 1 } });
  assert.equal(slotMaximums(withBonus)[1], 3);
  const manual = character({
    level: 1, manualSlotMode: true, manualSlots: { 1: 5, 2: 1 },
  });
  assert.equal(slotMaximums(manual)[1], 5);
  assert.equal(slotMaximums(manual)[2], 1);
});

test('trucchetti e preparati massimi', () => {
  assert.equal(maxCantrips(character({ level: 4 })), 4);
  assert.equal(maxCantrips(character({ level: 4, bonusCantrips: 1 })), 5);
  assert.equal(maxPrepared(character({ level: 5, stats: { int: 16 } })), 8);
  assert.equal(maxPrepared(character({
    class: 'Paladino', level: 5, stats: { cha: 16 },
  })), 5);
  assert.equal(maxPrepared(character({ class: 'Stregone', level: 5 })), null);
});

test('risorse di classe con massimi e ricariche corretti', () => {
  const cleric = resourceDefinitions(character({ class: 'Chierico', level: 6 }));
  assert.deepEqual(cleric, [{
    key: 'channelDivinity', label: 'Incanalare Divinità', max: 2, recharge: 'short',
  }]);
  const paladin = resourceDefinitions(character({ class: 'Paladino', level: 20 }));
  assert.equal(paladin[0].max, 1);
  const bard4 = resourceDefinitions(character({
    class: 'Bardo', level: 4, stats: { cha: 16 },
  }));
  assert.equal(bard4[0].max, 3);
  assert.equal(bard4[0].recharge, 'long');
  const bard5 = resourceDefinitions(character({
    class: 'Bardo', level: 5, stats: { cha: 16 },
  }));
  assert.equal(bard5[0].recharge, 'short');
  const druid = resourceDefinitions(character({ class: 'Druido', level: 10 }));
  assert.equal(druid[0].max, 2);
});

test('migrazione dal salvataggio v3 senza perdere dati', () => {
  const legacy = {
    name: 'Aria', level: 5, class: 'Mago', race: 'Elfa', alignment: 'NB',
    stats: { for: 8, des: 14, cos: 12, int: 18, sag: 12, cha: 10 },
    preparedSpells: ['5e_palla_di_fuoco', '5e_scudo'],
    favoriteSpells: ['5e_luce'],
    slots: { 1: { max: 4, used: 2 }, 2: { max: 3, used: 1 }, 3: { max: 2, used: 0 } },
    resources: {},
    customSlotBonus: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 },
    manualSlotMode: false,
    manualSlots: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 },
    bonusCantrips: 1,
    notes: 'Ha un famiglio gufo',
    spellAbilityOverrides: { '5e_scudo': { ability: 'des', source: 'manuale' } },
  };
  const migrated = migrateLegacyCharacter(legacy);
  assert.equal(migrated.name, 'Aria');
  assert.deepEqual(migrated.preparedSpells, ['5e_palla_di_fuoco', '5e_scudo']);
  assert.equal(migrated.slotsUsed[1], 2);
  assert.equal(migrated.slotsUsed[2], 1);
  assert.equal(migrated.bonusCantrips, 1);
  assert.equal(migrated.notes, 'Ha un famiglio gufo');
  assert.equal(migrated.spellAbilityOverrides['5e_scudo'], 'des');
});

test('loadState importa personaggio e tema vecchi', () => {
  const storage = {
    getItem: (key) => ({
      character: JSON.stringify({ name: 'Vecchio', level: 3, class: 'Druido', stats: { sag: 16 } }),
      grimorio_theme: 'bosco',
    })[key] ?? null,
    setItem: () => {},
  };
  const state = loadState(storage);
  assert.equal(state.character.name, 'Vecchio');
  assert.equal(state.character.class, 'Druido');
  assert.equal(state.theme, 'bosco');
});

test('export e reimportazione, anche formato vecchio', () => {
  const state = { character: character({ name: 'Export Test', level: 7 }) };
  const reimported = importCharacter(exportCharacter(state));
  assert.equal(reimported.name, 'Export Test');
  assert.equal(reimported.level, 7);
  const legacyExport = JSON.stringify({
    name: 'Legacy', level: 2, class: 'Bardo', stats: { cha: 16 },
    slots: { 1: { max: 3, used: 1 } },
  });
  assert.equal(importCharacter(legacyExport).slotsUsed[1], 1);
  assert.throws(() => importCharacter('{"nope":true}'));
});

test('ricerca archivio: accenti, classe, filtri', () => {
  const spells = [
    {
      id: 'a', nome: 'Palla di Fuoco', scuola: 'Invocazione', livello: 3,
      lanciatori: ['mago', 'stregone'], descrizione: 'Esplosione di fiamme',
      concentrazione: false, rituale: false,
    },
    {
      id: 'b', nome: 'Città Volante', scuola: 'Trasmutazione', livello: 5,
      lanciatori: ['mago'], descrizione: 'La città si alza in volo',
      concentrazione: true, rituale: false,
    },
  ];
  const char = character({ preparedSpells: ['a'] });
  const base = {
    query: '', levels: [], className: 'all', school: 'all',
    onlyPrepared: false, onlyFavorites: false,
    onlyRitual: false, onlyConcentration: false,
  };
  assert.equal(searchSpells(spells, { ...base, query: 'citta' }, char).length, 1);
  assert.equal(searchSpells(spells, { ...base, className: 'Stregone' }, char).length, 1);
  assert.equal(searchSpells(spells, { ...base, onlyPrepared: true }, char).length, 1);
  assert.equal(searchSpells(spells, { ...base, levels: [3] }, char).length, 1);
});
