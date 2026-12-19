// Grimorio — interfaccia.
// Regole in core/rules.js, stato e migrazione in core/state.js,
// database incantesimi in core/data.js. Qui: rendering ed eventi
// delegati, niente funzioni globali né onclick inline.

import {
  ABILITIES, ABILITY_LABELS, ABILITY_NAMES, CLASSES, abilityMod, clamp,
  listDefinitions, maxCantrips, maxPrepared, primaryAbility,
  proficiencyBonus, resourceDefinitions, slotMaximums, spellAttackBonus,
  spellSaveDc,
} from './core/rules.js';
import {
  THEMES, defaultCharacter, exportCharacter, importCharacter, loadState,
  sanitizeCharacter, saveState,
} from './core/state.js';
import { SCHOOL_ICONS, loadSpells, searchSpells } from './core/data.js';

const state = loadState();
const character = () => state.character;
let spells = [];
let spellsById = new Map();
const ui = {
  tab: 'cast',
  filters: {
    query: '', levels: [], className: 'all', school: 'all',
    onlyPrepared: false, onlyFavorites: false,
    onlyRitual: false, onlyConcentration: false,
  },
};

const $ = (selector) => document.querySelector(selector);
const els = {
  notice: $('#notice'),
  headerCharacter: $('#header-character'),
  quickStats: $('#quick-stats'),
  slotTracker: $('#slot-tracker'),
  concentration: $('#concentration-banner'),
  preparedList: $('#prepared-list'),
  archiveList: $('#archive-list'),
  archiveCount: $('#archive-count'),
  slotsView: $('#slots-view'),
  characterView: $('#character-view'),
  spellDialog: $('#spell-dialog'),
  spellDetail: $('#spell-detail'),
  castDialog: $('#cast-dialog'),
  castContent: $('#cast-content'),
  settingsDialog: $('#settings-dialog'),
  themeGrid: $('#theme-grid'),
  toast: $('#toast'),
};

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function persist() { saveState(state); }

let toastTimer;
function toast(message, isError = false) {
  els.toast.textContent = message;
  els.toast.className = `toast${isError ? ' error' : ''}`;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2600);
}

function showNotice(text) {
  els.notice.textContent = text;
  els.notice.hidden = false;
}

/* ---------------- Tema ---------------- */

const THEME_LABELS = {
  steampunk: '⚙️ Steampunk', bosco: '🌲 Bosco', drago: '🩸 Drago',
  ghiaccio: '❄️ Ghiaccio', pergamena: '📜 Pergamena',
};

function applyTheme() {
  if (state.theme === 'steampunk') document.body.removeAttribute('data-theme');
  else document.body.dataset.theme = state.theme;
  els.themeGrid.innerHTML = THEMES.map((theme) => `
    <button type="button" class="theme-swatch ${theme === state.theme ? 'active' : ''}"
            data-theme-choice="${theme}">
      <span class="theme-preview swatch-${theme}"></span>
      <span>${THEME_LABELS[theme]}</span>
    </button>`).join('');
}

$('#settings-btn').addEventListener('click', () => els.settingsDialog.showModal());
els.themeGrid.addEventListener('click', (event) => {
  const button = event.target.closest('[data-theme-choice]');
  if (!button) return;
  state.theme = button.dataset.themeChoice;
  persist();
  applyTheme();
  toast(`🎨 Tema ${THEME_LABELS[state.theme]} applicato`);
});

/* ---------------- Intestazione ---------------- */

function renderHeader() {
  const c = character();
  els.headerCharacter.textContent = `${c.name} · ${c.class} di livello ${c.level}`;
  els.quickStats.textContent =
    `CD ${spellSaveDc(c)} · ATK +${spellAttackBonus(c)}`;
  const maximums = slotMaximums(c);
  els.slotTracker.innerHTML = Array.from({ length: 9 }, (_, i) => i + 1)
    .filter((level) => maximums[level] > 0)
    .map((level) => {
      const available = maximums[level] - c.slotsUsed[level];
      const orbs = Array.from({ length: maximums[level] }, (_, i) =>
        `<span class="orb ${i < available ? 'charged' : ''}"></span>`).join('');
      return `<span class="slot-row"><span>Liv. ${level}</span>${orbs}</span>`;
    }).join('') || '<span class="muted">Nessuno slot</span>';

  const concentrationSpell = state.concentration
    ? spellsById.get(state.concentration) : null;
  els.concentration.hidden = !concentrationSpell;
  if (concentrationSpell) {
    els.concentration.innerHTML = `
      <span>🎯 Concentrazione: <b>${esc(concentrationSpell.nome)}</b></span>
      <button type="button" class="btn btn-small btn-ghost" data-action="end-concentration">
        Termina</button>`;
  }
}

