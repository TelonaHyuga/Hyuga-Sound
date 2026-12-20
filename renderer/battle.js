import { t } from './i18n.js';
import { notifySceneChanged } from './scene.js';

const arrowsEl = document.getElementById('arrows');
const battleCountEl = document.getElementById('battleCount');
const battleMinusBtn = document.getElementById('battleMinus');
const battlePlusBtn = document.getElementById('battlePlus');
const addSepBtn = document.getElementById('addSepBtn');
const battleModeSwitch = document.getElementById('battleModeSwitch');
const battleLive = document.getElementById('battleLive');

const BATTLE_MIN = 1;
const BATTLE_MAX = 24;
const BATTLE_SEP_MAX = 24;

export const battleState = {
  mode: 'pick',
  sequence: [],
};

function defaultArrow() { return { type: 'arrow', up: false, finger: null }; }
function defaultSep() { return { type: 'sep' }; }
function countBy(type) {
  let n = 0;
  for (let i = 0; i < battleState.sequence.length; i++) {
    if (battleState.sequence[i].type === type) n++;
  }
  return n;
}
function getArrowCount() { return countBy('arrow'); }
function getSepCount() { return countBy('sep'); }

export function initBattle(n = 6) {
  battleState.sequence = [];
  for (let i = 0; i < n; i++) battleState.sequence.push(defaultArrow());
  battleState.mode = 'pick';
  applyBattleMode();
  renderArrows();
}

function applyBattleMode() {
  document.body.classList.toggle('battle-finger', battleState.mode === 'finger');
  battleModeSwitch.dataset.on = battleState.mode;   // слайдер без :has()
  Array.from(battleModeSwitch.querySelectorAll('.btn')).forEach(b => {
    const on = b.dataset.mode === battleState.mode;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function fingerLabel(finger) {
  if (finger === 'thumb') return t('battle.thumbShort');
  if (finger === 'index') return t('battle.indexShort');
  return '';
}
function fingerTitle(finger) {
  const name = finger === 'thumb' ? t('battle.thumb') : finger === 'index' ? t('battle.index') : '—';
  return name + ' · ' + t('battle.fingerTitle');
}

export function renderArrows() {
  arrowsEl.textContent = '';
  const frag = document.createDocumentFragment();
  // тактовая сетка: «сильная доля» каждые 4 удара
  let beat = 0;
  const barsFromSwitch = battleState.mode === 'finger' ? 3 : 4;

  battleState.sequence.forEach((item, idx) => {
    if (item.type === 'arrow') {
      const a = document.createElement('div');
      a.className = 'arrow' + (item.up ? ' up' : '');
      a.dataset.index = idx;
      a.dataset.type = 'arrow';
      beat++;
      if ((beat - 1) % barsFromSwitch === 0) a.classList.add('bar-start');
      a.tabIndex = 0;
      a.setAttribute('role', 'button');
      a.title = t('battle.arrowTitle');
      a.setAttribute('aria-label', (item.up ? t('battle.arrowUp') : t('battle.arrowDown'))
        + (item.finger ? ' · ' + fingerLabel(item.finger) : ''));

      const icon = document.createElement('span');
      icon.className = 'arrow-icon';
      icon.textContent = '▼';
      a.appendChild(icon);

      const fingerEl = document.createElement('span');
      fingerEl.className = 'finger';
      fingerEl.textContent = fingerLabel(item.finger);
      fingerEl.classList.toggle('unset', !item.finger);
      a.appendChild(fingerEl);

      if (battleState.mode === 'finger') {
        fingerEl.title = fingerTitle(item.finger);
        fingerEl.setAttribute('role', 'button');
        fingerEl.tabIndex = 0;
        const cycle = (ev) => {
          if (ev && ev.stopPropagation) ev.stopPropagation();
          if (Date.now() - drag.endAt < 300) return;
          cycleFinger(item, fingerEl, a);
        };
        fingerEl.addEventListener('click', cycle);
        fingerEl.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); cycle(); }
        });
      }

      const toggle = (ev) => {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        if (drag.moved) return;             // не переключать после перетаскивания
        item.up = !item.up;
        a.classList.toggle('up', item.up);
        a.setAttribute('aria-label', (item.up ? t('battle.arrowUp') : t('battle.arrowDown'))
          + (item.finger ? ' · ' + fingerLabel(item.finger) : ''));
        notifySceneChanged();
      };
      a.addEventListener('click', (ev) => {
        if (Date.now() - drag.endAt < 300) return;  // клик после перетаскивания
        toggle(ev);
      });
      a.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); }
      });
      frag.appendChild(a);
    } else {
      const sep = document.createElement('div');
      sep.className = 'arrow-sep';
      sep.dataset.index = idx;
      sep.dataset.type = 'sep';
      sep.title = t('battle.sepTitle');

      const line1 = document.createElement('div');
      line1.className = 'arrow-sep-line';
      const label = document.createElement('div');
      label.className = 'arrow-sep-label';
      label.textContent = t('battle.sepLabel');
      const del = document.createElement('button');
      del.className = 'arrow-sep-del';
      del.type = 'button';
      del.title = t('battle.sepDelTitle');
      del.setAttribute('aria-label', t('battle.sepDelTitle'));
      del.textContent = '✕';
      del.addEventListener('click', (ev) => {
        ev.stopPropagation();
        battleState.sequence.splice(idx, 1);
        renderArrows();
        notifySceneChanged();
      });

      sep.append(line1, label, del);
      frag.appendChild(sep);
    }
  });

  arrowsEl.appendChild(frag);
  updateControls();
}

