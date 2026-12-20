import {
  state,
  generateVerseId,
  addVerseToStructure,
  syncVerseToStructure,
  removeVerseFromStructure,
} from './state.js';
import { drawChordSVG } from './chord-svg.js';
import { t } from './i18n.js';
import { showToast } from './toast.js';
import { askConfirm } from './input-modal.js';
import { notifySceneChanged } from './scene.js';
import { isApplying } from './scene.js';

const versesWrapper = document.getElementById('verses-wrapper');
const addVerseBtn = document.getElementById('addVerseBtn');

// Структурные изменения (куплет удалён/перемешан) — полный перерисов.
// Точечные изменения аккордов — обновляем только один куплет.
function notifyStructureChanged() {
  window.dispatchEvent(new CustomEvent('structure:changed'));
}

// ---- Добавление куплета ----
export function addVerse(title) {
  const id = generateVerseId();
  const defaultTitle = t('verses.default', { n: state.verses.length + 1 });
  const verse = { id, title: title || defaultTitle, chords: [] };
  state.verses.push(verse);
  if (!state.activeVerseId) state.activeVerseId = id;

  addVerseToStructure(verse);      // синхронизация
  notifyStructureChanged();

  renderVerses(id);
  return id;
}

// ---- Удаление куплета ----
export function deleteVerse(id) {
  const idx = state.verses.findIndex(v => v.id === id);
  if (idx === -1) return;

  removeVerseFromStructure(id);    // синхронизация
  state.verses.splice(idx, 1);

  if (state.activeVerseId === id) {
    state.activeVerseId = state.verses.length > 0 ? state.verses[0].id : null;
  }

  notifyStructureChanged();
  renderVerses();
}

// ---- Выбор активного куплета (без пересборки DOM) ----
export function setActiveVerse(id) {
  if (state.activeVerseId === id) return;
  state.activeVerseId = id;
  updateActiveUI();
  window.dispatchEvent(new CustomEvent('verse:activated', { detail: { verseId: id } }));
}

// ---- Закрепление аккорда ----
export function pinChordToActiveVerse(c) {
  if (!state.activeVerseId) addVerse();
  const verse = state.verses.find(v => v.id === state.activeVerseId);
  if (!verse) return;

  verse.chords.push({ ...c, _new: true });
  syncVerseToStructure(verse);     // синхронизация
  notifyStructureChanged();
  if (!isApplying()) showToast(t('verses.pinned', { verse: verse.title }), 'success', 1800);

  // Перерисовываем только этот куплет — раньше перестраивались все карты со всеми SVG
  refreshPinned(verse);
}

// ---- Точечное обновление списка аккордов одного куплета ----
function refreshPinned(verse) {
  const card = versesWrapper.querySelector(`.verse[data-verse-id="${cssEsc(verse.id)}"]`);
  if (!card) { renderVerses(); return; }
  const container = card.querySelector('.pinned-container');
  if (!container) { renderVerses(); return; }
  fillPinned(container, verse);
}

function fillPinned(container, verse) {
  container.replaceChildren(...pinnedNodes(verse));
}