els.concentration.addEventListener('click', (event) => {
  if (!event.target.closest('[data-action="end-concentration"]')) return;
  state.concentration = null;
  persist();
  renderHeader();
  toast('Concentrazione terminata');
});

/* ---------------- Navigazione ---------------- */

function switchTab(tab) {
  ui.tab = tab;
  for (const name of ['cast', 'archive', 'slots', 'character']) {
    $(`#section-${name}`).hidden = name !== tab;
  }
  document.querySelectorAll('[data-tab]').forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === tab);
  });
}

document.querySelector('.tab-nav').addEventListener('click', (event) => {
  const button = event.target.closest('[data-tab]');
  if (button) switchTab(button.dataset.tab);
});

/* ---------------- Carte incantesimo ---------------- */

function spellAbility(spell) {
  return character().spellAbilityOverrides[spell.id]
    ?? primaryAbility(character().class);
}

function spellCard(spell, mode) {
  const c = character();
  const prepared = c.preparedSpells.includes(spell.id);
  const favorite = c.favoriteSpells.includes(spell.id);
  const ability = spellAbility(spell);
  const overridden = Boolean(c.spellAbilityOverrides[spell.id]);
  const meta = [
    spell.tempoLancio && `⏱️ ${spell.tempoLancio}`,
    spell.gittata && `🎯 ${spell.gittata}`,
    spell.durata && `⌛ ${spell.durata}`,
    spell.componenti && `🧪 ${spell.componenti}`,
  ].filter(Boolean).join(' · ');
  const tags = [
    `${SCHOOL_ICONS[spell.scuola] ?? '📜'} ${spell.scuola}`,
    ...spell.lanciatori,
    spell.concentrazione ? '🎯 concentrazione' : '',
    spell.rituale ? '📿 rituale' : '',
  ].filter(Boolean).map((tag) => `<span class="tag">${esc(tag)}</span>`).join('');

  return `
  <article class="spell-card ${prepared ? 'prepared' : ''}" data-spell="${esc(spell.id)}">
    <div class="spell-head">
      <h3>${esc(spell.nome)}</h3>
      <span class="badge">${spell.livello === 0 ? '🎭 Trucchetto' : `Liv. ${spell.livello}`}</span>
    </div>
    <p class="spell-meta">${esc(meta)}</p>
    <div class="spell-tags">${tags}
      <span class="tag stat">CD ${spellSaveDc(c, ability)}</span>
      <span class="tag stat">ATT +${spellAttackBonus(c, ability)}</span>
      <span class="tag stat">${ABILITY_LABELS[ability]}${overridden ? ' ✏️' : ''}</span>
    </div>
    <div class="spell-actions">
      <button type="button" class="btn btn-accent" data-action="cast" data-id="${esc(spell.id)}">
        ⚡ Lancia</button>
      <button type="button" class="btn" data-action="detail" data-id="${esc(spell.id)}">
        📖 Dettagli</button>
      <button type="button" class="icon-toggle ${prepared ? 'on' : ''}"
              data-action="toggle-prepared" data-id="${esc(spell.id)}"
              title="${prepared ? 'Rimuovi dai preparati' : 'Prepara'}"
              aria-label="${prepared ? 'Rimuovi dai preparati' : 'Prepara'} ${esc(spell.nome)}">
        ${prepared ? '⭐' : '☆'}</button>
      <button type="button" class="icon-toggle ${favorite ? 'on' : ''}"
              data-action="toggle-favorite" data-id="${esc(spell.id)}"
              title="${favorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}"
              aria-label="${favorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'} ${esc(spell.nome)}">
        ${favorite ? '❤️' : '🤍'}</button>
    </div>
  </article>`;
}

