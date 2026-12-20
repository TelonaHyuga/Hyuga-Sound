import { state } from './state.js';
import { t } from './i18n.js';
import { askText } from './input-modal.js';
import { showToast } from './toast.js';

const capoBtn = document.getElementById('capoBtn');
const capoLabel = document.getElementById('capoLabel');

const CAPO_MAX = 12;

function updateCapoLabel() {
  if (!capoLabel) return;
  capoLabel.textContent = state.capo === 0 ? t('capo.none') : t('capo.fret', { n: state.capo });
  if (capoBtn) {
    capoBtn.title = t('capo.prompt');
    capoBtn.classList.toggle('capo-on', state.capo > 0);
  }
}

async function changeCapo() {
  const current = state.capo === 0 ? '0' : String(state.capo);
  const v = await askText(
    t('capo.prompt') + ' (0–' + CAPO_MAX + ', 0 = ' + t('capo.none') + ')',
    current
  );
  if (v === null) return;

  const n = parseInt(v, 10);
  if (isNaN(n) || n < 0 || n > CAPO_MAX) {
    showToast(t('capo.invalid'), 'error');
    return;
  }
  if (n === state.capo) return;

  state.capo = n;
  updateCapoLabel();
  window.dispatchEvent(new CustomEvent('capo:changed', { detail: { capo: n } }));
}

if (capoBtn) capoBtn.addEventListener('click', changeCapo);

// ОБНОВЛЕНИЕ ПОСЛЕ ИМПОРТА / ЛЮБОГО ИЗМЕНЕНИЯ КАПО
window.addEventListener('capo:changed', updateCapoLabel);
window.addEventListener('langchange', updateCapoLabel);

updateCapoLabel();
