// renderer/persistence.js
// Автосохранение текущей сцены в localStorage + восстановление при старте.
// Работает через buildSceneObject / applySceneData из scene.js.
//
// Вместо интервала «каждые 4 секунды» (постоянная сериализация сцены в простое)
// — сохранение по событиям изменения сцены с дебаунсом + гарантированный сейв
// при закрытии/сворачивании окна.

import { buildSceneObject, applySceneData } from './scene.js';

const STORAGE_KEY = 'hyuga.lastSession';
const DEBOUNCE_MS = 800;

let lastSerialized = '';
let timer = null;
let listening = false;

function snapshot() {
  try { return JSON.stringify(buildSceneObject()); }
  catch (e) { console.warn('Snapshot failed:', e); return null; }
}

function writeSnap(snap) {
  if (!snap || snap === lastSerialized) return false;
  try {
    localStorage.setItem(STORAGE_KEY, snap);
    lastSerialized = snap;
    announce('saved');
    return true;
  } catch (e) {
    console.warn('Autosave failed:', e);
    announce('error');
    return false;
  }
}

// Индикатор «сессия сохранена» в панели сцены
function announce(state) {
  window.dispatchEvent(new CustomEvent('scene:save-state', { detail: { state } }));
}

function saveNow() {
  timer = null;
  writeSnap(snapshot());
}

function flush() {
  if (timer) { clearTimeout(timer); timer = null; }
  writeSnap(snapshot());
}

export function hasSavedSession() {
  try { return !!localStorage.getItem(STORAGE_KEY); }
  catch (e) { return false; }
}

export function restoreLastSession() {
  let raw = null;
  try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { return false; }
  if (!raw) return false;
  try {
    const obj = JSON.parse(raw);
    if (!obj || !obj.scene) return false;
    applySceneData(obj.scene, obj);
    return true;
  } catch (e) {
    console.warn('Session restore failed:', e);
    return false;
  }
}

export function markDirty() {
  if (listening) {
    announce('saving');
    if (!timer) timer = setTimeout(saveNow, DEBOUNCE_MS);
  } else {
    saveNow();
  }
}

export function startAutosave() {
  if (listening) { lastSerialized = snapshot() || ''; return; }
  listening = true;

  // baseline — чтобы первое же изменение отличалось от сохранённого снимка
  lastSerialized = snapshot() || '';
  announce(lastSerialized ? 'saved' : 'idle');

  // Гарантированный сейв: закрытие окна / уход в фон
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
  window.addEventListener('beforeunload', flush);

  // Изменения сцены — дебаунс, а не опрос по таймеру
  window.addEventListener('structure:changed', markDirty);
  window.addEventListener('scene:changed', markDirty);
  window.addEventListener('capo:changed', markDirty);

  // Сейв «как есть» для внешних вызовов (экспорт и т.п.)
  window.__hyugaSaveNow = flush;
}

export { flush as flushSave };

export function clearSavedSession() {
  if (timer) { clearTimeout(timer); timer = null; }
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
  lastSerialized = '';
}
