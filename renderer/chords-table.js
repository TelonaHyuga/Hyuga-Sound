import { CHORDS, ROOT_ORDER } from './chords-data.js';
import { drawChordSVG } from './chord-svg.js';
import { pinChordToActiveVerse } from './verses.js';
import { t } from './i18n.js';
import { state } from './state.js';
import { showToast } from './toast.js';

const overlay = document.getElementById('chordsTableOverlay');
const closeBtn = document.getElementById('chordsTableClose');
const body = document.getElementById('chordsTableBody');
const searchInput = document.getElementById('chordsTableSearch');
const countEl = document.getElementById('chordsTableCount');

const openBtns = [document.getElementById('chordsTableBtn2')];

// Таблица строится ОДИН раз; поиск только скрывает клетки.
// Раньше на каждое нажатие клавиши пересобиралось ~100 SVG — отсюда и лаг ввода.
let built = false;
const cells = [];   // { name, lower, el, col }

function build() {
  if (built) return;
  const frag = document.createDocumentFragment();

  ROOT_ORDER.forEach(root => {
    const list = CHORDS.filter(c => c.root === root);
    if (list.length === 0) return;

    const col = document.createElement('div');
    col.className = 'chords-table-col';

    const header = document.createElement('div');
    header.className = 'chords-table-col-header';
    header.textContent = root;
    col.appendChild(header);

    list.forEach(c => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'chord-cell' + (c.power ? ' power' : '');
      cell.innerHTML = `<span>${c.name}</span>${drawChordSVG(c.frets, c.startFret, 110)}`;
      cell.title = t('chordsTable.clickToPin');
      cell.addEventListener('click', () => pin(c, cell));
      col.appendChild(cell);
      cells.push({ name: c.name, lower: c.name.toLowerCase(), el: cell, col });
    });

    frag.appendChild(col);
  });

  body.appendChild(frag);
  built = true;
}

function pin(c, cell) {
  pinChordToActiveVerse(c);
  // всплеск на плитке — видно, куда именно лёг аккорд; модалку не закрываем,
  // потому что аккорды обычно добавляют по несколько штук подряд
  cell.classList.remove('pop-in');
  void cell.offsetWidth;
  cell.classList.add('pop-in');
}

let visible = -1;
let lastFilter = null;

function applyFilter(rawFilter, force = false) {
  const f = rawFilter.trim().toLowerCase();
  // повторный вызов с тем же запросом ничего не меняет — не трогаем 90 узлов
  if (!force && f === lastFilter) return;
  lastFilter = f;
  visible = 0;
  const perCol = new Map();
  for (const cell of cells) {
    const on = !f || cell.lower.includes(f);
    cell.el.classList.toggle('is-hidden', !on);
    if (on) {
      visible++;
      perCol.set(cell.col, (perCol.get(cell.col) || 0) + 1);
    }
  }
  // колонки без совпадений — приглушаем
  const cols = new Set(cells.map(c => c.col));
  cols.forEach(col => col.classList.toggle('dim', f && !perCol.has(col)));
  if (countEl) countEl.textContent = t('chordsTable.found', { n: visible });

  syncEmptyState();
}

function syncEmptyState() {
  const empty = body.querySelector('.chords-table-empty');
  if (visible === 0 && !empty) {
    const div = document.createElement('div');
    div.className = 'chords-table-empty';
    div.textContent = t('chordsTable.empty');
    body.appendChild(div);
  } else if (visible > 0 && empty) {
    empty.remove();
  }
}

function openModal() {
  overlay.classList.add('show');
  const fresh = !built;
  build();
  // при первом открытии всё и так видно — лишняя раскладка не нужна
  applyFilter(searchInput.value || '', !fresh);
  if (fresh) { lastFilter = (searchInput.value || '').trim().toLowerCase(); syncEmptyState(); }
  searchInput.focus({ preventScroll: true });
}

function closeModal() {
  overlay.classList.remove('show');
}

openBtns.forEach(b => { if (b) b.addEventListener('click', openModal); });
if (closeBtn) closeBtn.addEventListener('click', closeModal);
if (overlay) overlay.addEventListener('click', (e) => {
  if (e.target === overlay) closeModal();
});

if (searchInput) {
  // 120 мс достаточно, чтобы набор текста не вызывал перекладку сетки на каждую букву
  let timer = 0;
  searchInput.addEventListener('input', () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = 0; applyFilter(searchInput.value); }, 120);
  });
}

document.addEventListener('keydown', (e) => {
  if (!overlay.classList.contains('show')) return;
  if (e.key === 'Escape') closeModal();
});

window.addEventListener('langchange', () => {
  cells.forEach(c => { c.el.title = t('chordsTable.clickToPin'); });
  applyFilter(searchInput.value || '', true);
});
