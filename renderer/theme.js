// renderer/theme.js
// Движок тем: палитра токенов, пресеты, пользовательские темы, автосохранение
// выбора и экспорт/импорт в файл .theme.
//
// Связь со стилями: в styles.css не осталось литералов цветов — только
// var(--t-<токен>) и color-mix(in srgb, var(--t-<токен>) N%, transparent).
// applyTheme() пишет значения в inline-стили <html>, поэтому тема применяется
// без перезагрузки и без мигания. Скругления — --r-lg/--r-md/--r-sm,
// форма угла — --corner-shape + data-corner-shape, прозрачность —
// data-transparency + --glass/--glass-soft.
//
// Встроенный пресет «Relic» = ровно та палитра, что была в CSS до тем.

const c = (id, g, def, ru, en) => ({ id, g, def, ru, en });

export const TOKENS = [
  // Поверхности · Surfaces
  c('bg-deep', 'surface', '#0a0d12', 'Фон — глубина', 'Background deep'),
  c('bg-rise', 'surface', '#12161d', 'Фон — подъём', 'Background rise'),
  c('scrim', 'surface', '#05080d', 'Затемнение под окнами', 'Overlay scrim'),
  c('shade', 'surface', '#000000', 'Тени', 'Shadows'),
  c('haze', 'surface', '#ffffff', 'Блик и тонкие границы', 'Highlight & hairlines'),
  c('panel-top', 'surface', '#191e27', 'Панели — верх градиента', 'Panel gradient top'),
  c('panel-bot', 'surface', '#141920', 'Панели — низ градиента', 'Panel gradient bottom'),
  c('panel-flat', 'surface', '#171c25', 'Панель плоская / текст по акценту', 'Flat panel / text on accent'),
  c('sunken', 'surface', '#0f131a', 'Утопленные зоны', 'Sunken areas'),
  c('modal-top', 'surface', '#1b212c', 'Диалоги — верх', 'Dialog gradient top'),
  c('modal-bot', 'surface', '#13171f', 'Диалоги — низ', 'Dialog gradient bottom'),
  c('canvas-top', 'surface', '#141924', 'Осциллограмма — верх фона', 'Wave canvas top'),
  c('canvas-bot', 'surface', '#0e1218', 'Осциллограмма — низ фона', 'Wave canvas bottom'),
  c('gauge-top', 'surface', '#191f2b', 'Тюнер — верх шкалы', 'Tuner gauge top'),
  c('gauge-bot', 'surface', '#0c1016', 'Тюнер — низ шкалы', 'Tuner gauge bottom'),
  c('metal-hi', 'surface', '#3a4454', 'Металл оси стрелки', 'Needle pivot metal'),
  // Текст · Text
  c('text', 'text', '#eef2f7', 'Текст основной', 'Primary text'),
  c('text-strong', 'text', '#dfe6ef', 'Заголовки карточек', 'Card headings'),
  c('lyrics', 'text', '#c8d1de', 'Текст строки в структуре', 'Lyrics text'),
  c('heading', 'text', '#f4ecdd', 'Заголовки разделов', 'Section headings'),
  c('muted', 'text', '#8d97a8', 'Текст вторичный', 'Secondary text'),
  c('dim', 'text', '#6f7a8b', 'Текст приглушённый', 'Dim text'),
  // Акцент · Accent
  c('accent', 'accent', '#e8b45c', 'Акцент (латунь)', 'Accent (brass)'),
  c('accent-lite', 'accent', '#f0c476', 'Акцент — светлый текст', 'Accent — light text'),
  c('accent-text', 'accent', '#f6d7a3', 'Акцент — текст на панелях', 'Accent — text on panels'),
  c('accent-mid', 'accent', '#c8944a', 'Акцент — середина градиента', 'Accent — gradient mid'),
  c('accent-deep', 'accent', '#b8863b', 'Акцент — тёмный', 'Accent — deep'),
  c('amber', 'accent', '#f39c12', 'Янтарь (power-аккорды)', 'Amber (power chords)'),
  // Сигнальные цвета · Signal colors
  c('teal', 'signal', '#56cfc0', 'Тило — вверх / аккорды', 'Teal — up stroke / chords'),
  c('teal-lite', 'signal', '#c2ebe5', 'Тило — светлый текст', 'Teal — light text'),
  c('ember', 'signal', '#ff6b52', 'Уголь — запись / ошибки', 'Ember — record / errors'),
  c('ember-lite', 'signal', '#ffbcab', 'Уголь — светлый текст', 'Ember — light text'),
  c('ember-deep', 'signal', '#c0392b', 'Уголь — опасная кнопка', 'Ember — danger button'),
  c('mint', 'signal', '#45d67f', 'Мята — воспроизведение', 'Mint — playback'),
  c('mint-lite', 'signal', '#aeeed4', 'Мята — светлый текст', 'Mint — light text'),
  c('note-alt', 'signal', '#7ee0b8', 'Нота: альтерация (♯/♭)', 'Note accidental (sharp/flat)'),
  c('iris', 'signal', '#a08cff', 'Ирис — каподастр / power', 'Iris — capo / power'),
  c('iris-lite', 'signal', '#cfc4ff', 'Ирис — светлый текст', 'Iris — light text'),
  // Заголовки и волна · Headings & waveform
  c('title-1', 'wave', '#ffd166', 'Градиент заголовков — 1', 'Heading gradient — 1'),
  c('title-2', 'wave', '#f79b52', 'Градиент заголовков — 2', 'Heading gradient — 2'),
  c('title-3', 'wave', '#6ee7b7', 'Градиент заголовков — 3', 'Heading gradient — 3'),
  c('cyan', 'wave', '#7cc4ff', 'Линия волны', 'Wave line'),
  c('canvas-grid', 'wave', '#2a3a5e', 'Ось волны', 'Wave axis'),
  c('canvas-fill', 'wave', '#0e1428', 'Фон полотна волны', 'Wave frame fill'),
  // Аппликатуры · Chord diagrams
  c('fret', 'chord', '#6b7686', 'Лад на картинке аккорда', 'Fret lines'),
  c('string', 'chord', '#c3cbd8', 'Струны аккорда', 'Strings'),
  // Клавиши панелей · Panel keys
  c('btn-top', 'key', '#262d39', 'Кнопка нейтральная — верх', 'Neutral button top'),
  c('btn-bot', 'key', '#1a1f29', 'Кнопка нейтральная — низ', 'Neutral button bottom'),
  c('face-accent-top', 'key', '#33291b', 'Клавиша акцента — верх', 'Accent key top'),
  c('face-accent-bot', 'key', '#221b12', 'Клавиша акцента — низ', 'Accent key bottom'),
  c('face-ember-top', 'key', '#33201d', 'Клавиша записи — верх', 'Record key top'),
  c('face-ember-bot', 'key', '#221512', 'Клавиша записи — низ', 'Record key bottom'),
  c('face-mint-top', 'key', '#1b2f28', 'Клавиша play — верх', 'Play key top'),
  c('face-mint-bot', 'key', '#13211d', 'Клавиша play — низ', 'Play key bottom'),
  c('face-iris-top', 'key', '#262338', 'Клавиша аккордов — верх', 'Chords key top'),
  c('face-iris-bot', 'key', '#191728', 'Клавиша аккордов — низ', 'Chords key bottom'),
  c('face-deep-top', 'key', '#2c2419', 'Клавиша каподастра — верх', 'Capo key top'),
  c('face-deep-bot', 'key', '#1e1811', 'Клавиша каподастра — низ', 'Capo key bottom'),
];

