// renderer/first-run.js
// Показывает модалку выбора языка при первом запуске.
// Флаг «первый запуск» = отсутствие ключа 'hyuga-sound-lang' в localStorage
// (тот же ключ, что использует i18n.js).

import { setLang, t } from './i18n.js';

const I18N_STORAGE_KEY = 'hyuga-sound-lang';

const LANGUAGES = [
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
];

function alreadyChosen() {
  try { return localStorage.getItem(I18N_STORAGE_KEY) !== null; }
  catch (e) { return true; }   // нет хранилища — не показываем окно каждый запуск
}

export async function runFirstRunFlow() {
  if (alreadyChosen()) return;

  await new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'first-run-overlay';
    // Текст намеренно двуязычный: до выбора языка мы ещё не знаем,
    // на каком языке говорить с пользователем.
    overlay.innerHTML = `
      <div class="first-run-dialog">
        <h2></h2>
        <p class="first-run-sub"></p>
        <div class="first-run-buttons"></div>
      </div>`;

    overlay.querySelector('h2').textContent = t('firstRun.title');
    overlay.querySelector('.first-run-sub').textContent = t('firstRun.sub');

    const buttons = overlay.querySelector('.first-run-buttons');
    LANGUAGES.forEach(({ code, label }) => {
      const btn = document.createElement('button');
      btn.className = 'btn btn-blue';
      btn.textContent = label;
      btn.addEventListener('click', () => {
        setLang(code);       // ← записывает 'hyuga-sound-lang', шлёт 'langchange'
        overlay.remove();
        resolve();
      });
      buttons.appendChild(btn);
    });

    document.body.appendChild(overlay);
    setTimeout(() => buttons.firstElementChild && buttons.firstElementChild.focus(), 30);
  });
}
