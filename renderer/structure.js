import { state } from './state.js';
import { uiGet, uiSet } from './ui.js';
import { t } from './i18n.js';
import { askText, askChoice } from './input-modal.js';
import { notifySceneChanged } from './scene.js';

const wrapper = document.getElementById('structure-wrapper');
const addLineBtn = document.getElementById('addStructureLine');
const autoTitlesToggle = document.getElementById('structureAutoTitles');
const countEl = document.getElementById('structureCount');

const sidebar = document.getElementById('structureSidebar');
const toggleBtn = document.getElementById('structureToggleBtn');
const closeBtn = document.getElementById('structureClose');

const rows = new Map();   // key -> { el, sig }

// Запоминать, открыта ли панель, между перезапусками.
const PREF_KEY = 'hyuga.ui.structureOpen';
const savedPref = () => uiGet(PREF_KEY, null);
const savePref = (open) => uiSet(PREF_KEY, open ? '1' : '0');

// ---- Открытие / закрытие сайдбара ----
function openSidebar() {
  if (!sidebar) return;
  sidebar.classList.remove('hidden');
  document.body.classList.add('structure-open');
  if (toggleBtn) {
    toggleBtn.classList.add('active');
    toggleBtn.classList.remove('collapsed');
    toggleBtn.setAttribute('aria-expanded', 'true');
    toggleBtn.title = t('structure.closeBtn');
  }
  savePref(true);
  renderStructure();
}
function closeSidebar() {
  if (!sidebar) return;
  // DOM сбрасываем после анимации — иначе панель «пустеет» на глазах
  setTimeout(() => { rows.clear(); if (wrapper) wrapper.innerHTML = ''; }, 320);
  sidebar.classList.add('hidden');
  document.body.classList.remove('structure-open');
  if (toggleBtn) {
    toggleBtn.classList.remove('active');
    toggleBtn.classList.add('collapsed');
    toggleBtn.setAttribute('aria-expanded', 'false');
    toggleBtn.title = t('structure.open');
  }
  savePref(false);
}
if (toggleBtn) toggleBtn.addEventListener('click', () => {
  if (sidebar.classList.contains('hidden')) openSidebar(); else closeSidebar();
});
// ---- Ключ/сигнатура строки ----
function sig(line) {
  return line.type + '|' + (line.text || '') + '|' + (line.chords || []).join(',') + '|'
    + (line.lyrics || '') + '|' + (line.verseId || '') + '|'
    + (state.structure.autoTitles ? 1 : 0);
}

function keyFor(line, i, used) {
  // Строки, привязанные к куплету, узнаваемы между перерисовками —
  // тогда reorder не пересоздаёт DOM и не моргает
  let k = line.verseId ? 'v:' + line.verseId : null;
  if (k && used.has(k)) k = null;
  if (!k) k = 'i:' + i + ':' + sig(line);
  used.add(k);
  return k;
}

// ---- Рендер (диф по строкам, без innerHTML='') ----
export function renderStructure() {
  if (!wrapper) return;

  const lines = state.structure.lines || [];
  if (countEl) countEl.textContent = t('structure.lines', { n: lines.length });
  if (autoTitlesToggle && autoTitlesToggle.checked !== (state.structure.autoTitles !== false)) {
    autoTitlesToggle.checked = state.structure.autoTitles !== false;
  }

  if (lines.length === 0) {
    if (rows.size) { rows.clear(); wrapper.innerHTML = ''; }
    if (!wrapper.querySelector('.structure-empty-hint')) {
      const hint = document.createElement('div');
      hint.className = 'structure-empty-hint';
      hint.textContent = t('structure.emptyHint');
      wrapper.appendChild(hint);
    }
    return;
  }

  const hint = wrapper.querySelector('.structure-empty-hint');
  if (hint) hint.remove();

  const used = new Set();
  const next = new Map();
  let prev = null;
  lines.forEach((line, idx) => {
    const key = keyFor(line, idx, used);
    const s = sig(line);
    let entry = rows.get(key);
    if (!entry) {
      entry = { el: buildRow(line, idx), sig: s };
    } else if (entry.sig !== s) {
      updateRow(entry.el, line, idx);
      entry.sig = s;
    } else {
      entry.el.dataset.index = String(idx);   // индекс мог сместиться при reorder
    }
    entry.el.classList.toggle('is-current', !!line.verseId && line.verseId === state.activeVerseId);
    next.set(key, entry);
    // ставим на место без пересоздания — никаких «миганий» при обновлении
    const ref = prev ? prev.nextSibling : wrapper.firstChild;
    if (ref !== entry.el) wrapper.insertBefore(entry.el, ref);
    prev = entry.el;
  });
  // строки, которых больше нет в состоянии — убираем
  for (const [key, entry] of rows) if (!next.has(key)) entry.el.remove();
  rows.clear();
  for (const [k, v] of next) rows.set(k, v);
}