function groupedByLevel(list, mode) {
  let html = '';
  for (let level = 0; level <= 9; level += 1) {
    const group = list.filter((spell) => spell.livello === level);
    if (!group.length) continue;
    html += `<h3 class="level-heading">${level === 0 ? '🎭 Trucchetti' : `Livello ${level}`}</h3>`
      + group.map((spell) => spellCard(spell, mode)).join('');
  }
  return html;
}

function renderPrepared() {
  const prepared = character().preparedSpells
    .map((id) => spellsById.get(id)).filter(Boolean)
    .sort((a, b) => a.livello - b.livello || a.nome.localeCompare(b.nome, 'it'));
  els.preparedList.innerHTML = prepared.length
    ? groupedByLevel(prepared, 'cast')
    : `<div class="card empty">
         <h3>✨ Nessun incantesimo preparato</h3>
         <p>Vai nell'Archivio e tocca la stella ☆ sugli incantesimi da portare con te.</p>
         <button type="button" class="btn btn-accent" data-action="go-archive">
           📚 Apri l'Archivio</button>
       </div>`;
}

function renderArchive() {
  const results = searchSpells(spells, ui.filters, character());
  const c = character();
  els.archiveCount.textContent =
    `${results.length} incantesimi · ⭐ ${c.preparedSpells.length} preparati · ❤️ ${c.favoriteSpells.length} preferiti`;
  els.archiveList.innerHTML = results.length
    ? groupedByLevel(results, 'archive')
    : '<div class="card empty">🔮 Nessun incantesimo trovato con questi filtri.</div>';
}

function renderAll() {
  renderHeader();
  renderPrepared();
  renderArchive();
  renderSlots();
  renderCharacter();
}

/* ---------------- Azioni sugli incantesimi ---------------- */

function toggleInList(list, id) {
  const index = list.indexOf(id);
  if (index === -1) list.push(id);
  else list.splice(index, 1);
  return index === -1;
}

document.querySelector('main').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const spell = spellsById.get(button.dataset.id);
  const c = character();

  switch (button.dataset.action) {
    case 'go-archive':
      switchTab('archive');
      break;
    case 'detail':
      if (spell) openDetail(spell);
      break;
    case 'cast':
      if (spell) startCast(spell);
      break;
    case 'toggle-prepared': {
      if (!spell) break;
      const added = toggleInList(c.preparedSpells, spell.id);
      persist();
      renderPrepared();
      renderArchive();
      renderSlots();
      toast(added ? `⭐ ${spell.nome} preparato` : `📖 ${spell.nome} rimosso dai preparati`);
      break;
    }
    case 'toggle-favorite': {
      if (!spell) break;
      const added = toggleInList(c.favoriteSpells, spell.id);
      persist();
      renderPrepared();
      renderArchive();
      toast(added ? `❤️ ${spell.nome} nei preferiti` : `${spell.nome} rimosso dai preferiti`);
      break;
    }
    default:
      break;
  }
});

