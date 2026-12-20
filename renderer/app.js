import { showToast } from './toast.js';
import './theme.js';          // палитра/скругления/прозрачность — до первого рендера
import './theme-menu.js';     // кнопка «Темы»
import { state } from './state.js';
import { addVerse, renderVerses } from './verses.js';
import { initBattle } from './battle.js';

import './i18n.js';
import { t } from './i18n.js';
import './scene.js';
import './audio.js';
import './tuner.js';
import './about.js';
import './input-modal.js';
import './chords-table.js';
import './capo.js';
import { runFirstRunFlow } from './first-run.js';
import { restoreLastSession, startAutosave, hasSavedSession } from './persistence.js';
import { renderInputDeviceSelect } from './audio-input.js';
import { renderStructure } from './structure.js';

// Открытие .hsnd из ОС (ассоциация файлов) — вешаем до первого рендера,
// чтобы файл, с которым запустили приложение, не потерялся.
function setupExternalFileOpen() {
  if (!window.electronAPI || !window.electronAPI.onOpenHsndFile) return;
  window.electronAPI.onOpenHsndFile(async (filePath) => {
    try {
      if (!window.electronAPI.readTextFile) throw new Error('readTextFile unavailable');
      const text = await window.electronAPI.readTextFile(filePath);
      if (window.__hyugaImportScene) {
        window.__hyugaImportScene(text);
      } else {
        showToast(t('scene.importError') + ' scene.js not ready', 'error');
      }
    } catch (err) {
      console.error('Failed to open file:', err);
      showToast(t('scene.openError') + ' ' + err.message, 'error');
    }
  });
}

// Индикатор состояния автосохранения в панели сцены
function setupSceneStatus() {
  const el = document.getElementById('sceneStatus');
  if (!el) return;
  const render = (state) => {
    el.classList.remove('saved', 'saving');
    if (state === 'saved') { el.textContent = t('status.saved'); el.classList.add('saved'); }
    else if (state === 'saving') { el.textContent = t('status.saving'); el.classList.add('saving'); }
    else if (state === 'error') { el.textContent = t('status.notSaved'); }
    else el.textContent = '';
  };
  render('idle');
  window.addEventListener('scene:save-state', (e) => render(e.detail && e.detail.state));
}

async function bootstrapHyuga() {
  setupSceneStatus();
  // 1. Выбор языка при первом запуске — до восстановления сессии,
  //    чтобы интерфейс сразу был на выбранном языке.
  await runFirstRunFlow();

  setupExternalFileOpen();

  // 2. Базовый UI боя — сразу, чтобы не мелькать пустым блоком.
  initBattle(6);

  // 3. Восстановление последней сессии. Если сохранения нет — дефолтный куплет.
  if (hasSavedSession()) {
    restoreLastSession();
  } else {
    if (state.verses.length === 0) addVerse();
    renderVerses();
    renderStructure();
  }

  // 4. Автосейв (baseline — уже после восстановления).
  startAutosave();

  // 5. Список устройств ввода в модалке «О программе».
  const audioContainer = document.getElementById('audioInputContainer');
  if (audioContainer) renderInputDeviceSelect(audioContainer);
}

bootstrapHyuga();

window.__hyuga = { showToast, state };
