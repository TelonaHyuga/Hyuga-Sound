// renderer/theme-menu.js
// Кнопка «Темы» в шапке: выпадающее меню со списком тем (пресеты + свои),
// редактор темы (цвета, скругления, corner-shape, прозрачность) и
// экспорт/импорт в файл .theme.
//
// Редактор правит живой документ: applyTheme(draft, {persist:false}) —
// изменения видны сразу, «Отмена» возвращает прежнюю тему, «Сохранить» —
// записывает тему в localStorage и делает активной.

import { t, getLang } from './i18n.js';
import { showToast } from './toast.js';
import { askConfirm } from './input-modal.js';
import { initBlurGuard } from './blur-guard.js';
import {
  TOKENS, GROUPS, GROUP_ORDER, SHAPES, BLUR_PX, BUILTINS,
  getCurrentTheme, allThemes, customThemes, findTheme, setThemeById,
  saveTheme, deleteTheme, sanitizeTheme, themeToFile, themeFromFile,
  applyTheme, supportsCornerShape,
} from './theme.js';

const btn = document.getElementById('themeBtn');
const menu = document.getElementById('themeMenu');
const overlay = document.getElementById('themeOverlay');
const fileInput = document.getElementById('themeFileInput');

if (!btn || !menu || !overlay || !fileInput) {
  console.warn('theme-menu: разметка не найдена (#themeBtn/#themeMenu/#themeOverlay/#themeFileInput)');
}

let draft = null;          // тема, которую правит редактор
let backup = null;         // чем была активная тема до предпросмотра
let editingId = null;      // id редактируемой своей темы (null = новая)


const clone = (th) => JSON.parse(JSON.stringify(th));

// ============ МЕНЮ ============

function swatchStrip(theme) {
  const ids = ['accent', 'teal', 'ember', 'mint', 'iris'];
  return `<span class="theme-swatches" aria-hidden="true">${
    ids.map(id => `<i style="background:${theme.colors[id]}"></i>`).join('')}</span>`;
}

