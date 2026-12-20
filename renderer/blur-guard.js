// renderer/blur-guard.js
// Страж стекла и формы угла. Украшения в Hyuga стоят кадров:
// backdrop-filter — примерно «площадь × радиус», а не-круглый corner-shape
// пересобирает суперэллипс каждого скруглённого блока.
//
// Замеры (1360×900, software-рендер — как на слабой GPU в Linux):
//   таблица аккордов, blur на всём        29.6 мс/кадр  (34 fps)
//   то же после изоляции слоёв и без blur
//   внутри диалогов                       16.7 мс/кадр  (60 fps)
//   26 куплетов, round + без стекла       16.7 мс/кадр
//   26 куплетов, corner-shape: scoop      25.2 мс/кадр
//
// Поэтому: 1) в styles.css размытие дано только слоям, фон которых не двигается
// (липкая шапка, dock, всплывающие меню), 2) здесь мы тихо тушим то, что всё
// ещё роняет кадры — сначала размытие до 7px, потом и размытие, и форму угла.
// Решение живёт до конца сессии и НЕ переписывает тему пользователя:
// выбор ступени blur или формы угла в редакторе снимает ограничения.

import { showToast } from './toast.js';
import { t } from './i18n.js';

const SLOW_MS = 20;         // стабильно меньше ~50 fps
const SAMPLES = 16;         // ≈ три четверты секунды наблюдений
export const CAP = 14;      // штатный потолок радиуса (styles.css)
export const CAP_SOFT = 7;  // первая ступень притухания

let stage = 0;              // 0 — как в теме, 1 — blur 7px, 2 — без украшений
let frames = [];
let last = 0;
let raf = 0;
let cooldown = 0;

const root = () => document.documentElement;

/** px = 0 — стекла нет; > 0 — разрешённый потолок радиуса. */
export function setBlurCap(px) {
  root().style.setProperty('--blur-cap', `${px}px`);
}

/** 'round' — форму угла приглушить; '' — оставить ту, что в теме. */
export function setShapeCap(shape) {
  root().style.setProperty('--shape-active', shape || '');
}

export function getStage() { return stage; }

function reset() {
  stage = 0;
  setBlurCap(CAP);
  setShapeCap('');
}

/** Пользователь сам трогает украшения в редакторе — спорить не будем. */
function userChoseDecor() {
  stage = 0;
  cooldown = 0;
  stop();
}

function stop() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  frames = [];
  last = 0;
}

function evaluate() {
  const sorted = [...frames].sort((a, b) => a - b);
  const median = sorted[sorted.length >> 1];
  const p75 = sorted[(sorted.length * 3) >> 2];
  // нужна устойчивая просадка, а не один длинный кадр
  if (median < SLOW_MS || p75 < SLOW_MS) return;

  if (stage === 0) {
    stage = 1;
    setBlurCap(CAP_SOFT);
    cooldown = Date.now() + 4000;
    start();                     // понаблюдаем дальше
    return;
  }
  if (stage === 1 && root().dataset.cornerShape !== 'round') {
    stage = 2;
    setBlurCap(0);
    setShapeCap('round');
    showToast(t('theme.blurAutoOff'), 'info', 5200);
    return;
  }
  if (stage === 1) {
    stage = 2;
    setBlurCap(0);
    showToast(t('theme.blurAutoOff'), 'info', 5200);
  }
}

function pump(now) {
  if (last) frames.push(now - last);
  frames = frames.slice(-SAMPLES * 2);
  last = now;
  if (frames.length < SAMPLES) { raf = requestAnimationFrame(pump); return; }
  evaluate();
  if (stage === 0) { stop(); return; }     // всё быстро — слушать больше нечего
  raf = frames.length < SAMPLES * 2 ? requestAnimationFrame(pump) : (stop(), 0);
}

function start() {
  if (raf) return;
  frames = [];
  last = 0;
  raf = requestAnimationFrame(pump);
}

// Замер имеет смысл, только когда на экране есть дорогое украшение.
function watch() {
  if (raf || Date.now() < cooldown) return;
  const r = root();
  const glass = r.dataset.glass === 'on';
  const shape = r.dataset.cornerShape && r.dataset.cornerShape !== 'round';
  if (!glass && !shape) return;
  start();
}

export function initBlurGuard() {
  reset();
  window.addEventListener('scroll', watch, { passive: true, capture: true });
  // смена темы/ступени снимает притушение — человек выбрал осознанно
  window.addEventListener('theme:blur-user', userChoseDecor);
  window.addEventListener('theme:changed', () => {
    if (root().dataset.glass !== 'on' && root().dataset.cornerShape === 'round') {
      stage = 0;
      stop();
    }
    watch();
  });
}

// Для консоли: __hyugaBlurGuard.setBlurCap(0) / relax()
window.__hyugaBlurGuard = {
  setBlurCap, setShapeCap, relax: userChoseDecor, getStage, CAP, CAP_SOFT,
};