function buildRow(line, idx) {
  const row = document.createElement('div');
  row.dataset.index = String(idx);
  updateRow(row, line, idx, true);
  return row;
}

function updateRow(row, line, idx) {
  row.className = 'structure-row structure-row-' + line.type;
  row.dataset.index = String(idx);
  row.dataset.verseId = line.verseId || '';

  // Пересобираем содержимое строки — строки маленькие, это дешевле diff-а
  row.textContent = '';

  if (line.type === 'heading') {
    const h = document.createElement('div');
    h.className = 'structure-heading';
    h.textContent = line.text || '—';
    h.title = t('structure.editHeading');
    h.tabIndex = 0;
    h.setAttribute('role', 'button');
    h.addEventListener('click', () => editLine(Number(row.dataset.index), 'heading'));
    h.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); editLine(Number(row.dataset.index), 'heading'); }
    });
    row.appendChild(h);
    row.appendChild(makeDeleteBtn(row));
  } else if (line.type === 'chordline') {
    if (state.structure.autoTitles) {
      const title = headingTextFor(line, idx);
      if (title) {
        const auto = document.createElement('div');
        auto.className = 'structure-auto-title';
        auto.textContent = title;
        row.appendChild(auto);
      }
    }

    const chordsRow = document.createElement('div');
    chordsRow.className = 'structure-chords-row';
    const names = line.chords || [];
    if (names.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'structure-chords-empty';
      empty.textContent = t('structure.noChords');
      chordsRow.appendChild(empty);
    } else {
      for (const cn of names) {
        const c = document.createElement('span');
        c.className = 'structure-chord';
        c.textContent = cn;
        chordsRow.appendChild(c);
      }
    }
    row.appendChild(chordsRow);

    if (line.lyrics && line.lyrics.trim()) {
      const ly = document.createElement('div');
      ly.className = 'structure-lyrics';
      ly.textContent = line.lyrics;
      row.appendChild(ly);
    }

    const actions = document.createElement('div');
    actions.className = 'structure-row-actions';

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'btn btn-sm btn-blue';
    edit.textContent = '✎';
    edit.title = t('structure.editLine');
    edit.setAttribute('aria-label', t('structure.editLine'));
    edit.addEventListener('click', (e) => {
      e.stopPropagation();
      editLine(Number(row.dataset.index), 'chordline');
    });
    actions.appendChild(edit);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn btn-sm btn-red';
    del.textContent = '✕';
    del.title = t('structure.deleteLine');
    del.setAttribute('aria-label', t('structure.deleteLine'));
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      // chordline привязан к куплету: удаляем куплет целиком, иначе — просто строку
      const i = Number(row.dataset.index);
      const cur = state.structure.lines[i];
      if (cur && cur.verseId) {
        window.dispatchEvent(new CustomEvent('verse:delete-request', { detail: { verseId: cur.verseId } }));
      } else {
        state.structure.lines.splice(i, 1);
        notifySceneChanged();
        renderStructure();
      }
    });
    actions.appendChild(del);

    row.appendChild(actions);
  } else if (line.type === 'lyrics') {
    const ly = document.createElement('div');
    ly.className = 'structure-lyrics';
    ly.textContent = line.text || '';
    ly.title = t('structure.editLine');
    ly.tabIndex = 0;
    ly.setAttribute('role', 'button');
    ly.addEventListener('click', () => editLine(Number(row.dataset.index), 'lyrics'));
    ly.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); editLine(Number(row.dataset.index), 'lyrics'); }
    });
    row.appendChild(ly);
    row.appendChild(makeDeleteBtn(row));
  } else if (line.type === 'empty') {
    const sp = document.createElement('div');
    sp.className = 'structure-spacer';
    sp.setAttribute('aria-hidden', 'true');
    row.appendChild(sp);
    row.appendChild(makeDeleteBtn(row));
  }
}

function headingTextFor(line, idx) {
  for (let i = idx - 1; i >= 0; i--) {
    const l = state.structure.lines[i];
    if (l.type === 'heading') return l.text || '';
  }
  return '';
}