export const GROUPS = {
  surface: ['Поверхности', 'Surfaces'],
  text: ['Текст', 'Text'],
  accent: ['Акцент', 'Accent'],
  signal: ['Сигнальные цвета', 'Signal colors'],
  wave: ['Заголовки и волна', 'Headings & waveform'],
  chord: ['Аппликатуры', 'Chord diagrams'],
  key: ['Клавиши панелей', 'Panel keys'],
};

export const GROUP_ORDER = ['surface', 'text', 'accent', 'signal', 'wave', 'chord', 'key'];

export const SHAPES = ['round', 'bevel', 'scoop', 'notch', 'square'];

// Ступени размытия: 0 — без стекла, дальше 2/4/7/11/16/24/34 px.
// Индекс массива и живёт в теме (theme.blur).
export const BLUR_PX = [0, 2, 4, 7, 11, 16, 24, 34];
export const RADII = { lg: 14, md: 10, sm: 8 };

const KEY_ACTIVE = 'hyuga.theme.active';
const KEY_CUSTOM = 'hyuga.theme.custom';
const FORMAT = 'hyuga.theme';
const FORMAT_VERSION = 1;

// ============ ПАЛИТРА ============

export function defaultColors() {
  const out = {};
  for (const t of TOKENS) out[t.id] = t.def;
  return out;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function normHex(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!HEX.test(s)) return null;
  if (s.length === 4) return '#' + s.slice(1).split('').map(x => x + x).join('');
  return s.toLowerCase();
}