function openDetail(spell) {
  const c = character();
  const ability = spellAbility(spell);
  els.spellDetail.innerHTML = `
    <h3>${SCHOOL_ICONS[spell.scuola] ?? '📜'} ${esc(spell.nome)}</h3>
    <p class="muted">${spell.livello === 0 ? 'Trucchetto' : `Livello ${spell.livello}`}
      · ${esc(spell.scuola)}
      ${spell.concentrazione ? '· 🎯 Concentrazione' : ''}
      ${spell.rituale ? '· 📿 Rituale' : ''}</p>
    <div class="detail-grid">
      <div><b>Tempo di lancio:</b> ${esc(spell.tempoLancio)}</div>
      <div><b>Gittata:</b> ${esc(spell.gittata)}</div>
      <div><b>Componenti:</b> ${esc(spell.componenti)}</div>
      <div><b>Durata:</b> ${esc(spell.durata)}</div>
      <div><b>Classi:</b> ${esc(spell.lanciatori.join(', '))}</div>
      <div><b>CD:</b> ${spellSaveDc(c, ability)} · <b>ATT:</b> +${spellAttackBonus(c, ability)}</div>
    </div>
    <p>${esc(spell.descrizione)}</p>
    <label class="list-field">🎯 Caratteristica per questo incantesimo
      <select id="ability-override">
        <option value="">Automatica (${ABILITY_NAMES[primaryAbility(c.class)]})</option>
        ${ABILITIES.map((key) => `
          <option value="${key}" ${c.spellAbilityOverrides[spell.id] === key ? 'selected' : ''}>
            ${ABILITY_NAMES[key]} (${ABILITY_LABELS[key]})</option>`).join('')}
      </select>
    </label>
    <div class="button-row">
      <button type="button" class="btn btn-accent" id="detail-cast">⚡ Lancia</button>
      <button type="button" class="btn" id="detail-prepared">
        ${c.preparedSpells.includes(spell.id) ? '⭐ Preparato' : '☆ Prepara'}</button>
    </div>`;
  els.spellDialog.showModal();

  $('#ability-override').addEventListener('change', (event) => {
    if (event.target.value) c.spellAbilityOverrides[spell.id] = event.target.value;
    else delete c.spellAbilityOverrides[spell.id];
    persist();
    renderPrepared();
    renderArchive();
    openDetail(spell);
  });
  $('#detail-cast').addEventListener('click', () => {
    els.spellDialog.close();
    startCast(spell);
  });
  $('#detail-prepared').addEventListener('click', () => {
    toggleInList(c.preparedSpells, spell.id);
    persist();
    renderAll();
    openDetail(spell);
  });
}

document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-close]') || event.target === dialog) dialog.close();
  });
});

/* ---------------- Lancio ---------------- */

function availableSlotLevels(spell) {
  const c = character();
  const maximums = slotMaximums(c);
  const levels = [];
  for (let level = Math.max(1, spell.livello); level <= 9; level += 1) {
    if (c.slotsUsed[level] < maximums[level]) levels.push(level);
  }
  return levels;
}

function startCast(spell) {
  if (spell.livello === 0) return castSpell(spell, null);
  const levels = availableSlotLevels(spell);
  if (!levels.length && !spell.rituale) {
    return toast(`❌ Nessuno slot disponibile per ${spell.nome}`, true);
  }
  if (levels.length === 1 && !spell.rituale) return castSpell(spell, levels[0]);

  const c = character();
  const maximums = slotMaximums(c);
  els.castContent.innerHTML = `
    <h3>⚡ ${esc(spell.nome)}</h3>
    <p class="muted">Scegli come lanciarlo:</p>
    <div class="cast-options">
      ${spell.rituale ? `
        <button type="button" class="btn" data-cast-ritual>
          📿 Come rituale <span class="muted">(10 minuti in più, nessuno slot)</span>
        </button>` : ''}
      ${levels.map((level) => `
        <button type="button" class="btn ${level === spell.livello ? 'btn-accent' : ''}"
                data-cast-level="${level}">
          Slot di livello ${level}${level > spell.livello ? ' ⬆️ potenziato' : ''}
          <span class="muted">(${maximums[level] - c.slotsUsed[level]} rimasti)</span>
        </button>`).join('')}
      <button type="button" class="btn btn-ghost" data-close>Annulla</button>
    </div>`;
  els.castDialog.showModal();
  els.castContent.querySelectorAll('[data-cast-level]').forEach((button) => {
    button.addEventListener('click', () => {
      els.castDialog.close();
      castSpell(spell, Number(button.dataset.castLevel));
    });
  });
  els.castContent.querySelector('[data-cast-ritual]')?.addEventListener('click', () => {
    els.castDialog.close();
    castSpell(spell, null);
  });
}

function castSpell(spell, slotLevel) {
  const c = character();
  if (slotLevel !== null) {
    if (c.slotsUsed[slotLevel] >= slotMaximums(c)[slotLevel]) {
      return toast('❌ Slot non più disponibile', true);
    }
    c.slotsUsed[slotLevel] += 1;
  }
  let message = slotLevel === null
    ? `✨ ${spell.nome} lanciato${spell.rituale && spell.livello > 0 ? ' come rituale' : ''}!`
    : `⚡ ${spell.nome} lanciato con slot di livello ${slotLevel}`
      + `${slotLevel > spell.livello ? ' (potenziato)' : ''}!`;
  if (spell.concentrazione) {
    if (state.concentration && state.concentration !== spell.id) {
      message += ` Concentrazione spostata da ${spellsById.get(state.concentration)?.nome ?? 'altro incantesimo'}.`;
    }
    state.concentration = spell.id;
  }
  persist();
  renderHeader();
  renderSlots();
  toast(message);
}

