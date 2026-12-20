import { t } from './i18n.js';

const overlay = document.getElementById('inputModalOverlay');
const titleEl = document.getElementById('inputModalTitle');
const messageEl = document.getElementById('inputModalMessage');
const choicesEl = document.getElementById('inputModalChoices');
const textarea = document.getElementById('inputModalTextarea');
const btnOk = document.getElementById('inputModalOk');
const btnCancel = document.getElementById('inputModalCancel');
const hintEl = document.getElementById('inputModalHint');

// Поддерживаем несколько одновременных запросов: предыдущий не «зависает».
const queue = [];
let current = null;

function renderControls() {
  const mode = current ? current.mode : 'text';
  textarea.hidden = mode !== 'text';
  messageEl.hidden = mode !== 'confirm';
  choicesEl.hidden = mode !== 'choice';
  btnOk.hidden = mode === 'choice';
  btnCancel.textContent = current && current.cancelLabel ? current.cancelLabel : t('common.cancel');
  btnOk.textContent = current && current.okLabel ? current.okLabel : t('common.ok');
  btnOk.classList.toggle('btn-danger', !!(current && current.danger));
  hintEl.textContent = current && current.hint ? current.hint : '';
}

function finish(result) {
  const done = current;
  overlay.classList.remove('show');
  document.removeEventListener('keydown', onKeydown, true);
  current = null;
  if (done && done.resolve) done.resolve(result);
  const prev = done && done.returnFocus;
  if (prev && prev.isConnected && typeof prev.focus === 'function') {
    try { prev.focus({ preventScroll: true }); } catch (e) { prev.focus(); }
  }
  const next = queue.shift();
  if (next) open(next);
}

function onKeydown(e) {
  if (!current) return;
  if (e.key === 'Enter' && current.mode === 'text' && !(current.multiline && !e.ctrlKey && !e.metaKey)) {
    // Enter (или Ctrl/Cmd+Enter в многострочном) — подтвердить.
    // На фазе перехвата, чтобы клавиша не «проваливалась» в поле под модалкой.
    e.preventDefault();
    e.stopPropagation();
    finish(textarea.value);
    return;
  }
  if (e.key !== 'Escape') return;
  e.preventDefault();
  e.stopPropagation();
  finish(null);
}

function open(req) {
  current = req;
  titleEl.textContent = req.title || '';
  messageEl.textContent = req.message || '';
  renderControls();

  choicesEl.innerHTML = '';
  if (req.mode === 'choice') {
    const frag = document.createDocumentFragment();
    (req.choices || []).forEach((ch) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice-btn';
      const ico = document.createElement('span');
      ico.className = 'choice-ico';
      ico.textContent = ch.icon || '•';
      const label = document.createElement('span');
      label.className = 'choice-text';
      label.textContent = ch.label;
      b.append(ico, label);
      b.addEventListener('click', () => finish(ch.value));
      frag.appendChild(b);
    });
    choicesEl.appendChild(frag);
  }

  if (req.mode === 'text') {
    textarea.value = req.value || '';
    textarea.rows = req.rows || (req.multiline ? 4 : 1);
  }

  overlay.classList.add('show');
  document.addEventListener('keydown', onKeydown, true);

  requestAnimationFrame(() => {
    if (req.mode === 'text') {
      textarea.focus();
      if (textarea.setSelectionRange) textarea.setSelectionRange(0, textarea.value.length);
    } else if (req.mode === 'choice') {
      (choicesEl.firstElementChild || btnOk).focus();
    } else {
      (req.focusDanger ? btnOk : btnCancel).focus();
    }
  });
}

btnOk.addEventListener('click', () => {
  if (!current) return;
  finish(current.mode === 'text' ? textarea.value : true);
});
btnCancel.addEventListener('click', () => finish(null));
overlay.addEventListener('click', (e) => {
  if (e.target === overlay) finish(null);
});

textarea.addEventListener('keydown', (e) => {
  if (!current) return;
  const multiline = current.multiline;
  if (e.key === 'Enter') {
    // В многострочном режиме Enter — перенос строки, отправка по Ctrl/Cmd+Enter
    if (multiline && !e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    finish(textarea.value);
  }
});

/** Текстовый ввод. opts: { multiline, rows, okLabel, hint } */
export function askText(title, defaultValue = '', opts = {}) {
  return new Promise((resolve) => {
    const req = { mode: 'text', title, value: defaultValue, resolve,
                  returnFocus: document.activeElement, ...opts };
    if (current) finish(null);   // не оставляем предыдущий промис висеть
    open(req);
  });
}

/** Подтверждение. resolve: true | null (отмена) */
export function askConfirm(title, message, opts = {}) {
  return new Promise((resolve) => {
    const req = {
      mode: 'confirm', title, message, resolve,
      okLabel: opts.okLabel || t('common.confirm'),
      cancelLabel: opts.cancelLabel || t('common.cancel'),
      danger: opts.danger !== false,
      returnFocus: document.activeElement,
    };
    if (current) finish(null);
    open(req);
  });
}

/** Выбор из списка. resolve: value | null */
export function askChoice(title, choices, opts = {}) {
  return new Promise((resolve) => {
    const req = {
      mode: 'choice', title, choices, resolve,
      cancelLabel: opts.cancelLabel || t('common.cancel'),
      returnFocus: document.activeElement,
    };
    if (current) finish(null);
    open(req);
  });
}

// При смене языка перерисовываем подписи открытой модалки
window.addEventListener('langchange', () => {
  if (current) renderControls();
});