// Любое значение цвета, которое принимает input[type=color]/текст-поле
function anyColor(v) {
  const hex = normHex(v);
  if (hex) return hex;
  if (typeof v !== 'string') return null;
  const m = v.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*[\d.]+\s*)?\)$/i);
  if (!m) return null;
  return '#' + [m[1], m[2], m[3]].map(n => Number(n).toString(16).padStart(2, '0')).join('');
}

function clampInt(v, min, max, def) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
}

// Приводит сырой объект темы к валидному виду: неизвестные токены отбрасываются,
// отсутствующие берут дефолт Relic — иначе сломанный файл оставил бы «дыры» в стилях.
export function sanitizeTheme(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const colors = defaultColors();
  if (src.colors && typeof src.colors === 'object') {
    for (const t of TOKENS) {
      const v = anyColor(src.colors[t.id]);
      if (v) colors[t.id] = v;
    }
  }
  const radius = src.radius && typeof src.radius === 'object' ? src.radius : {};
  const cornerShape = SHAPES.includes(src.cornerShape) ? src.cornerShape : 'round';
  const id = String(src.id || '').slice(0, 64) || 'theme-' + Date.now().toString(36);
  return {
    id,
    name: String(src.name || id).slice(0, 40) || 'Theme',
    builtin: !!src.builtin,
    colors,
    radius: {
      lg: clampInt(radius.lg, 0, 32, RADII.lg),
      md: clampInt(radius.md, 0, 28, RADII.md),
      sm: clampInt(radius.sm, 0, 20, RADII.sm),
    },
    cornerShape,
    transparent: !!src.transparent,
    // прежние темы/файлы с булевым glass => средняя ступень
    blur: clampInt(src.blur !== undefined ? src.blur : (src.glass ? 3 : 0), 0, BLUR_PX.length - 1, 0),
    alpha: clampInt(src.alpha, 40, 100, 82),
  };
}

// ============ ПРЕСЕТЫ ============

function preset(id, name, over) {
  const base = {
    id, name, builtin: true,
    colors: defaultColors(),
    radius: { ...RADII },
    cornerShape: 'round',
    transparent: false, blur: 0, alpha: 82,
  };
  return sanitizeTheme({ ...base, ...over });
}