/* ---------------- Riposi ---------------- */

function rest(kind) {
  const c = character();
  if (kind === 'long') {
    for (let level = 1; level <= 9; level += 1) c.slotsUsed[level] = 0;
    state.concentration = null;
  } else if (c.class === 'Warlock') {
    for (let level = 1; level <= 9; level += 1) c.slotsUsed[level] = 0;
  }
  for (const def of resourceDefinitions(c)) {
    if (kind === 'long' || def.recharge === 'short') {
      c.resources[def.key] = def.max;
    }
  }
  persist();
  renderAll();
  toast(kind === 'long'
    ? '🛏️ Riposo lungo: slot e risorse recuperati'
    : '🌙 Riposo breve completato');
}

$('#short-rest-btn').addEventListener('click', () => {
  if (confirm('Fare un riposo breve?')) rest('short');
});
$('#long-rest-btn').addEventListener('click', () => {
  if (confirm('Fare un riposo lungo? Slot e risorse verranno recuperati.')) rest('long');
});

/* ---------------- Filtri archivio ---------------- */

function buildFilters() {
  $('#level-chips').innerHTML = Array.from({ length: 10 }, (_, level) => `
    <button type="button" data-level-chip="${level}"
            aria-label="Livello ${level === 0 ? 'trucchetti' : level}">
      ${level === 0 ? 'T' : level}</button>`).join('');
  $('#filter-class').innerHTML = '<option value="all">Tutte le classi</option>'
    + Object.keys(CLASSES).map((name) =>
      `<option value="${esc(name)}" ${ui.filters.className === name ? 'selected' : ''}>${esc(name)}</option>`).join('');
  const schools = [...new Set(spells.map((s) => s.scuola))].sort();
  $('#filter-school').innerHTML = '<option value="all">Tutte le scuole</option>'
    + schools.map((school) => `<option value="${esc(school)}">${esc(school)}</option>`).join('');
}

$('#level-chips').addEventListener('click', (event) => {
  const button = event.target.closest('[data-level-chip]');
  if (!button) return;
  const level = Number(button.dataset.levelChip);
  ui.filters.levels = ui.filters.levels.includes(level)
    ? ui.filters.levels.filter((l) => l !== level)
    : [...ui.filters.levels, level];
  button.classList.toggle('active', ui.filters.levels.includes(level));
  renderArchive();
});

let searchTimer;
$('#spell-search').addEventListener('input', (event) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    ui.filters.query = event.target.value;
    renderArchive();
  }, 180);
});
$('#filter-class').addEventListener('change', (event) => {
  ui.filters.className = event.target.value;
  renderArchive();
});
$('#filter-school').addEventListener('change', (event) => {
  ui.filters.school = event.target.value;
  renderArchive();
});
for (const [id, key] of [
  ['#filter-prepared', 'onlyPrepared'], ['#filter-favorites', 'onlyFavorites'],
  ['#filter-ritual', 'onlyRitual'], ['#filter-concentration', 'onlyConcentration'],
]) {
  $(id).addEventListener('change', (event) => {
    ui.filters[key] = event.target.checked;
    renderArchive();
  });
}
$('#clear-filters').addEventListener('click', () => {
  ui.filters = {
    query: '', levels: [], className: 'all', school: 'all',
    onlyPrepared: false, onlyFavorites: false,
    onlyRitual: false, onlyConcentration: false,
  };
  $('#spell-search').value = '';
  $('#filter-class').value = 'all';
  $('#filter-school').value = 'all';
  document.querySelectorAll('#level-chips button').forEach((b) => b.classList.remove('active'));
  document.querySelectorAll('.filter-toggles input').forEach((i) => { i.checked = false; });
  renderArchive();
});

/* ---------------- Slot e risorse ---------------- */