function renderMenu() {
  if (!menu) return;
  const active = getCurrentTheme();
  const custom = customThemes();
  const items = [...BUILTINS, ...custom];

  const rows = items.map((th) => {
    const isOn = th.id === active.id;
    const tag = th.builtin ? t('theme.builtin') : t('theme.mine');
    return `<button class="theme-item${isOn ? ' active' : ''}" data-theme-id="${th.id}" type="button">
      <span class="theme-check">${isOn ? '✓' : ''}</span>
      ${swatchStrip(th)}
      <span class="theme-item-name">${escapeHtml(th.name)}</span>
      <span class="theme-item-tag">${tag}</span>
    </button>`;
  }).join('');

  menu.innerHTML = `
    <div class="theme-menu-head"><span>${t('theme.title')}</span><span>${escapeHtml(active.name)}</span></div>
    <div class="theme-list">${rows || `<div class="theme-menu-empty">${t('theme.none')}</div>`}</div>
    <div class="theme-menu-actions">
      <button class="btn btn-sm btn-blue" data-act="create" type="button"><span class="ico">+</span> ${t('theme.create')}</button>
      <button class="btn btn-sm btn-gray" data-act="edit" type="button"><span class="ico">✎</span> ${t('theme.edit')}</button>
    </div>
    <div class="theme-menu-actions">
      <button class="btn btn-sm btn-purple" data-act="import" type="button"><span class="ico ico-flip">⤓</span> ${t('theme.import')}</button>
      <button class="btn btn-sm btn-orange" data-act="export" type="button"><span class="ico">⤓</span> ${t('theme.export')}</button>
    </div>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function openMenu() {
  renderMenu();
  menu.classList.add('show');
  btn.classList.add('active');
  btn.setAttribute('aria-expanded', 'true');
}
function closeMenu() {
  menu.classList.remove('show');
  btn.classList.remove('active');
  btn.setAttribute('aria-expanded', 'false');
}

btn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (menu.classList.contains('show')) closeMenu(); else openMenu();
});
document.addEventListener('click', (e) => {
  if (!menu.classList.contains('show')) return;
  if (!menu.contains(e.target) && !btn.contains(e.target)) closeMenu();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (overlay.classList.contains('show')) cancelEditor();
  else if (menu.classList.contains('show')) closeMenu();
});

menu.addEventListener('click', (e) => {
  const item = e.target.closest('[data-theme-id]');
  if (item) {
    setThemeById(item.dataset.themeId);
    closeMenu();
    renderMenu();
    return;
  }
  const act = e.target.closest('[data-act]');
  if (!act) return;
  switch (act.dataset.act) {
    case 'create': closeMenu(); openEditor(null); break;
    case 'edit': closeMenu(); openEditor(getCurrentTheme()); break;
    case 'export': exportCurrent(); break;
    case 'import': fileInput.value = ''; fileInput.click(); break;
  }
});

// ============ ЭКСПОРТ / ИМПОРТ .theme ============

// Имя файла можно и с кириллицей — вырезаем только то, что запрещено ОС.
function slug(name) {
  return String(name || 'theme').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').trim().replace(/\s+/g, '-') || 'theme';
}

function downloadTheme(theme) {
  const text = themeToFile(theme);
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = slug(theme.name) + '.theme';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  showToast(t('theme.exported') + ' ' + a.download, 'success');
}

function exportCurrent() {
  try { downloadTheme(draft || getCurrentTheme()); }
  catch (err) { showToast(t('theme.exportError') + ' ' + err.message, 'error'); }
}

fileInput.addEventListener('change', async () => {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  try {
    const text = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error || new Error('read error'));
      r.readAsText(file);
    });
    const theme = themeFromFile(text);
    const saved = saveTheme(theme);
    setThemeById(saved.id) || applyTheme(saved);
    showToast(t('theme.imported') + ' «' + saved.name + '»', 'success');
  } catch (err) {
    console.error('Theme import error:', err);
    showToast(t('theme.importError') + ' ' + err.message, 'error');
  } finally {
    fileInput.value = '';
  }
});

// ============ РЕДАКТОР ТЕМЫ ============

function nextThemeName() {
  const used = new Set(customThemes().map(x => x.name));
  let n = 1;
  let name;
  do { name = t('theme.defaultName', { n }); n++; } while (used.has(name) && n < 50);
  return name;
}

function openEditor(baseTheme) {
  backup = getCurrentTheme();
  const own = baseTheme && !baseTheme.builtin && customThemes().some(x => x.id === baseTheme.id);
  editingId = own ? baseTheme.id : null;
  draft = sanitizeTheme({ ...clone(baseTheme || getCurrentTheme()), builtin: false });
  if (!own) {
    draft.id = '';
    draft.name = nextThemeName();
  }
  overlay.classList.add('show');
  renderEditor();
  preview();
}

function closeEditor() {
  overlay.classList.remove('show');
  draft = null;
  editingId = null;
}

function cancelEditor() {
  if (!overlay.classList.contains('show')) return;
  if (draft && backup) applyTheme(backup, { persist: false });
  closeEditor();
}

/** Что реально нарисует CSS: ступень и потолок стража кадра. */
function blurReadout(level) {
  const want = BLUR_PX[level] || 0;
  const cap = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--blur-cap'), 10);
  const eff = Number.isFinite(cap) ? Math.min(want, cap) : want;
  return eff === want ? `${want}px` : `${want}→${eff}px`;
}

/** предпросмотр без записи в хранилище */
function preview() {
  if (!draft) return;
  applyTheme(sanitizeTheme({ ...draft, id: 'preview' }), { persist: false });
}

function renderEditor() {
  const th = draft;
  const ru = getLang() === 'ru';
  const label = (tok) => (ru ? tok.ru : tok.en);

  const shapeBtns = SHAPES.map(shape => `
    <button type="button" data-shape="${shape}" class="${th.cornerShape === shape ? 'active' : ''}">${t('theme.shape.' + shape)}</button>`).join('');

  const groups = GROUP_ORDER.map(g => {
    const toks = TOKENS.filter(x => x.g === g);
    if (!toks.length) return '';
    const rows = toks.map(tok => `
      <label class="theme-color" data-token="${tok.id}">
        <input type="color" class="theme-swatch" value="${th.colors[tok.id]}" data-role="color">
        <span class="theme-color-label">${label(tok)}</span>
        <input type="text" class="theme-color-hex" value="${th.colors[tok.id].toUpperCase()}"
               spellcheck="false" maxlength="7" data-role="hex" aria-label="${label(tok)}">
      </label>`).join('');
    return `<div class="theme-group" data-group="${g}">
      <div class="theme-group-title">${ru ? GROUPS[g][0] : GROUPS[g][1]}</div>
      <div class="theme-colors">${rows}</div>
    </div>`;
  }).join('');

  overlay.querySelector('.theme-modal').innerHTML = `
    <div class="theme-modal-head">
      <h3>${th.id ? t('theme.editTitle') : t('theme.createTitle')}</h3>
      <input type="text" class="theme-input theme-name-input" id="themeName" value="${escapeHtml(th.name)}"
             maxlength="40" placeholder="${t('theme.namePlaceholder')}" aria-label="${t('theme.nameLabel')}">
      <button class="about-close" id="themeClose" data-i18n-title="theme.close" aria-label="${t('theme.close')}">✕</button>
    </div>
    <div class="theme-modal-body">
      <div class="theme-preview">
        <div class="theme-preview-card">
          <div class="theme-preview-title">${t('theme.sampleVerse')}</div>
          <div class="theme-preview-chips"><span>Am</span><span>F</span><span>C</span><span>G</span></div>
          <div class="theme-preview-line">▾ ▾ ▴ ▾ ▴ ▾</div>
          <div class="theme-preview-btns">
            <button class="btn btn-sm btn-red" type="button">●</button>
            <button class="btn btn-sm btn-green" type="button">▶</button>
            <button class="btn btn-sm btn-blue" type="button">⤓</button>
            <button class="btn btn-sm btn-purple" type="button">♬</button>
            <button class="btn btn-sm btn-orange" type="button">♩</button>
          </div>
        </div>
        <div class="theme-preview-card">
          <div class="theme-preview-title">A · 5 · 0</div>
          <div class="theme-preview-line">${t('theme.previewNote')}</div>
        </div>
      </div>
      <div class="theme-fields">
        <div class="theme-group">
          <div class="theme-group-title">${t('theme.groupShape')}</div>
          <div class="theme-row">
            <span class="theme-row-label">${t('theme.cornerShape')}</span>
            <div class="theme-seg" id="themeShapes">${shapeBtns}</div>
          </div>
          ${supportsCornerShape() ? '' : `<div class="theme-hint">${t('theme.shapeFallback')}</div>`}
          <div class="theme-row">
            <span class="theme-row-label">${t('theme.radiusLg')}</span>
            <input type="range" class="theme-slider" data-radius="lg" min="0" max="32" value="${th.radius.lg}">
            <b class="theme-slider-value" data-out="lg">${th.radius.lg}</b>
          </div>
          <div class="theme-row">
            <span class="theme-row-label">${t('theme.radiusMd')}</span>
            <input type="range" class="theme-slider" data-radius="md" min="0" max="28" value="${th.radius.md}">
            <b class="theme-slider-value" data-out="md">${th.radius.md}</b>
          </div>
          <div class="theme-row">
            <span class="theme-row-label">${t('theme.radiusSm')}</span>
            <input type="range" class="theme-slider" data-radius="sm" min="0" max="20" value="${th.radius.sm}">
            <b class="theme-slider-value" data-out="sm">${th.radius.sm}</b>
          </div>
        </div>

        <div class="theme-group">
          <div class="theme-group-title">${t('theme.groupGlass')}</div>
          <div class="theme-row">
            <label class="theme-check-label">
              <input type="checkbox" id="themeTransparent" ${th.transparent ? 'checked' : ''}>
              <span>${t('theme.transparent')}</span>
            </label>
            <span class="theme-row-label" style="min-width:auto">${t('theme.alpha')}</span>
            <input type="range" class="theme-slider" id="themeAlpha" min="40" max="100" value="${th.alpha}" ${th.transparent ? '' : 'disabled'}>
            <b class="theme-slider-value" id="themeAlphaOut">${th.alpha}%</b>
          </div>
          <div class="theme-row">
            <span class="theme-row-label">${t('theme.blur')}</span>
            <div class="theme-seg theme-seg-blur" id="themeBlur">
              ${BLUR_PX.map((px, i) => `<button type="button" data-blur="${i}" class="${th.blur === i ? 'active' : ''}"
                       title="${px === 0 ? t('theme.blurOff') : px + 'px'}">${px === 0 ? '0' : px}</button>`).join('')}
            </div>
            <b class="theme-slider-value" id="themeBlurOut">${blurReadout(th.blur)}</b>
          </div>
          <div class="theme-row">
            <span class="theme-hint">${t('theme.glassHint')}</span>
          </div>
          <div class="theme-row">
            <span class="theme-hint">${t('theme.guardHint')}</span>
          </div>

        </div>

        <div class="theme-group">
          <div class="theme-group-title">${t('theme.groupColors')}</div>
          <input type="search" class="theme-input" id="themeFilter" placeholder="${t('theme.search')}" aria-label="${t('theme.search')}">
          <div id="themeGroups" class="theme-groups">${groups}</div>
          <div class="theme-row">
            <button class="btn btn-sm btn-gray" type="button" id="themePalette">${t('theme.resetColors')}</button>
          </div>
        </div>
      </div>
    </div>
    <div class="theme-modal-foot">
      ${th.id ? `<button class="btn btn-sm theme-danger" type="button" id="themeDelete">${t('theme.delete')}</button>` : ''}
      <button class="btn btn-sm btn-purple" type="button" id="themeExport">${t('theme.export')}</button>
      <button class="btn btn-sm btn-blue" type="button" id="themeImport">${t('theme.import')}</button>
      <span class="spacer"></span>
      <span class="theme-hint">${t('theme.hint')}</span>
      <button class="btn btn-sm btn-gray" type="button" id="themeCancel">${t('common.cancel')}</button>
      <button class="btn btn-sm btn-green" type="button" id="themeSave">${t('theme.saveApply')}</button>
    </div>`;

  wireEditor();
}

function wireEditor() {
  const q = (sel) => overlay.querySelector(sel);

  q('#themeClose').addEventListener('click', cancelEditor);
  q('#themeCancel').addEventListener('click', cancelEditor);
  q('#themeSave').addEventListener('click', commit);
  q('#themeExport').addEventListener('click', exportCurrent);
  q('#themeImport').addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
  const del = q('#themeDelete');
  if (del) del.addEventListener('click', removeTheme);


  q('#themeName').addEventListener('input', (e) => { draft.name = e.target.value; });

  q('#themeShapes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-shape]');
    if (!b) return;
    draft.cornerShape = b.dataset.shape;
    overlay.querySelectorAll('#themeShapes button').forEach(x => x.classList.toggle('active', x === b));
    // выбор сделан осознанно: страж кадра не спорит с пользователем
    window.dispatchEvent(new CustomEvent('theme:blur-user'));
    preview();
  });

  overlay.querySelectorAll('[data-radius]').forEach(inp => {
    inp.addEventListener('input', () => {
      const key = inp.dataset.radius;
      draft.radius[key] = Number(inp.value);
      const out = overlay.querySelector(`[data-out="${key}"]`);
      if (out) out.textContent = inp.value;
      preview();
    });
  });

  const tr = q('#themeTransparent'), al = q('#themeAlpha'), ao = q('#themeAlphaOut');
  const seg = q('#themeBlur'), out = q('#themeBlurOut');
  // Ступени размытия доступны всегда: выбор непустой ступени сам включает прозрачность,
  // иначе «крутить blur, которого не видно» — ловушка.
  const syncGlassUI = () => { al.disabled = !tr.checked; };
  tr.addEventListener('change', () => {
    draft.transparent = tr.checked;
    if (!tr.checked && draft.blur === 0) draft.blur = 3;   // включили стекло — средняя ступень
    overlay.querySelectorAll('#themeBlur button').forEach(x => x.classList.toggle('active', +x.dataset.blur === draft.blur));
    out.textContent = blurReadout(draft.blur);
    syncGlassUI();
    preview();
  });
  seg.addEventListener('click', (e) => {
    const nb = e.target.closest('[data-blur]');
    if (!nb) return;
    draft.blur = Number(nb.dataset.blur);
    if (draft.blur > 0) draft.transparent = true;   // размытие без просвета не видно
    window.dispatchEvent(new CustomEvent('theme:blur-user'));  // размытие без просвета не видно
    tr.checked = draft.transparent;
    al.value = draft.alpha; ao.textContent = draft.alpha + '%';
    overlay.querySelectorAll('#themeBlur button').forEach(x => x.classList.toggle('active', x === nb));
    preview();                                 // сначала применим — потом читаем потолок
    out.textContent = blurReadout(draft.blur);
    syncGlassUI();
    preview();
  });
  al.addEventListener('input', () => {
    draft.alpha = Number(al.value);
    ao.textContent = al.value + '%';
    preview();
  });

  // цвета
  overlay.querySelectorAll('.theme-color').forEach(row => {
    const id = row.dataset.token;
    const pick = row.querySelector('[data-role=color]');
    const hex = row.querySelector('[data-role=hex]');
    pick.addEventListener('input', () => {
      draft.colors[id] = pick.value.toLowerCase();
      hex.value = pick.value.toUpperCase();
      preview();
    });
    hex.addEventListener('change', () => {
      const v = hex.value.trim();
      if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) {
        const full = v.length === 4
          ? '#' + v.slice(1).split('').map(x => x + x).join('')
          : v;
        draft.colors[id] = full.toLowerCase();
        pick.value = draft.colors[id];
        hex.value = draft.colors[id].toUpperCase();
        preview();
      } else {
        hex.value = draft.colors[id].toUpperCase();
        showToast(t('theme.badColor'), 'error');
      }
    });
  });

  q('#themeFilter').addEventListener('input', (e) => {
    const s = e.target.value.trim().toLowerCase();
    overlay.querySelectorAll('.theme-group[data-group]').forEach(g => {
      let any = false;
      g.querySelectorAll('.theme-color').forEach(row => {
        const id = row.dataset.token;
        const tok = TOKENS.find(x => x.id === id);
        const hay = (id + ' ' + tok.ru + ' ' + tok.en + ' ' + draft.colors[id]).toLowerCase();
        const on = !s || hay.includes(s);
        row.hidden = !on;
        any = any || on;
      });
      g.hidden = !any;
    });
  });

  q('#themePalette').addEventListener('click', async () => {
    if (!await askConfirm(t('theme.resetColors'), t('theme.resetConfirm'))) return;
    draft.colors = sanitizeTheme(BUILTINS[0]).colors;
    refreshColorFields();
    preview();
  });
}

function refreshColorFields() {
  overlay.querySelectorAll('.theme-color').forEach(row => {
    const id = row.dataset.token;
    const v = draft.colors[id];
    const pick = row.querySelector('[data-role=color]');
    const hex = row.querySelector('[data-role=hex]');
    if (pick) pick.value = v;
    if (hex) hex.value = v.toUpperCase();
  });
}

function commit() {
  draft.name = (draft.name || '').trim() || nextThemeName();
  const saved = saveTheme({ ...draft, id: editingId || draft.id });
  editingId = saved.id;
  applyTheme(saved);
  closeEditor();
  showToast(t('theme.saved') + ' «' + saved.name + '»', 'success');
}

async function removeTheme() {
  if (!editingId) return;
  const ok = await askConfirm(t('theme.delete'), t('theme.deleteConfirm', { name: draft.name }));
  if (!ok) return;
  deleteTheme(editingId);
  const back = backup && findTheme(backup.id) ? backup : BUILTINS[0];
  applyTheme(back);
  closeEditor();
  showToast(t('theme.deleted'), 'success');
}

// оверлей по клику вне карточки — как в остальных модалках
overlay.addEventListener('click', (e) => { if (e.target === overlay) cancelEditor(); });

// при смене языка перерисовываем открытый редактор/меню
window.addEventListener('langchange', () => {
  if (overlay.classList.contains('show') && draft) {
    const keep = { ...draft };
    renderEditor();
    Object.assign(draft, keep);
    overlay.querySelector('#themeName').value = keep.name;
    preview();
  }
  if (menu.classList.contains('show')) renderMenu();
});


// Для отладки из консоли и внешних вызовов (как window.__hyugaImportScene в scene.js).
window.__hyugaTheme = {
  getCurrentTheme, allThemes, themeToFile, themeFromFile,
  setThemeById, applyTheme, openEditor, TOKENS,
};

initBlurGuard();