function pinnedNodes(verse) {
  if (verse.chords.length === 0) {
    const hint = document.createElement('span');
    hint.className = 'empty-state';
    hint.innerHTML = '<span class="empty-state-mark" aria-hidden="true">♪♪♪</span>' + escapeHtml(t('verses.pinnedHint'));
    return [hint];
  }
  return verse.chords.map((c, cIdx) => chordNode(verse, c, cIdx));
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function cssEsc(id) {
  return (window.CSS && CSS.escape) ? CSS.escape(String(id)) : String(id).replace(/["\\]/g, '\\$&');
}

// ---- Узел закреплённого аккорда ----
function chordNode(verse, c, cIdx) {
  const el = document.createElement('div');
  const isNew = !!c._new;
  c._new = false;             // анимация — только один раз после добавления
  el.className = 'pinned-chord' + (c.power ? ' power' : '') + (isNew ? ' pinned-chord--new' : '');
  el.dataset.verseId = verse.id;
  el.dataset.chordIndex = String(cIdx);
  el.title = t('verses.pinnedTitle');
  const shape = drawChordSVG(c.frets, c.startFret, 100);
  el.innerHTML = `<span>${escapeHtml(c.name)}</span>${shape}`;
  if (!shape) el.classList.add('no-shape');
  c._new = false;

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'pinned-chord-del';
  del.title = t('verses.pinnedDelTitle');
  del.setAttribute('aria-label', t('verses.pinnedDelTitle') + ': ' + c.name);
  del.textContent = '✕';
  del.addEventListener('click', (e) => {
    e.stopPropagation();
    removeChord(verse, Number(el.dataset.chordIndex));
  });
  el.appendChild(del);
  return el;
}

function removeChord(verse, chordIndex) {
  if (chordIndex < 0 || chordIndex >= verse.chords.length) return;
  verse.chords.splice(chordIndex, 1);
  syncVerseToStructure(verse);
  notifyStructureChanged();
  refreshPinned(verse);
}

// ---- Карточка куплета ----
function buildVerseCard(verse) {
  const verseEl = document.createElement('div');
  verseEl.className = 'verse';
  verseEl.dataset.verseId = verse.id;

  const header = document.createElement('div');
  header.className = 'verse-header';

  const handle = document.createElement('span');
  handle.className = 'verse-drag-handle';
  handle.textContent = '⠿';
  handle.title = t('verses.dragHandle');
  handle.setAttribute('role', 'button');
  handle.setAttribute('aria-label', t('verses.dragHandle'));
  handle.tabIndex = 0;
  header.appendChild(handle);

  const titleWrap = document.createElement('div');
  titleWrap.className = 'verse-title-wrap';

  const titleInput = document.createElement('input');
  titleInput.className = 'verse-title';
  titleInput.type = 'text';
  titleInput.value = verse.title;
  titleInput.placeholder = t('verses.titlePlaceholder');
  titleInput.title = t('verses.titleTitle');
  titleInput.setAttribute('aria-label', t('verses.titleEdit'));

  titleInput.addEventListener('input', () => {
    verse.title = titleInput.value;
    syncVerseToStructure(verse);
    // Точечно: полный rebuild структуры на каждое нажатие клавиши терял фокус
    window.dispatchEvent(new CustomEvent('structure:heading-changed', {
      detail: { verseId: verse.id, text: verse.title }
    }));
    notifySceneChanged();
  });

  titleInput.addEventListener('focus', () => setActiveVerse(verse.id));

  titleInput.addEventListener('keydown', (e) => {
    // Enter, который «забрала» модалка ввода (defaultPrevented), не должен ещё и blur-ить поле
    if (e.key === 'Enter' && !e.defaultPrevented) titleInput.blur();
  });
  titleWrap.appendChild(titleInput);

  const editHint = document.createElement('span');
  editHint.className = 'verse-title-edit-hint';
  editHint.textContent = '✎';
  editHint.title = t('verses.titleEdit');
  editHint.setAttribute('aria-hidden', 'true');
  editHint.addEventListener('click', (e) => {
    e.stopPropagation();
    titleInput.focus();
    titleInput.select();
  });
  titleWrap.appendChild(editHint);
  header.appendChild(titleWrap);

  const actions = document.createElement('div');
  actions.className = 'verse-actions';

  const selectBtn = document.createElement('button');
  selectBtn.type = 'button';
  selectBtn.className = 'btn btn-sm btn-blue verse-select-btn';
  selectBtn.setAttribute('aria-pressed', 'false');
  selectBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setActiveVerse(verse.id);
  });

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'btn btn-sm btn-orange';
  clearBtn.textContent = t('verses.clear');
  clearBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (verse.chords.length === 0) return;
    const ok = await askConfirm(t('verses.heading'), t('verses.clearConfirm') + ' «' + verse.title + '»');
    if (!ok) return;
    verse.chords = [];
    syncVerseToStructure(verse);
    notifyStructureChanged();
    refreshPinned(verse);
  });

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'btn btn-sm btn-red';
  delBtn.textContent = '✕';
  delBtn.title = t('verses.deleteTitle');
  delBtn.setAttribute('aria-label', t('verses.deleteTitle'));
  delBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const ok = await askConfirm(t('verses.deleteTitle'),
      '«' + verse.title + '» — ' + t('verses.deleteConfirm2'));
    if (ok) deleteVerse(verse.id);
  });

  actions.append(selectBtn, clearBtn, delBtn);
  header.appendChild(actions);
  verseEl.appendChild(header);

  const pinnedContainer = document.createElement('div');
  pinnedContainer.className = 'pinned-container';
  pinnedContainer.addEventListener('pointerdown', onChordPointerDown);
  verseEl.appendChild(pinnedContainer);

  verseEl.addEventListener('click', (e) => {
    if (e.target.closest('button, input, .pinned-chord')) return;
    setActiveVerse(verse.id);
  });

  fillPinned(pinnedContainer, verse);
  return verseEl;
}