function updateControls() {
  const arrowCount = getArrowCount();
  battleCountEl.textContent = arrowCount;
  if (battleLive) battleLive.textContent = t('battle.count', { n: arrowCount });
  arrowsEl.setAttribute('aria-label', t('battle.arialabel') + ' — ' + t('battle.count', { n: arrowCount }));
  battleMinusBtn.disabled = arrowCount <= BATTLE_MIN;
  battlePlusBtn.disabled = arrowCount >= BATTLE_MAX;
  addSepBtn.disabled = getSepCount() >= BATTLE_SEP_MAX;
}

function cycleFinger(item, fingerEl, arrowEl) {
  if (item.finger === 'thumb') item.finger = 'index';
  else if (item.finger === 'index') item.finger = null;
  else item.finger = 'thumb';
  fingerEl.textContent = fingerLabel(item.finger);
  fingerEl.classList.toggle('unset', !item.finger);
  fingerEl.title = fingerTitle(item.finger);
  arrowEl.setAttribute('aria-label', (item.up ? t('battle.arrowUp') : t('battle.arrowDown'))
    + (item.finger ? ' · ' + fingerLabel(item.finger) : ''));
  notifySceneChanged();
}

// ============ DRAG & DROP (стрелки и разделители) ============
// ВАЖНО: без setPointerCapture — захват указателя перенаправляет и click на
// родительский элемент, из-за чего клик по чипу «палец» не доходит до чипа.
// Слушатели вешаем на document только на время жеста.
const drag = {
  el: null, index: -1, startX: 0, startY: 0, x: 0, y: 0, dx: 0, dy: 0,
  moved: false, endAt: 0, target: null, insertBefore: true,
  rects: [], raf: 0, pointerId: -1,
};

arrowsEl.addEventListener('pointerdown', (e) => {
  if (e.button !== undefined && e.button !== 0) return;
  if (e.target.closest('.arrow-sep-del, .arrow .finger')) return;
  const item = e.target.closest('.arrow, .arrow-sep');
  if (!item || !arrowsEl.contains(item)) return;

  drag.el = item;
  drag.index = Number(item.dataset.index);
  drag.startX = drag.x = e.clientX;
  drag.startY = drag.y = e.clientY;
  drag.dx = drag.dy = 0;
  drag.moved = false;
  drag.target = null;
  drag.pointerId = e.pointerId;

  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onUp);
});

