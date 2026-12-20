import { state, generateVerseId } from './state.js';
import { CHORDS } from './chords-data.js';
import { renderVerses, addVerse } from './verses.js';
import { battleState, initBattle, renderArrows } from './battle.js';
import { showToast } from './toast.js';
import { t } from './i18n.js';
import { renderStructure } from './structure.js';
import { askConfirm } from './input-modal.js';
import { flushSave } from './persistence.js';

const HSND_MAGIC = 'HSND';
const HSND_VERSION = 3;

const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const clearSceneBtn = document.getElementById('clearSceneBtn');
const fileInput = document.getElementById('fileInput');

const BATTLE_MAX = 24;
const BATTLE_SEP_MAX = 24;
function defaultArrow() { return { type: 'arrow', up: false, finger: null }; }

// Во время импорта/восстановления не рассылаем «изменение сцены» —
// иначе каждое применяемое действие будет триггерить автосейв и тосты.
let applying = false;

export function isApplying() { return applying; }

// Любое изменение сцены (аккорды, бой, каподастр, структура) — сюда
export function notifySceneChanged() {
  if (applying) return;
  window.dispatchEvent(new CustomEvent('scene:changed'));
}

// ============ РАЗБОР АККОРДА ============
// ИИ (и старые файлы) присылают chords по-разному: объектами {name,frets,…} или
// просто строками ["Am","C","G"]. Строки раньше молча отбрасывались — куплет
// получался пустым. Теперь имя резолвится по библиотеке аппlicatur.
const CHORD_INDEX = new Map();
for (const c of CHORDS) {
  CHORD_INDEX.set(c.name.toLowerCase(), c);
}
const FLAT_TO_SHARP = { bb: 'a#', eb: 'd#', ab: 'g#', db: 'c#', gb: 'f#', cb: 'b', fb: 'e' };