export const BUILTINS = [
  preset('relic', 'Relic', {}),
  preset('nocturne', 'Nocturne', {
    colors: {
      'bg-deep': '#07070c', 'bg-rise': '#0d0d16', 'scrim': '#04040a',
      'panel-top': '#15161f', 'panel-bot': '#101018', 'panel-flat': '#131320',
      'sunken': '#0b0b12', 'modal-top': '#161826', 'modal-bot': '#101119',
      'iris': '#8f7cff', 'iris-lite': '#c6bcff', 'accent': '#cdd6ff',
      'accent-lite': '#e6ecff', 'accent-mid': '#94a2e0', 'accent-deep': '#6b79b8',
      'teal': '#7fd7ff', 'teal-lite': '#c2ecff', 'text': '#e8e9f5',
      'heading': '#f2eee6', 'muted': '#8b8ea6', 'dim': '#6d7089',
      'title-1': '#8f7cff', 'title-2': '#c6bcff', 'title-3': '#6fd3d1', 'cyan': '#6fb2ff',
      'canvas-fill': '#0a1026', 'canvas-grid': '#26305e', 'amber': '#ffd166',
      'btn-top': '#1d2033', 'btn-bot': '#151827',
      'face-accent-top': '#2a2c46', 'face-accent-bot': '#1b1d31',
      'face-iris-top': '#241f47', 'face-iris-bot': '#181433',
    },
    radius: { lg: 18, md: 12, sm: 9 },
  }),
  preset('sage', 'Sage', {
    colors: {
      'bg-deep': '#0b110e', 'bg-rise': '#111a15', 'scrim': '#040907',
      'panel-top': '#182319', 'panel-bot': '#131c14', 'panel-flat': '#16201a',
      'sunken': '#0e1610', 'modal-top': '#1a2a1e', 'modal-bot': '#121d15',
      'accent': '#9fd6a4', 'accent-lite': '#cdeed0', 'accent-mid': '#79b584',
      'accent-deep': '#5b9467', 'mint': '#7ee0b8', 'mint-lite': '#bdf2d9',
      'teal': '#67c9c1', 'teal-lite': '#bdeae6', 'ember': '#ef8a6d', 'ember-lite': '#ffcbba',
      'text': '#eaf4ec', 'text-strong': '#d8e8dc', 'heading': '#f2f7ea',
      'muted': '#8fa897', 'dim': '#6f8877', 'fret': '#688a72', 'string': '#c6dbc9',
      'title-1': '#cdeed0', 'title-2': '#9fd6a4', 'title-3': '#67c9c1', 'cyan': '#8fd0ff',
      'canvas-fill': '#0f1f18', 'canvas-grid': '#2c4a38', 'amber': '#f0c476',
      'btn-top': '#22322a', 'btn-bot': '#18251e',
      'face-accent-top': '#26402e', 'face-accent-bot': '#1a2c20',
      'face-iris-top': '#243b3c', 'face-iris-bot': '#182a2b',
    },
    radius: { lg: 10, md: 8, sm: 7 },
    cornerShape: 'bevel',
  }),
  preset('parchment', 'Parchment', {
    colors: {
      'bg-deep': '#efe7d8',
      'bg-rise': '#e6dcc9',
      'scrim': '#2b2418',
      'shade': '#3a2f1c',
      'haze': '#2a2114',
      'panel-top': '#f7f1e6',
      'panel-bot': '#ece3d3',
      'panel-flat': '#f3ecdf',
      'sunken': '#e3d9c6',
      'modal-top': '#faf5eb',
      'modal-bot': '#efe6d6',
      'canvas-top': '#f2ead9',
      'canvas-bot': '#e7dcc7',
      'gauge-top': '#f8f2e6',
      'gauge-bot': '#e8dec9',
      'metal-hi': '#c9bda6',
      'text': '#241f16',
      'text-strong': '#2c2519',
      'lyrics': '#c8d1de',
      'heading': '#3a2f1c',
      'muted': '#6b6152',
      'dim': '#8a8070',
      'accent': '#9a6b1f',
      'accent-lite': '#7a5518',
      'accent-text': '#5f4413',
      'accent-mid': '#a87b33',
      'accent-deep': '#7a5518',
      'amber': '#f39c12',
      'teal': '#1e7d72',
      'teal-lite': '#176058',
      'ember': '#b3412a',
      'ember-lite': '#8c3320',
      'ember-deep': '#7c2314',
      'mint': '#1f7a4a',
      'mint-lite': '#186039',
      'note-alt': '#0f5c50',
      'iris': '#5a44b0',
      'iris-lite': '#4a3a95',
      'title-1': '#9a6b1f',
      'title-2': '#b3412a',
      'title-3': '#1f7a4a',
      'cyan': '#2a6fa8',
      'canvas-grid': '#c4b79c',
      'canvas-fill': '#e8dfcc',
      'fret': '#b0a389',
      'string': '#6d6250',
      'btn-top': '#fbf6ec',
      'btn-bot': '#eee4d2',
      'face-accent-top': '#f2e2bd',
      'face-accent-bot': '#e6d2a8',
      'face-ember-top': '#f0d2c6',
      'face-ember-bot': '#e4bfae',
      'face-mint-top': '#cfe8d4',
      'face-mint-bot': '#b9dcc4',
      'face-iris-top': '#ddd8f2',
      'face-iris-bot': '#cbc4e8',
      'face-deep-top': '#eddfc0',
      'face-deep-bot': '#e0cfa9',
    },
    radius: { lg: 10, md: 8, sm: 7 },
    cornerShape: 'round',
  }),
  preset('amber-glass', 'Amber Glass', {
    colors: {
      'bg-deep': '#0b0a12', 'bg-rise': '#141223', 'accent': '#ffb454', 'accent-lite': '#ffd6a0',
      'accent-mid': '#d98b3c', 'accent-deep': '#b56a2a', 'iris': '#b39cff', 'iris-lite': '#ddd0ff',
      'ember': '#ff7a66', 'mint': '#5ee6a8', 'teal': '#5ad1d1', 'heading': '#fff3e0',
      'text': '#f3ecff', 'muted': '#9b93b8', 'dim': '#7b7396',
      'panel-top': '#211d38', 'panel-bot': '#191629', 'panel-flat': '#1d1933',
      'modal-top': '#241f3f', 'modal-bot': '#171430', 'sunken': '#131024',
      'title-1': '#ffd166', 'title-2': '#ff9f5a', 'title-3': '#5ee6a8', 'cyan': '#8fb8ff',
      'btn-top': '#2b2547', 'btn-bot': '#201b36',
      'face-accent-top': '#3a2a25', 'face-accent-bot': '#281d1d',
      'face-iris-top': '#2f2651', 'face-iris-bot': '#221c3c',
    },
    radius: { lg: 22, md: 16, sm: 12 },
    cornerShape: 'round',
    transparent: true, blur: 4, alpha: 74,
  }),
];