function measure() {
  drag.rects = [];
  for (const el of arrowsEl.children) {
    if (el === drag.el) continue;
    const r = el.getBoundingClientRect();
    drag.rects.push({ el, cx: r.left + r.width / 2, cy: r.top + r.height / 2 });
  }
}

function onMove(e) {
  if (!drag.el) return;
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.dx = e.clientX - drag.startX;
  drag.dy = e.clientY - drag.startY;
  if (!drag.moved) {
    if (Math.abs(drag.dx) < 6 && Math.abs(drag.dy) < 6) return;
    drag.moved = true;
    drag.el.classList.add('dragging');
    measure();
  }
  if (!drag.raf) drag.raf = requestAnimationFrame(applyDragFrame);
}

function applyDragFrame() {
  drag.raf = 0;
  if (!drag.el || !drag.moved) return;
  drag.el.style.transform = `translate(${drag.dx}px, ${drag.dy}px)`;

  let closest = null, closestDist = Infinity, insertBefore = true;
  for (const it of drag.rects) {
    const d = Math.hypot(drag.x - it.cx, drag.y - it.cy);
    if (d < closestDist) { closestDist = d; closest = it; insertBefore = drag.x < it.cx; }
  }
  for (const it of drag.rects) it.el.classList.toggle('drop-target', it.el === (closest && closest.el));
  drag.target = closest ? closest.el : null;
  drag.insertBefore = insertBefore;
}

function onUp() {
  document.removeEventListener('pointermove', onMove);
  document.removeEventListener('pointerup', onUp);
  document.removeEventListener('pointercancel', onUp);
  if (!drag.el) return;

  const { el, moved, index, target, insertBefore, raf } = drag;
  if (raf) cancelAnimationFrame(raf);
  for (const it of drag.rects) it.el.classList.remove('drop-target');
  el.classList.remove('dragging');
  el.style.transform = '';
  drag.el = null; drag.rects = []; drag.moved = false;

  if (moved && target) {
    drag.endAt = Date.now();
    const targetIndex = Number(target.dataset.index);
    let newIndex = insertBefore ? targetIndex : targetIndex + 1;
    const [movedItem] = battleState.sequence.splice(index, 1);
    if (index < newIndex) newIndex -= 1;
    newIndex = Math.max(0, Math.min(battleState.sequence.length, newIndex));
    battleState.sequence.splice(newIndex, 0, movedItem);
    renderArrows();
    notifySceneChanged();
  }
}

// ============ КОНТРОЛЫ ============
function addArrowEnd() {
  battleState.sequence.push(defaultArrow());
  renderArrows();
  notifySceneChanged();
  // мягкое появление новой стрелки (CSS-анимация → уважает prefers-reduced-motion)
  const last = arrowsEl.lastElementChild;
  if (last) last.classList.add('pop-in');
}

function removeLastArrow() {
  for (let i = battleState.sequence.length - 1; i >= 0; i--) {
    if (battleState.sequence[i].type === 'arrow') {
      battleState.sequence.splice(i, 1);
      renderArrows();
      notifySceneChanged();
      return;
    }
  }
}

function addSeparator() {
  if (getSepCount() >= BATTLE_SEP_MAX) return;
  battleState.sequence.push(defaultSep());
  renderArrows();
  notifySceneChanged();
}

battlePlusBtn.addEventListener('click', () => {
  if (getArrowCount() >= BATTLE_MAX) return;
  addArrowEnd();
});
battleMinusBtn.addEventListener('click', () => {
  if (getArrowCount() <= BATTLE_MIN) return;
  removeLastArrow();
});
addSepBtn.addEventListener('click', addSeparator);

battleModeSwitch.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-mode]');
  if (!btn) return;
  const mode = btn.dataset.mode;
  if (mode !== 'pick' && mode !== 'finger') return;
  if (mode === battleState.mode) return;
  battleState.mode = mode;
  applyBattleMode();
  renderArrows();
  notifySceneChanged();
});

// Перерисовываем при смене языка
window.addEventListener('langchange', () => {
  renderArrows();
});