function canonicalKey(raw) {
  let n = String(raw).trim().replace(/\s+/g, '');
  // «H» — немецкая традиция для си-бемоля?? нет: H = B (англ.)
  n = n.replace(/^H(?=[b#]?)/i, 'B');
  n = n.replace(/♯/g, '#').replace(/♭/g, 'b').replace(/Δ/g, 'maj7').replace(/°/g, 'dim').replace(/\+/g, 'aug');
  const m = n.match(/^([a-gA-G])([b#♭♯]?)(.*)$/);
  if (!m) return n.toLowerCase();
  let root = m[1].toUpperCase() + (m[2] === 'b' || m[2] === '#' ? m[2] : '');
  if (m[2] === 'b') root = FLAT_TO_SHARP[root.toLowerCase()] || root;
  if (root.toUpperCase() === 'H') root = 'B';
  let q = m[3];
  q = q.replace(/^(min|m)(?=i$)/i, 'm')
       .replace(/^maj$/i, 'maj')
       .replace(/^M$/, 'maj')
       .replace(/^m$/i, 'm')
       .replace(/^-/, 'm')
       .replace(/^Min/i, 'm');
  return (root + q).toLowerCase();
}

function libraryChord(raw) {
  const key = canonicalKey(raw);
  const direct = CHORD_INDEX.get(key) || CHORD_INDEX.get(String(raw).trim().toLowerCase());
  if (direct) return direct;
  // «A минор», «Acmaj7» и прочий мусор: пробуем без пробелов/регистpа
  const compact = key.replace(/[^a-z0-9#]/g, '');
  return CHORD_INDEX.get(compact) || null;
}

function normalizeChordEntry(c) {
  if (typeof c === 'string' || typeof c === 'number') {
    const name = String(c).trim();
    if (!name) return null;
    const lib = libraryChord(name);
    if (lib) return { name: lib.name, frets: [...lib.frets], startFret: lib.startFret, power: !!lib.power };
    return { name, frets: [], startFret: 1, power: /5$/.test(name) };
  }
  if (!c || typeof c !== 'object' || typeof c.name !== 'string' || !c.name.trim()) return null;
  const name = c.name.trim();
  const hasShape = Array.isArray(c.frets) && c.frets.length === 6 && c.frets.some(f => Number.isFinite(Number(f)));
  const lib = hasShape ? null : libraryChord(name);
  if (hasShape) {
    return {
      name,
      frets: c.frets.map(f => Math.max(-1, Math.min(19, Math.trunc(Number(f) || 0)))),
      startFret: Number(c.startFret) > 0 ? Math.trunc(Number(c.startFret)) : 1,
      power: !!c.power
    };
  }
  if (lib) return { name: lib.name, frets: [...lib.frets], startFret: lib.startFret, power: !!lib.power };
  return { name, frets: [], startFret: 1, power: !!c.power || /5$/.test(name) };
}

// ============ SANITIZE ============
function sanitizeStructure(s) {
  if (!s || typeof s !== 'object') return { lines: [], autoTitles: true };
  const lines = Array.isArray(s.lines) ? s.lines.map(l => {
    if (!l || typeof l !== 'object') return null;
    if (l.type === 'heading') {
      const out = { type: 'heading', text: String(l.text || '') };
      if (l.verseId) out.verseId = String(l.verseId);
      // refVerseId — ссылка на «оригинал» для слитых секций (см. instruction).
      // Сохраняем, иначе при экспорте информации теряется.
      if (l.refVerseId) out.refVerseId = String(l.refVerseId);
      return out;
    }
    if (l.type === 'chordline') {
      const out = {
        type: 'chordline',
        chords: Array.isArray(l.chords) ? l.chords.map(String) : [],
        lyrics: String(l.lyrics || ''),
      };
      if (l.verseId) out.verseId = String(l.verseId);
      if (l.refVerseId) out.refVerseId = String(l.refVerseId);
      return out;
    }
    if (l.type === 'lyrics') {
      return { type: 'lyrics', text: String(l.text || '') };
    }
    if (l.type === 'empty') {
      return { type: 'empty' };
    }
    return null;
  }).filter(Boolean) : [];
  return { lines, autoTitles: s.autoTitles !== false };
}

function sanitizeVerse(v) {
  if (!v || typeof v !== 'object') return null;
  const title = typeof v.title === 'string' ? v.title : t('verses.default', { n: 1 });
  const id = typeof v.id === 'string' && v.id ? v.id : generateVerseId();
  const chords = Array.isArray(v.chords) ? v.chords.map(normalizeChordEntry).filter(Boolean) : [];
  return { id, title, chords };
}

function sanitizeBattle(b) {
  if (b && typeof b === 'object' && !Array.isArray(b) && Array.isArray(b.sequence)) {
    const mode = (b.mode === 'finger') ? 'finger' : 'pick';
    const seq = b.sequence.map(it => {
      if (!it || typeof it !== 'object') return null;

      // Распаковка обёртки { "arrow": {...} } или { "sep": {...} }
      if (it.arrow && typeof it.arrow === 'object') it = it.arrow;
      if (it.sep && typeof it.sep === 'object') it = it.sep;

      if (it.type === 'sep' || it.sep === true) return { type: 'sep' };
      if (it.type === 'arrow' || it.arrow === true) {
        const finger = (it.finger === 'thumb' || it.finger === 'index') ? it.finger : null;
        return { type: 'arrow', up: !!it.up, finger };
      }
      return null;
    }).filter(Boolean);
    return { mode, sequence: seq };
  }
  // Старый формат: { arrows: [true,false,...] }
  if (b && typeof b === 'object' && Array.isArray(b.arrows)) {
    const arrows = b.arrows.map(up => ({ type: 'arrow', up: !!up, finger: null }));
    return { mode: 'pick', sequence: arrows };
  }
  // Старый формат: плоский массив булевых
  if (Array.isArray(b)) {
    const arrows = b.map(up => ({ type: 'arrow', up: typeof up === 'object' ? !!up.up : !!up, finger: null }));
    return { mode: 'pick', sequence: arrows };
  }
  return { mode: 'pick', sequence: null };
}

export function applyImportedBattle(b) {
  const { mode, sequence } = sanitizeBattle(b);
  battleState.mode = (mode === 'finger' || mode === 'pick') ? mode : 'pick';
  let seq = Array.isArray(sequence) ? sequence.slice() : [];

  if (seq.filter(it => it.type === 'arrow').length === 0) {
    seq = [];
    for (let i = 0; i < 6; i++) seq.push(defaultArrow());
  }
  if (!seq.some(it => it.type === 'arrow')) {
    seq = [];
    for (let i = 0; i < 6; i++) seq.push(defaultArrow());
  }

  let arrows = seq.filter(it => it.type === 'arrow').length;
  while (arrows > BATTLE_MAX) {
    for (let i = seq.length - 1; i >= 0; i--) {
      if (seq[i].type === 'arrow') { seq.splice(i, 1); arrows--; break; }
    }
  }
  let seps = seq.filter(it => it.type === 'sep').length;
  while (seps > BATTLE_SEP_MAX) {
    for (let i = seq.length - 1; i >= 0; i--) {
      if (seq[i].type === 'sep') { seq.splice(i, 1); seps--; break; }
    }
  }

  battleState.sequence = seq;
  document.body.classList.toggle('battle-finger', battleState.mode === 'finger');
  const switchEl = document.getElementById('battleModeSwitch');
  if (switchEl) {
    Array.from(switchEl.querySelectorAll('.btn')).forEach(btn => {
      const on = btn.dataset.mode === battleState.mode;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  renderArrows();
}

// ============ PARSE .hsnd ============
function parseHsnd(text) {
  const raw = String(text || '').trim();
  if (!raw) throw new Error('Empty file');

  let body = raw;
  const headerMatch = raw.match(/^HSND:(\d+)\s*\n/);
  if (headerMatch) body = raw.slice(headerMatch[0].length);

  // Файл может содержать повтор шапки или «хвост» из второго JSON — берём первый объект
  const objStart = body.indexOf('{');
  if (objStart === -1) throw new Error('Invalid JSON inside .hsnd');
  body = body.slice(objStart);

  let parsed;
  try { parsed = JSON.parse(body); }
  catch (e) {
    // Фолбэк: обрізаємо до закриваючої дужки першого об'єкта
    const trimmed = cutFirstJsonObject(body);
    if (!trimmed) throw new Error('Invalid JSON inside .hsnd');
    try { parsed = JSON.parse(trimmed); }
    catch (e2) { throw new Error('Invalid JSON inside .hsnd'); }
  }

  if (typeof parsed !== 'object' || parsed === null) throw new Error('Unknown file format');
  if (parsed.magic && parsed.magic !== HSND_MAGIC) throw new Error('Wrong format signature');
  if (!parsed.scene) throw new Error('No scene in file');
  if (parsed.version && Number(parsed.version) > HSND_VERSION) {
    throw new Error('File created by newer app version');
  }
  return parsed;
}

// Аккуратно вырезаем первый сбалансированный {...} (учитывая строки и экранирование)
function cutFirstJsonObject(str) {
  let depth = 0, inStr = false, esc = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (esc) { esc = false; continue; }
    if (ch === '\\') { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return str.slice(0, i + 1);
    }
  }
  return null;
}

// ============ BUILD ============
export function buildSceneObject() {
  return {
    format: 'hyuga-sound-scene', magic: HSND_MAGIC, version: HSND_VERSION,
    created: new Date().toISOString(), app: 'Hyuga Sound',
    scene: {
      verses: state.verses.map(v => ({
        id: v.id, title: v.title,
        chords: v.chords.map(c => ({
          name: c.name,
          frets: Array.isArray(c.frets) ? [...c.frets] : [],
          startFret: c.startFret ?? 1, power: !!c.power
        }))
      })),
      activeVerseId: state.activeVerseId,
      battle: {
        mode: battleState.mode,
        sequence: battleState.sequence.map(it => it.type === 'arrow'
          ? { type: 'arrow', up: !!it.up, finger: it.finger || null }
          : { type: 'sep' })
      },
      capo: state.capo || 0,
      structure: {
        autoTitles: state.structure.autoTitles !== false,
        lines: state.structure.lines.map(l => ({ ...l })),
      }
    }
  };
}

// Куплет ← его аккордовая строка (по verseId), ничего не выдумывая
function hydrateVersesFromStructure() {
  const byId = new Map(state.verses.map(v => [v.id, v]));
  const claimable = new Map();
  for (const line of state.structure.lines) {
    if (line.type !== 'chordline' || !line.verseId) continue;
    if (!Array.isArray(line.chords) || line.chords.length === 0) continue;
    if (!claimable.has(line.verseId)) claimable.set(line.verseId, line.chords);
  }
  for (const verse of state.verses) {
    if (verse.chords.length || !claimable.has(verse.id)) continue;
    verse.chords = claimable.get(verse.id).map(normalizeChordEntry).filter(Boolean);
  }
}

// ============ EXPORT ============
function exportScene() {
  try {
    const obj = buildSceneObject();
    const json = JSON.stringify(obj, null, 2);
    const content = `${HSND_MAGIC}:${HSND_VERSION}\n${json}`;
    // Blob вместо data:URL — не раздувает строку и не требует ручного escaping
    const blob = new Blob([content], { type: 'application/x-hyuga-sound;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const filename = `hyuga-scene-${stamp}.hsnd`;
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast(t('scene.exported') + ' ' + filename, 'success');
  } catch (err) {
    console.error('Export error:', err);
    showToast(t('scene.exportError') + ' ' + err.message, 'error');
  }
}

// ============ IMPORT ============
export function applySceneData(scene, topLevel) {
  applying = true;
  try {
    const importedVerses = Array.isArray(scene.verses)
      ? scene.verses.map(sanitizeVerse).filter(Boolean)
      : [];
    if (importedVerses.length === 0) {
      importedVerses.push({ id: generateVerseId(), title: t('verses.default', { n: 1 }), chords: [] });
    }
    // Уникальные id: кривой файл может повторить id — иначе удаление «съест» два куплета
    const seen = new Set();
    state.verses = importedVerses.filter(v => {
      if (seen.has(v.id)) { v.id = generateVerseId(); }
      seen.add(v.id);
      return true;
    });

    const numericIds = state.verses.map(v => {
      const m = String(v.id).match(/^verse-(\d+)/);
      return m ? Number(m[1]) : 0;
    }).filter(n => Number.isFinite(n));
    state.verseCounter = Math.max(state.verseCounter, ...numericIds, state.verses.length);

    state.activeVerseId = (typeof scene.activeVerseId === 'string'
      && state.verses.some(v => v.id === scene.activeVerseId))
      ? scene.activeVerseId
      : state.verses[0].id;

    applyImportedBattle(scene.battle);
    state.structure = sanitizeStructure(scene.structure);

    // Файлы, сгенерированные по инструкции, иногда кладут аккорды только в
    // structure.chordline (или присылают строки вместо объектов). Если после
    // нормализации куплет пуст — наполняем его из его же chordline.
    hydrateVersesFromStructure();

    // КАПО: приоритет scene.capo, фолбэк на top-level capo (для ИИ-файлов, где capo уехал наверх)
    const capoRaw = (scene && scene.capo !== undefined && scene.capo !== null)
      ? scene.capo
      : (topLevel && topLevel.capo);
    const capoNum = Number(capoRaw);
    state.capo = Number.isFinite(capoNum) ? Math.max(0, Math.min(12, Math.trunc(capoNum))) : 0;

    renderVerses();
    renderStructure();
    window.dispatchEvent(new CustomEvent('capo:changed', { detail: { capo: state.capo } }));
  } finally {
    applying = false;
  }
}

function importScene(text) {
  const parsed = parseHsnd(text);
  applySceneData(parsed.scene, parsed);
  flushSave();
  showToast(t('scene.imported'), 'success');
}

// ============ CLEAR ============
async function clearScene() {
  const ok = await askConfirm(t('scene.clear'), t('scene.clearConfirm'));
  if (!ok) return;
  state.verses = []; state.activeVerseId = null; state.verseCounter = 0;
  state.structure = { lines: [], autoTitles: true };
  state.capo = 0;

  applying = true;
  try {
    initBattle(6);
    addVerse();
    renderStructure();
  } finally {
    applying = false;
  }
  window.dispatchEvent(new CustomEvent('capo:changed', { detail: { capo: 0 } }));
  flushSave();
  showToast(t('scene.cleared'), 'success');
}

// ============ FILE READ ============
async function readFileAsText(file) {
  // FileReader читает локальный файл без создания ReadableStream-обёртки
  const text = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('File read error'));
    reader.readAsText(file);
  });
  return text;
}

// ============ WIRE UP ============
if (exportBtn) exportBtn.addEventListener('click', exportScene);
if (importBtn) importBtn.addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
if (clearSceneBtn) clearSceneBtn.addEventListener('click', clearScene);
if (fileInput) fileInput.addEventListener('change', async () => {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  try {
    const text = await readFileAsText(file);
    importScene(text);
  } catch (err) {
    console.error('Import error:', err);
    showToast(t('scene.importError') + ' ' + err.message, 'error');
  }
});

// Открыть .hsnd из системы (ассоциация файлов)
window.__hyugaImportScene = importScene;