// ============ ХРАНИЛИЩЕ ============

function writePlain(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* приватный режим */ }
}

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* приватный режим */ }
}
function readRaw(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}

export function customThemes() {
  const list = read(KEY_CUSTOM, []);
  if (!Array.isArray(list)) return [];
  return list.map(t => sanitizeTheme(t)).filter(Boolean);
}

export function allThemes() {
  return [...BUILTINS, ...customThemes()];
}

export function findTheme(id) {
  return allThemes().find(t => t.id === id) || null;
}

function saveCustom(list) {
  write(KEY_CUSTOM, list);
}

// ============ СОСТОЯНИЕ ============

let current = BUILTINS[0];
let initialized = false;

export function getCurrentTheme() { return current; }

function supportsCornerShape() {
  try { return !!(window.CSS && CSS.supports && CSS.supports('corner-shape', 'bevel')); }
  catch (e) { return false; }
}

export function applyTheme(theme, { persist = true, announce = true } = {}) {
  current = sanitizeTheme(theme);
  const root = document.documentElement;
  for (const t of TOKENS) root.style.setProperty('--t-' + t.id, current.colors[t.id]);

  // На «square» нативного corner-shape мало: старым движкам обнуляем шкалу.
  const square = current.cornerShape === 'square' && !supportsCornerShape();
  root.style.setProperty('--r-lg', (square ? 0 : current.radius.lg) + 'px');
  root.style.setProperty('--r-md', (square ? 0 : current.radius.md) + 'px');
  root.style.setProperty('--r-sm', (square ? 0 : current.radius.sm) + 'px');

  root.style.setProperty('--corner-shape', current.cornerShape);
  root.dataset.cornerShape = current.cornerShape;
  root.dataset.transparency = current.transparent ? 'on' : 'off';
  const blurPx = BLUR_PX[current.blur] || 0;
  root.dataset.glass = (current.transparent && blurPx > 0) ? 'on' : 'off';
  root.style.setProperty('--blur-px', blurPx + 'px');
  // без прозрачности blur невиден — плотность считается только при включённой
  const g = current.transparent ? current.alpha : 100;
  root.style.setProperty('--glass', g + '%');
  root.style.setProperty('--glass-soft', Math.min(100, g + 14) + '%');
  // стекло в диалогах выключено (см. styles.css) — под них фон плотнее,
  // иначе текст страницы читается сквозь карточку
  root.style.setProperty('--glass-modal', Math.min(100, g + 16) + '%');

  // Скроллбар: ::-webkit-scrollbar-thumb не возьмётся из inline-стилей.
  root.style.setProperty('scrollbar-color', `color-mix(in srgb, ${current.colors.accent} 28%, transparent) transparent`);
  scrollbarStyle().textContent = buildScrollCss();

  if (persist) writePlain(KEY_ACTIVE, current.id);
  if (announce) {
    window.dispatchEvent(new CustomEvent('theme:changed', { detail: { theme: current } }));
  }
  return current;
}