function makeDeleteBtn(row) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn btn-sm btn-red structure-del';
  b.textContent = '✕';
  b.title = t('structure.deleteLine');
  b.setAttribute('aria-label', t('structure.deleteLine'));
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    const i = Number(row.dataset.index);
    const line = state.structure.lines[i];
    if (!line) return;
    if (line.type === 'heading' && line.verseId) {
      window.dispatchEvent(new CustomEvent('verse:delete-request', {
        detail: { verseId: line.verseId }
      }));
      return;
    }
    state.structure.lines.splice(i, 1);
    notifySceneChanged();
    renderStructure();
  });
  return b;
}

async function editLine(idx, kind) {
  const line = state.structure.lines[idx];
  if (!line) return;

  if (kind === 'heading') {
    const v = await askText(t('structure.promptHeading'), line.text || '');
    if (v === null) return;
    line.text = v.trim();
    if (line.verseId) {
      const verse = state.verses.find(x => x.id === line.verseId);
      if (verse) {
        verse.title = line.text;
        window.dispatchEvent(new CustomEvent('verse:title-changed', {
          detail: { verseId: verse.id, title: verse.title }
        }));
      }
    }
    notifySceneChanged();
    renderStructure();
  } else if (kind === 'lyrics') {
    const v = await askText(t('structure.promptLyrics'), line.text || '', { multiline: true, hint: t('common.ctrlEnter') });
    if (v === null) return;
    line.text = v;
    notifySceneChanged();
    renderStructure();
  } else if (kind === 'chordline') {
    // Редактируем ТОЛЬКО текст. Аккорды берутся из куплета.
    const ly = await askText(t('structure.promptLyrics'), line.lyrics || '', { multiline: true, hint: t('common.ctrlEnter') });
    if (ly === null) return;
    line.lyrics = ly;
    notifySceneChanged();
    renderStructure();
  }
}

// ---- Добавление строки ----
if (addLineBtn) {
  addLineBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const choice = await askChoice(t('structure.addPrompt'), [
      { value: 'heading', label: t('structure.addHeading'), icon: 'H' },
      { value: 'lyrics', label: t('structure.addLyrics'), icon: '¶' },
      { value: 'empty', label: t('structure.addEmpty'), icon: '␣' },
    ]);
    if (!choice) return;

    if (choice === 'heading') {
      const v = await askText(t('structure.promptHeading'), '');
      if (v === null) return;
      state.structure.lines.push({ type: 'heading', text: v.trim() });
    } else if (choice === 'lyrics') {
      const v = await askText(t('structure.promptLyrics'), '', { multiline: true, hint: t('common.ctrlEnter') });
      if (v === null) return;
      state.structure.lines.push({ type: 'lyrics', text: v });
    } else if (choice === 'empty') {
      state.structure.lines.push({ type: 'empty' });
    }
    notifySceneChanged();
    renderStructure();
  });
}

// ---- Auto-titles toggle ----
if (autoTitlesToggle) {
  autoTitlesToggle.checked = state.structure.autoTitles !== false;
  autoTitlesToggle.addEventListener('change', () => {
    state.structure.autoTitles = autoTitlesToggle.checked;
    notifySceneChanged();
    renderStructure();
  });
}

// ---- Подписки: несколько событий в одном кадре = одна перерисовка ----
let scheduled = false;
function scheduleRender() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => { scheduled = false; renderStructure(); });
}

window.addEventListener('structure:changed', scheduleRender);
// активный kuplet подсвечивается в листе структуры — без полной перерисовки
window.addEventListener('verse:activated', (e) => {
  const id = e.detail && e.detail.verseId;
  rows.forEach(({ el }) => el.classList.toggle('is-current', el.dataset.verseId === id));
});
window.addEventListener('scene:changed', scheduleRender);
window.addEventListener('structure:heading-changed', scheduleRender);

window.addEventListener('langchange', () => {
  rows.clear();
  if (wrapper) wrapper.innerHTML = '';
  renderStructure();
});

// Сохранённый выбор пользователя важнее ширины окна: при 1240px и меньше
// панель и так спроектирована как наложение (см. @media в styles.css).
// Ширина решает только самый первый запуск, когда значения ещё нет.
function initSidebar() {
  const pref = savedPref();
  if (pref === '1') return openSidebar();
  if (pref === '0') return closeSidebar();
  if (window.innerWidth <= 1240) closeSidebar(); else openSidebar();
}
initSidebar();

// Крестик в шапке панели — тот же closeSidebar, что и у кнопки ☰.
if (closeBtn) closeBtn.addEventListener('click', () => closeSidebar());
