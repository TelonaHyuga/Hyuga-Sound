// renderer/ui.js
// Мелкие настройки интерфейса, которые должны пережить перезапуск:
// открыта ли панель структуры, сила размытия и т.п.
//
// Почему отдельный модуль: состояние пишет не только сам пользователь —
// openSidebar()/closeSidebar() дёргаются и при восстановлении сцены, и при
// предпросмотре темы. Зеркало в памяти нужно, чтобы чтение сразу после записи
// не зависело от того, успел ли localStorage принять значение.

const store = new Map();
let warned = false;

export function uiGet(key, fallback = null) {
  if (store.has(key)) return store.get(key);
  let raw = null;
  try { raw = localStorage.getItem(key); } catch (e) { return fallback; }
  const value = raw === null ? fallback : raw;
  store.set(key, value);
  return value;
}

export function uiSet(key, value) {
  store.set(key, value);
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    if (!warned) {
      warned = true;
      console.warn('Hyuga: настройки не сохраняются —', e.message);
    }
    return false;
  }
}

export function uiGetJson(key, fallback) {
  const raw = uiGet(key, null);
  if (raw === null) return fallback;
  try { return JSON.parse(raw); } catch (e) { return fallback; }
}