function scrollbarStyle() {
  let el = document.getElementById('hyuga-theme-scroll');
  if (!el) {
    el = document.createElement('style');
    el.id = 'hyuga-theme-scroll';
    document.head.appendChild(el);
  }
  return el;
}

function buildScrollCss() {
  const a = current.colors.accent;
  return `::-webkit-scrollbar-thumb{background:color-mix(in srgb, ${a} 26%, transparent);}` +
         `::-webkit-scrollbar-thumb:hover{background:color-mix(in srgb, ${a} 44%, transparent);}`;
}

/** Вызывается один раз из app.js — до первого рендера сцены. */
function supportsColorMix() {
  try { return !!(window.CSS && CSS.supports && CSS.supports('color', 'color-mix(in srgb, #fff, #000)')); }
  catch (e) { return true; }
}

export function initTheme() {
  if (initialized) return current;
  initialized = true;
  if (!supportsColorMix()) {
    // Без этого styles.css не соберёт ни одного цвета — нужен Chromium 111+
    console.warn('Hyuga: движок не поддерживает color-mix() — темы будут выглядеть неправильно. Обновите Electron (Chromium ≥ 111).');
  }
  const savedId = readRaw(KEY_ACTIVE);
  const theme = (savedId && findTheme(savedId)) || BUILTINS[0];
  applyTheme(theme, { persist: false, announce: false });
  return current;
}

export function setThemeById(id) {
  const theme = findTheme(id);
  if (!theme) return null;
  return applyTheme(theme);
}

// ============ ПОЛЬЗОВАТЕЛЬСКИЕ ТЕМЫ ============

function uniqueName(name) {
  const taken = new Set(allThemes().map(t => t.name.toLowerCase()));
  let out = name, n = 2;
  while (taken.has(out.toLowerCase())) { out = name + ' ' + n++; }
  return out.slice(0, 40);
}

function uniqueId(name) {
  const base = String(name || 'theme').toLowerCase()
    .replace(/[^a-z0-9а-я_-]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'theme';
  let id = base, n = 2;
  while (findTheme(id)) id = base + '-' + n++;
  return id;
}

/**
 * сохранить (создать или обновить) пользовательскую тему
 * @returns {object} сохранённая тема
 */
export function saveTheme(theme) {
  const clean = sanitizeTheme({ ...theme, builtin: false });
  const list = customThemes();
  // тема может быть создана в редакторе (id ещё занят встроенной) — тогда заводим свой id
  if (!clean.id || !list.some(t => t.id === clean.id)) clean.id = uniqueId(clean.name);
  const i = list.findIndex(t => t.id === clean.id);
  if (i === -1) list.push(clean); else list[i] = clean;
  saveCustom(list);
  return clean;
}

export function deleteTheme(id) {
  const list = customThemes().filter(t => t.id !== id);
  saveCustom(list);
  if (current.id === id) applyTheme(BUILTINS[0]);
  return list;
}

export function isCustom(theme) { return theme && !theme.builtin; }

// ============ .theme ФАЙЛ ============

export function themeToFile(theme) {
  const t = sanitizeTheme(theme);
  return JSON.stringify({
    format: FORMAT,
    version: FORMAT_VERSION,
    name: t.name,
    theme: {
      id: t.id, name: t.name, colors: t.colors, radius: t.radius,
      cornerShape: t.cornerShape, transparent: t.transparent, blur: t.blur, alpha: t.alpha,
    },
  }, null, 2);
}

export function themeFromFile(text) {
  const data = JSON.parse(text);
  const raw = data && data.format === FORMAT ? data.theme : data;
  if (!raw || typeof raw !== 'object' || !raw.colors) throw new Error('bad theme file');
  const t = sanitizeTheme({ ...raw, builtin: false });
  t.id = uniqueId(raw.name || raw.id || 'imported');
  t.name = uniqueName(t.name);
  return t;
}

export { supportsCornerShape };

/** Снимок палитры для canvas-кода (tuner.js, audio.js). */
export function palette() { return { ...current.colors }; }

// Тема применяется сразу при загрузке модуля — до первого рисования сцены.
if (typeof document !== 'undefined') initTheme();