function renderSlots() {
  const c = character();
  const maximums = slotMaximums(c);
  const preparedCantrips = c.preparedSpells
    .filter((id) => spellsById.get(id)?.livello === 0).length;
  const preparedLeveled = c.preparedSpells.length - preparedCantrips;
  const maxPrep = maxPrepared(c);

  const slotRows = Array.from({ length: 9 }, (_, i) => i + 1)
    .filter((level) => maximums[level] > 0)
    .map((level) => {
      const available = maximums[level] - c.slotsUsed[level];
      const dots = Array.from({ length: maximums[level] }, (_, i) => `
        <button type="button" class="slot-dot ${i < available ? '' : 'used'}"
                data-slot-dot="${level}" data-index="${i}"
                aria-label="Slot livello ${level} ${i < available ? 'disponibile' : 'usato'}">
        </button>`).join('');
      return `<div class="slot-level-row">
        <span class="slot-level-label">Livello ${level}</span>
        <span class="slot-dots">${dots}</span>
        <span class="muted">${available}/${maximums[level]}</span>
      </div>`;
    }).join('');

  const resources = resourceDefinitions(c).map((def) => `
    <div class="resource-row">
      <span class="label">${esc(def.label)}
        <span class="muted">(${def.recharge === 'short' ? 'riposo breve' : 'riposo lungo'})</span></span>
      <button type="button" class="btn btn-small" data-resource="${def.key}" data-delta="-1"
              ${c.resources[def.key] <= 0 ? 'disabled' : ''}>−</button>
      <span class="count">${c.resources[def.key]} / ${def.max}</span>
      <button type="button" class="btn btn-small" data-resource="${def.key}" data-delta="1"
              ${c.resources[def.key] >= def.max ? 'disabled' : ''}>+</button>
    </div>`).join('');

  els.slotsView.innerHTML = `
    <div class="card">
      <h2>📊 ${esc(c.name)}</h2>
      <div class="stats-grid">
        <div><div class="value">${spellSaveDc(c)}</div><div class="label">CD incantesimi</div></div>
        <div><div class="value">+${spellAttackBonus(c)}</div><div class="label">Attacco magico</div></div>
        <div><div class="value">+${proficiencyBonus(c.level)}</div><div class="label">Competenza</div></div>
        <div><div class="value">${preparedCantrips}/${maxCantrips(c)}</div><div class="label">Trucchetti</div></div>
        <div><div class="value">${preparedLeveled}${maxPrep ? `/${maxPrep}` : ''}</div>
             <div class="label">Preparati${maxPrep ? '' : ' (conosciuti)'}</div></div>
      </div>
      ${maxPrep && preparedLeveled > maxPrep
        ? `<p class="muted">⚠️ Hai preparato più incantesimi del massimo base (${maxPrep}):
             va bene se hai talenti o oggetti che lo permettono.</p>` : ''}
    </div>
    <div class="card">
      <h3>💫 Slot incantesimi</h3>
      <p class="muted">Tocca una sfera per segnare uno slot usato o recuperato.</p>
      ${slotRows || '<p class="empty">Nessuno slot a questo livello.</p>'}
    </div>
    ${resources ? `<div class="card"><h3>✨ Risorse di classe</h3>${resources}</div>` : ''}
    <div class="rest-row">
      <button type="button" class="btn" data-rest="short">🌙 Riposo breve</button>
      <button type="button" class="btn btn-accent" data-rest="long">🛏️ Riposo lungo</button>
    </div>`;
}

els.slotsView.addEventListener('click', (event) => {
  const c = character();
  const dot = event.target.closest('[data-slot-dot]');
  if (dot) {
    const level = Number(dot.dataset.slotDot);
    const index = Number(dot.dataset.index);
    const available = slotMaximums(c)[level] - c.slotsUsed[level];
    c.slotsUsed[level] = clamp(
      c.slotsUsed[level] + (index < available ? 1 : -1), 0, slotMaximums(c)[level]);
    persist();
    renderHeader();
    renderSlots();
    return;
  }
  const resourceButton = event.target.closest('[data-resource]');
  if (resourceButton) {
    const def = resourceDefinitions(c)
      .find((d) => d.key === resourceButton.dataset.resource);
    if (def) {
      c.resources[def.key] = clamp(
        c.resources[def.key] + Number(resourceButton.dataset.delta), 0, def.max);
      persist();
      renderSlots();
    }
    return;
  }
  const restButton = event.target.closest('[data-rest]');
  if (restButton && confirm(
    restButton.dataset.rest === 'long' ? 'Fare un riposo lungo?' : 'Fare un riposo breve?')) {
    rest(restButton.dataset.rest);
  }
});