function updateActiveUI() {
  const cards = versesWrapper.querySelectorAll('.verse');
  const selectLabel = t('verses.select');
  const activeLabel = t('verses.active');
  cards.forEach(el => {
    const isActive = el.dataset.verseId === state.activeVerseId;
    el.classList.toggle('is-active', isActive);
    const btn = el.querySelector('.verse-select-btn');
    if (btn) {
      btn.textContent = isActive ? activeLabel : selectLabel;
      btn.className = 'btn btn-sm verse-select-btn ' + (isActive ? 'btn-green' : 'btn-blue');
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    }
  });
}

// ---- Рендер всех куплетов ----
// newVerseId — опционально: куплет только что создан, проигрываем появление
export function renderVerses(newVerseId) {
  if (!versesWrapper) return;
  versesWrapper.innerHTML = '';

  if (state.verses.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state verses-empty';
    empty.innerHTML = '<span class="empty-state-mark" aria-hidden="true">♪♪♪</span>' + escapeHtml(t('verses.empty'));
    versesWrapper.appendChild(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  state.verses.forEach((verse) => {
    const el = buildVerseCard(verse);
    if (verse.id === newVerseId) el.classList.add('verse--new');
    frag.appendChild(el);
  });
  versesWrapper.appendChild(frag);
  updateActiveUI();
}

// ============ CHORD DRAG & REORDER ============
// Один обработчик на .pinned-container, координаты читам раз в кадр.
let dragState = null;

function onChordPointerDown(e) {
  if (e.button !== undefined && e.button !== 0) return;
  const el = e.target.closest('.pinned-chord');
  if (!el || e.target.closest('.pinned-chord-del')) return;

  const verseId = el.dataset.verseId;
  const chordIndex = Number(el.dataset.chordIndex);

  dragState = {
    el, verseId, chordIndex,
    startX: e.clientX, startY: e.clientY,
    dx: 0, dy: 0, dragging: false, pointerId: e.pointerId,
    targetEl: null, insertBefore: true,
    container: el.parentElement, items: null, raf: 0,
  };
  el.setPointerCapture(e.pointerId);
  el.addEventListener('pointermove', onChordPointerMove);
  el.addEventListener('pointerup', onChordPointerUp);
  el.addEventListener('pointercancel', onChordPointerUp);
}

function onChordPointerMove(e) {
  if (!dragState) return;
  const dx = e.clientX - dragState.startX;
  const dy = e.clientY - dragState.startY;
  if (!dragState.dragging) {
    if (Math.hypot(dx, dy) < 6) return;
    dragState.dragging = true;
    dragState.el.classList.add('dragging');
    // геометрия соседей считается один раз на начало перетаскивания
    dragState.items = Array.from(dragState.container.querySelectorAll('.pinned-chord'))
      .filter(el => el !== dragState.el)
      .map(el => {
        const r = el.getBoundingClientRect();
        return { el, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
      });
  }
  dragState.dx = dx;
  dragState.dy = dy;
  dragState.x = e.clientX;
  dragState.y = e.clientY;
  if (!dragState.raf) dragState.raf = requestAnimationFrame(applyChordDragFrame);
}

function applyChordDragFrame() {
  if (!dragState) return;
  dragState.raf = 0;
  dragState.el.style.transform = `translate(${dragState.dx}px, ${dragState.dy}px) scale(1.04)`;

  let closest = null, closestDist = Infinity, insertBefore = true;
  for (const it of dragState.items) {
    const d = Math.hypot(dragState.x - it.cx, dragState.y - it.cy);
    if (d < closestDist) { closestDist = d; closest = it; insertBefore = dragState.x < it.cx; }
  }
  const closestEl = closest ? closest.el : null;
  for (const it of dragState.items) it.el.classList.toggle('placeholder', it.el === closestEl);
  dragState.targetEl = closest ? closest.el : null;
  dragState.insertBefore = insertBefore;
}

function onChordPointerUp() {
  if (!dragState) return;
  const { el, dragging, pointerId, verseId, chordIndex, targetEl, insertBefore, raf } = dragState;
  if (raf) cancelAnimationFrame(raf);
  el.removeEventListener('pointermove', onChordPointerMove);
  el.removeEventListener('pointerup', onChordPointerUp);
  el.removeEventListener('pointercancel', onChordPointerUp);

  const verse = state.verses.find(v => v.id === verseId);
  Array.from(document.querySelectorAll('.pinned-chord.placeholder'))
    .forEach(n => n.classList.remove('placeholder'));

  if (dragging) {
    el.classList.remove('dragging');
    el.style.transform = '';
    if (verse && targetEl) {
      const targetIdx = Number(targetEl.dataset.chordIndex);
      let newIdx = insertBefore ? targetIdx : targetIdx + 1;
      const oldIdx = chordIndex;
      if (oldIdx < newIdx) newIdx -= 1;
      if (newIdx !== oldIdx && newIdx >= 0 && newIdx <= verse.chords.length) {
        const [moved] = verse.chords.splice(oldIdx, 1);
        verse.chords.splice(newIdx, 0, moved);
        syncVerseToStructure(verse);
        notifyStructureChanged();
      }
    }
    if (verse) refreshPinned(verse);
  } else if (verse) {
      // клик по плитке = удалить аккорд
    removeChord(verse, chordIndex);
  }

  try { el.releasePointerCapture(pointerId); } catch (err) { /* уже освобождён */ }
  dragState = null;
}

// Порядок куплетов меняет и порядок строк в структуре — нужен полный перерисов.
function reorderVersesDom(oldIdx, newIdx) {
  if (oldIdx === newIdx) return;
  const cards = Array.from(versesWrapper.children);
  const moved = cards[oldIdx];
  const ref = cards[newIdx];
  if (oldIdx < newIdx) versesWrapper.insertBefore(moved, ref ? ref.nextSibling : null);
  else versesWrapper.insertBefore(moved, ref || null);
}

// ============ REORDER VERSES ============
let verseDrag = null;

versesWrapper.addEventListener('pointerdown', (e) => {
  const handle = e.target.closest('.verse-drag-handle');
  if (!handle) return;
  if (e.button !== undefined && e.button !== 0) return;

  const verseEl = handle.closest('.verse');
  if (!verseEl) return;
  const verseId = verseEl.dataset.verseId;
  const idx = state.verses.findIndex(v => v.id === verseId);
  if (idx === -1) return;

  verseDrag = {
    verseEl, verseId, originalIndex: idx,
    startY: e.clientY, dy: 0, y: 0,
    dragging: false, pointerId: e.pointerId,
    targetEl: null, insertBefore: true, items: null, raf: 0,
  };
  verseEl.classList.add('dragging-verse');
  verseEl.setPointerCapture(e.pointerId);

  const onMove = (ev) => {
    if (!verseDrag) return;
    const dy = ev.clientY - verseDrag.startY;
    if (!verseDrag.dragging) {
      if (Math.abs(dy) < 8) return;
      verseDrag.dragging = true;
      verseDrag.items = Array.from(versesWrapper.querySelectorAll('.verse'))
        .filter(v => v !== verseEl)
        .map(v => ({ el: v, cy: v.getBoundingClientRect().top + v.getBoundingClientRect().height / 2 }))
        .map(it => ({ el: it.el, cy: it.cy }));
    }
    verseDrag.dy = dy;
    verseDrag.y = ev.clientY;
    if (!verseDrag.raf) verseDrag.raf = requestAnimationFrame(applyVerseDragFrame);
  };

  const onUp = () => {
    const { raf, dragging, targetEl, insertBefore, originalIndex, pointerId } = verseDrag || {};
    if (raf) cancelAnimationFrame(raf);
    verseEl.removeEventListener('pointermove', onMove);
    verseEl.removeEventListener('pointerup', onUp);
    verseEl.removeEventListener('pointercancel', onUp);
    verseEl.classList.remove('dragging-verse');
    verseEl.style.transform = '';
    Array.from(versesWrapper.querySelectorAll('.verse')).forEach(v => {
      v.style.outline = '';
      v.classList.remove('drop-before', 'drop-after');
    });

    if (verseDrag && dragging && targetEl) {
      const targetId = targetEl.dataset.verseId;
      const targetIdx = state.verses.findIndex(v => v.id === targetId);
      let newIdx = insertBefore ? targetIdx : targetIdx + 1;
      if (originalIndex < newIdx) newIdx -= 1;
      newIdx = Math.max(0, Math.min(state.verses.length - 1, newIdx));
      if (newIdx !== originalIndex) {
        const [moved] = state.verses.splice(originalIndex, 1);
        state.verses.splice(newIdx, 0, moved);
        reorderVersesDom(originalIndex, newIdx);
        notifyStructureChanged();
      }
    }
    try { verseEl.releasePointerCapture(pointerId); } catch (err) { /* ignore */ }
    verseDrag = null;
  };

  verseEl.addEventListener('pointermove', onMove);
  verseEl.addEventListener('pointerup', onUp);
  verseEl.addEventListener('pointercancel', onUp);
});

function applyVerseDragFrame() {
  if (!verseDrag) return;
  verseDrag.raf = 0;
  verseDrag.verseEl.style.transform = `translateY(${verseDrag.dy}px) scale(0.99)`;

  let closest = null, closestDist = Infinity, insertBefore = true;
  for (const it of verseDrag.items) {
    const d = Math.abs(verseDrag.y - it.cy);
    if (d < closestDist) { closestDist = d; closest = it; insertBefore = verseDrag.y < it.cy; }
  }
  for (const it of verseDrag.items) it.el.classList.remove('drop-before', 'drop-after');
  if (closest) {
    closest.el.classList.add(insertBefore ? 'drop-before' : 'drop-after');
    verseDrag.targetEl = closest.el;
    verseDrag.insertBefore = insertBefore;
  } else {
    verseDrag.targetEl = null;
  }
}

addVerseBtn.addEventListener('click', () => { addVerse(); });

// Смена языка — пересобираем подписи
window.addEventListener('langchange', () => {
  renderVerses();
});

// structure.js отредактировал heading — обновить поле ввода куплета
window.addEventListener('verse:title-changed', (e) => {
  const { verseId, title } = e.detail || {};
  if (!verseId) return;
  const verse = state.verses.find(v => v.id === verseId);
  if (verse) verse.title = title;
  const input = versesWrapper.querySelector(
    `.verse[data-verse-id="${cssEsc(verseId)}"] .verse-title`
  );
  if (input && document.activeElement !== input) input.value = title;
});

// structure.js просит удалить куплет
window.addEventListener('verse:delete-request', (e) => {
  const { verseId } = e.detail || {};
  if (verseId) deleteVerse(verseId);
});