/* ---------------- Personaggio ---------------- */

function renderCharacter() {
  const c = character();
  const slotSettings = c.manualSlotMode ? c.manualSlots : c.customSlotBonus;
  els.characterView.innerHTML = `
  <div class="card">
    <h2>🧙 Personaggio</h2>
    <div class="field-grid">
      <label>Nome<input type="text" maxlength="60" value="${esc(c.name)}" data-field="name"></label>
      <label>Classe
        <select data-field="class">
          ${Object.keys(CLASSES).map((name) =>
            `<option value="${esc(name)}" ${c.class === name ? 'selected' : ''}>${esc(name)}</option>`).join('')}
        </select>
      </label>
      <label>Razza<input type="text" maxlength="60" value="${esc(c.race)}" data-field="race"></label>
      <label>Allineamento<input type="text" maxlength="60" value="${esc(c.alignment)}" data-field="alignment"></label>
    </div>
    <div class="level-row">
      <span>⚙️ Livello</span>
      <button type="button" class="btn btn-small" data-level-delta="-1" ${c.level <= 1 ? 'disabled' : ''}>−</button>
      <span class="level-number">${c.level}</span>
      <button type="button" class="btn btn-small" data-level-delta="1" ${c.level >= 20 ? 'disabled' : ''}>+</button>
      <span class="muted">slot e risorse si aggiornano da soli, senza ricaricarsi</span>
    </div>
    <div class="stat-grid">
      ${ABILITIES.map((ability) => `
        <label>${ABILITY_LABELS[ability]}
          <input type="number" min="1" max="30" value="${c.stats[ability]}"
                 data-field="stats.${ability}">
          <span class="mod">${abilityMod(c.stats[ability]) >= 0 ? '+' : ''}${abilityMod(c.stats[ability])}</span>
        </label>`).join('')}
    </div>
    <div class="stats-grid spaced">
      <div><div class="value">${spellSaveDc(c)}</div><div class="label">CD (${ABILITY_LABELS[primaryAbility(c.class)]})</div></div>
      <div><div class="value">+${spellAttackBonus(c)}</div><div class="label">Attacco magico</div></div>
      <div><div class="value">+${proficiencyBonus(c.level)}</div><div class="label">Competenza</div></div>
      <div><div class="value">${abilityMod(c.stats.des) >= 0 ? '+' : ''}${abilityMod(c.stats.des)}</div><div class="label">Iniziativa</div></div>
      <div><div class="value">${maxCantrips(c)}</div><div class="label">Trucchetti max</div></div>
    </div>
  </div>

  <div class="card">
    <h3>💫 Slot personalizzati</h3>
    <label class="filter-toggles">
      <input type="checkbox" id="manual-slot-mode" ${c.manualSlotMode ? 'checked' : ''}>
      Modalità manuale (sostituisce la tabella della classe)
    </label>
    <p class="muted">${c.manualSlotMode
      ? 'Imposta direttamente quanti slot hai per livello.'
      : 'Slot bonus da talenti, razza o oggetti, aggiunti alla tabella.'}</p>
    <div class="bonus-grid">
      ${Array.from({ length: 9 }, (_, i) => i + 1).map((level) => `
        <label>Liv. ${level}
          <input type="number" min="0" max="20" value="${slotSettings[level]}"
                 data-slot-setting="${level}">
        </label>`).join('')}
    </div>
    <div class="field-grid">
      <label>Trucchetti bonus
        <input type="number" min="0" max="10" value="${c.bonusCantrips}" data-field="bonusCantrips">
      </label>
    </div>
  </div>

  ${listDefinitions(c.class).length ? `
  <div class="card">
    <h3>✨ ${esc(c.class)}</h3>
    ${listDefinitions(c.class).map((def) => `
      <label class="list-field">${esc(def.label)} (separati da virgola)
        <input type="text" value="${esc((c.lists[def.key] ?? []).join(', '))}"
               data-list="${def.key}">
      </label>`).join('')}
  </div>` : ''}

  <div class="card">
    <h3>📝 Note</h3>
    <textarea data-field="notes" placeholder="Tratti, capacità, oggetti magici…">${esc(c.notes)}</textarea>
    <div class="button-row">
      <button type="button" class="btn" id="export-btn">⬇️ Esporta personaggio</button>
      <button type="button" class="btn" id="import-btn">⬆️ Importa personaggio</button>
      <input type="file" id="import-file" accept=".json,application/json" hidden>
      <button type="button" class="btn btn-ghost" id="reset-btn">🗑️ Nuovo personaggio</button>
    </div>
  </div>`;
}

function updateCharacter(mutator) {
  const draft = structuredClone(character());
  mutator(draft);
  state.character = sanitizeCharacter(draft);
  persist();
  renderAll();
}

els.characterView.addEventListener('change', (event) => {
  const field = event.target.closest('[data-field]');
  const slotSetting = event.target.closest('[data-slot-setting]');
  const listField = event.target.closest('[data-list]');

  if (event.target.id === 'manual-slot-mode') {
    updateCharacter((draft) => {
      draft.manualSlotMode = event.target.checked;
      if (draft.manualSlotMode) {
        draft.manualSlots = slotMaximums(character());
      }
    });
    return;
  }
  if (slotSetting) {
    const level = slotSetting.dataset.slotSetting;
    updateCharacter((draft) => {
      const target = draft.manualSlotMode ? draft.manualSlots : draft.customSlotBonus;
      target[level] = Math.max(0, Math.trunc(Number(slotSetting.value)) || 0);
    });
    return;
  }
  if (listField) {
    updateCharacter((draft) => {
      draft.lists[listField.dataset.list] = listField.value
        .split(',').map((item) => item.trim()).filter(Boolean);
    });
    return;
  }
  if (field) {
    const [parent, child] = field.dataset.field.split('.');
    updateCharacter((draft) => {
      if (child) draft[parent][child] = field.value;
      else draft[parent] = field.value;
    });
  }
});

els.characterView.addEventListener('click', (event) => {
  const levelButton = event.target.closest('[data-level-delta]');
  if (levelButton) {
    updateCharacter((draft) => {
      draft.level = clamp(draft.level + Number(levelButton.dataset.levelDelta), 1, 20);
    });
    toast(`Livello ${character().level}`);
    return;
  }
  if (event.target.closest('#export-btn')) {
    const blob = new Blob([exportCharacter(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${character().name.replace(/[^\w-]+/g, '_').toLowerCase() || 'personaggio'}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 100);
    toast('⬇️ Personaggio esportato');
  }
  if (event.target.closest('#import-btn')) $('#import-file').click();
  if (event.target.closest('#reset-btn')
      && confirm('Creare un nuovo personaggio? Quello attuale verrà sostituito (esportalo prima se vuoi conservarlo).')) {
    state.character = defaultCharacter();
    state.concentration = null;
    persist();
    renderAll();
    toast('🧙 Nuovo personaggio creato');
  }
});

els.characterView.addEventListener('change', async (event) => {
  if (event.target.id !== 'import-file' || !event.target.files?.[0]) return;
  try {
    const imported = importCharacter(await event.target.files[0].text());
    state.character = imported;
    state.concentration = null;
    persist();
    renderAll();
    toast(`✅ Personaggio "${imported.name}" importato`);
  } catch (error) {
    toast(`❌ Importazione fallita: ${error.message}`, true);
  }
});

/* ---------------- Avvio ---------------- */

async function init() {
  applyTheme();
  buildFilters();
  renderHeader();
  renderCharacter();
  try {
    const loaded = await loadSpells();
    spells = loaded.spells;
    spellsById = new Map(spells.map((spell) => [spell.id, spell]));
    if (loaded.failures.length) {
      showNotice(`⚠️ Alcuni livelli di incantesimi non sono stati caricati: ${loaded.failures.join(', ')}`);
    }
  } catch (error) {
    console.error('Errore caricamento incantesimi', error);
    showNotice('⚠️ Impossibile caricare gli incantesimi. Controlla la connessione e ricarica.');
  }
  buildFilters();
  renderAll();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch((error) => {
      console.error('Registrazione service worker fallita', error);
    });
  });
}

init();
